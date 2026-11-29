// EMBER CLASH — entry packager for make.fun.
// Builds the hand-in directory: copies game/ and screenshots/ into the
// output directory, then writes dossier.json from them with the kit's
// buildDossier. Node 22+ standard library only — no dependencies, no
// network, no flags. Run:  MAKEFUN_OUTPUT_DIR=out node main.ts

import { buildDossier, DOSSIER_SCHEMA } from './vendor/makefun-game.ts';
import {
  cpSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)));
const GAME_DIR = join(REPO_ROOT, 'game');
const SHOTS_DIR = join(REPO_ROOT, 'screenshots');

// Screenshot caps, matching the dossier caps passed to buildDossier below.
const SHOT_MAX_BYTES = 262144; // 256 KiB
const SHOT_MAX_LONG_SIDE = 1280;
const SHOT_MIN_SHORT_SIDE = 480;

function fail(message) {
  throw new Error(`main.ts: ${message}`);
}

function requireDir(path, label) {
  if (!existsSync(path)) fail(`missing ${label} directory: ${path}`);
  if (!statSync(path).isDirectory()) fail(`${label} is not a directory: ${path}`);
}

// Read PNG/JPEG dimensions from the file header only — no dependencies.
// PNG: 8-byte signature, then IHDR chunk with BE width/height at bytes 16/20.
// JPEG: scan segment markers after SOI until a SOF0/1/2 marker, which holds
// BE height/width after its 3-byte length + 1-byte precision fields.
function imageDimensions(buf, path) {
  if (buf.length >= 24 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
    && buf.toString('ascii', 12, 16) === 'IHDR') {
    return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
  }
  if (buf.length >= 4 && buf[0] === 0xff && buf[1] === 0xd8) {
    let off = 2;
    while (off + 9 < buf.length) {
      if (buf[off] !== 0xff) fail(`screenshot ${path}: corrupt JPEG (expected marker at byte ${off})`);
      const marker = buf[off + 1];
      if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) { off += 2; continue; }
      if (marker === 0xda) fail(`screenshot ${path}: no SOF marker found before image data`);
      const segLen = buf.readUInt16BE(off + 2);
      if (marker === 0xc0 || marker === 0xc1 || marker === 0xc2) {
        return { width: buf.readUInt16BE(off + 7), height: buf.readUInt16BE(off + 5) };
      }
      off += 2 + segLen;
    }
    fail(`screenshot ${path}: no SOF marker found (truncated JPEG)`);
  }
  fail(`screenshot ${path}: not a PNG or JPEG file`);
}

function validateScreenshot(path) {
  const size = statSync(path).size;
  if (size > SHOT_MAX_BYTES) {
    fail(`screenshot ${path}: ${size} bytes exceeds the ${SHOT_MAX_BYTES}-byte cap`);
  }
  const dims = imageDimensions(readFileSync(path), path);
  const longSide = Math.max(dims.width, dims.height);
  const shortSide = Math.min(dims.width, dims.height);
  if (longSide > SHOT_MAX_LONG_SIDE) {
    fail(`screenshot ${path}: ${dims.width}x${dims.height} — long side ${longSide} exceeds ${SHOT_MAX_LONG_SIDE}`);
  }
  if (shortSide < SHOT_MIN_SHORT_SIDE) {
    fail(`screenshot ${path}: ${dims.width}x${dims.height} — short side ${shortSide} is below ${SHOT_MIN_SHORT_SIDE}`);
  }
  return dims;
}

function countFiles(dir) {
  let n = 0;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    n += entry.isDirectory() ? countFiles(join(dir, entry.name)) : 1;
  }
  return n;
}

function main() {
  const outDir = resolve(process.env.MAKEFUN_OUTPUT_DIR ?? '/output');

  // Refuse an output dir that would copy a source into itself: the repo
  // root (dest would be the source itself) or anywhere inside game/ or
  // screenshots/ (the copy would recurse into its own output). A plain
  // sibling dir such as out1/ at the repo top level is safe.
  const inside = (dir) => {
    const r = relative(dir, outDir);
    return r === '' || (!r.startsWith('..') && !r.startsWith('/'));
  };
  if (outDir === REPO_ROOT || inside(GAME_DIR) || inside(SHOTS_DIR)) {
    fail(`MAKEFUN_OUTPUT_DIR resolves to ${outDir}, which would copy a source directory into itself; choose a directory outside ${REPO_ROOT}`);
  }

  // Refuse to build from a half-finished checkout instead of writing a
  // dossier that silently omits the game or its screenshots.
  requireDir(GAME_DIR, 'game/');
  requireDir(SHOTS_DIR, 'screenshots/');
  if (!existsSync(join(GAME_DIR, 'index.html'))) {
    fail(`missing game/index.html in ${GAME_DIR}`);
  }

  const shotFiles = readdirSync(SHOTS_DIR)
    .filter((name) => /^\d+-.*\.(jpg|jpeg|png)$/i.test(name));
  if (shotFiles.length < 3) {
    fail(`screenshots/ holds ${shotFiles.length} image(s); at least 3 are required (expected 4)`);
  }

  // Check every screenshot's size and dimensions before writing anything,
  // so a bad image fails the run instead of a bad dossier.
  for (const name of shotFiles) validateScreenshot(join(SHOTS_DIR, name));

  mkdirSync(outDir, { recursive: true });
  cpSync(GAME_DIR, join(outDir, 'game'), { recursive: true });
  cpSync(SHOTS_DIR, join(outDir, 'screenshots'), { recursive: true });

  const dossier = buildDossier(outDir, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 48 * 1024 * 1024,
    game_path_max_bytes: 1000,
  });
  writeFileSync(join(outDir, 'dossier.json'), dossier);

  // Read the dossier back and verify it is well-formed with the expected
  // schema before reporting success.
  const dossierPath = join(outDir, 'dossier.json');
  let parsed;
  try {
    parsed = JSON.parse(readFileSync(dossierPath, 'utf8'));
  } catch (err) {
    fail(`dossier.json failed to parse after writing: ${err.message}`);
  }
  if (parsed?.schema !== DOSSIER_SCHEMA) {
    fail(`dossier.json schema is ${JSON.stringify(parsed?.schema)}, expected ${JSON.stringify(DOSSIER_SCHEMA)}`);
  }
  const gameFiles = countFiles(join(outDir, 'game'));
  console.log(`wrote ${dossierPath} (${dossier.length} bytes, schema ${DOSSIER_SCHEMA}; copied ${gameFiles} game file(s) + ${shotFiles.length} screenshot(s))`);
}

main();
