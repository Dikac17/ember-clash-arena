// EMBER CLASH — entry packager for make.fun.
// Builds the hand-in directory: copies game/ and screenshots/ into the
// output directory, then writes dossier.json from them with the kit's
// buildDossier. Node 22+ standard library only — no dependencies, no
// network, no flags. Run:  MAKEFUN_OUTPUT_DIR=out node main.ts

import { buildDossier } from './vendor/makefun-game.ts';
import {
  cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync,
} from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)));
const GAME_DIR = join(REPO_ROOT, 'game');
const SHOTS_DIR = join(REPO_ROOT, 'screenshots');

function fail(message) {
  throw new Error(`main.ts: ${message}`);
}

function requireDir(path, label) {
  if (!existsSync(path)) fail(`missing ${label} directory: ${path}`);
  if (!statSync(path).isDirectory()) fail(`${label} is not a directory: ${path}`);
}

function main() {
  const outDir = resolve(process.env.MAKEFUN_OUTPUT_DIR ?? '/output');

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
  console.log(`wrote ${join(outDir, 'dossier.json')} (${dossier.length} bytes, ${shotFiles.length} screenshots)`);
}

main();
