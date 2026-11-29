// EMBER CLASH — entry program (Node 22, standard library only).
// Copies game/ and screenshots/ from beside this file into the output directory
// (/output, or $MAKEFUN_OUTPUT_DIR outside the grader) and writes dossier.json
// with the vendored make.fun library. Deterministic: same inputs, same bytes.
// Before copying it validates the source tree the scorer would refuse, and after
// writing it re-reads the output and checks the copy and the dossier agree.
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { closeSync, lstatSync, openSync, readdirSync, readSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';
import { DOSSIER_MAX_BYTES, DOSSIER_MAX_IMAGES, DOSSIER_SCHEMA, DossierError, GAME_PATH_MAX_BYTES, INDEX_HTML_MAX_BYTES, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's own caps: only text_max_bytes shapes the bytes; the others refuse
// an entry the scorer would refuse (more than 4 screenshots or one over 256 KiB;
// more than 993 files in game/ or 48 MiB of game files, or a path under game/
// over 1000 bytes: game/ counts beside /output's own 1000-entry cap).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

// Pre-flight: the same checks buildDossier would run, applied to the SOURCE tree
// before anything is copied. A tree the scorer would refuse fails here, fast, with
// every reason named — not as a raw cpSync error on a missing game/, and never
// leaving a half-copied /output behind for the next step to trip over.
const preflight = dossierRefusals(here, 'game', caps);
if (preflight.length > 0) {
  console.error([
    `main.ts: source tree refused before copying (${preflight.length === 1 ? '1 reason' : `${preflight.length} reasons`}):`,
    ...preflight.map((line) => `  ${line}`),
  ].join('\n'));
  process.exit(1);
}

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });

let wroteDossier = false;
try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  wroteDossier = true;
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(refusalReport(out, 'game', caps, err));
  process.exitCode = 1;
}

// Post-write verification: re-read what was written and confirm the copy and the
// dossier agree with the source. A partial copy, a stale file left in a reused
// output directory, or a dossier naming the wrong bytes must fail loudly here,
// not ship silently to the scorer. Read-only: it changes no output bytes.
if (wroteDossier) {
  const problems = verifyOutput(here, out);
  if (problems.length > 0) {
    console.error([
      `main.ts: verification failed after writing dossier.json (${problems.length === 1 ? '1 problem' : `${problems.length} problems`}):`,
      ...problems.map((line) => `  ${line}`),
    ].join('\n'));
    process.exitCode = 1;
  }
}

// ---- dossier refusals: every refusal buildDossier would make, listed at once ----

function dossierRefusals(dir: string, root: 'game' | 'app', caps: DossierCaps): string[] {
  const found: string[] = [];
  const n = (v: number): string => v.toLocaleString('en-US');
  const cap = (k: 'max_files' | 'max_bytes' | 'path_max_bytes'): number | undefined => (caps as unknown as Record<string, number | undefined>)[`${root}_${k}`];
  const isDirectory = (path: string): boolean => {
    try { return lstatSync(path).isDirectory(); } catch { return false; }
  };
  const listing = (path: string, shown: string) => {
    try { return readdirSync(path, { withFileTypes: true }); } catch {
      found.push(`dossier: ${shown} cannot be read`);
      return [];
    }
  };

  const treeDir = join(dir, root);
  const maxEntries = cap('max_files') ?? Infinity;
  const maxTreeBytes = cap('max_bytes') ?? Infinity;
  const maxPathBytes = cap('path_max_bytes') ?? GAME_PATH_MAX_BYTES;
  if (!isDirectory(treeDir)) found.push(`dossier: ${root}/ is missing or not a directory (it is a directory of static files, its index.html at its root)`);
  else {
    const files: { path: string; bytes: number }[] = [];
    const directories: string[] = [];
    const longPaths: string[] = [];
    const under = new Map<string, number>();
    let entries = 0;
    const stack = [''];
    while (stack.length > 0) {
      const rel = stack.pop()!;
      for (const e of listing(rel === '' ? treeDir : join(treeDir, rel), rel === '' ? `${root}/` : `${root}/${rel}/`)) {
        const path = rel === '' ? e.name : `${rel}/${e.name}`;
        const pathBytes = Buffer.byteLength(path);
        if (pathBytes > maxPathBytes) longPaths.push(`dossier cap: ${root}/${path} is a path of ${n(pathBytes)} bytes (max ${n(maxPathBytes)})`);
        entries++;
        const top = path.split('/')[0]!;
        const st = lstatSync(join(treeDir, path));
        if (st.isDirectory()) { directories.push(path); stack.push(path); }
        else if (st.isFile()) files.push({ path, bytes: st.size });
        else found.push(`dossier: ${root}/${path} is a symbolic link or special file (${root}/ holds plain files and directories only)`);
        if (rel !== '') under.set(top, (under.get(top) ?? 0) + 1);
      }
    }
    found.push(...longPaths.slice(0, 5));
    if (longPaths.length > 5) found.push(`dossier cap: ... and ${n(longPaths.length - 5)} more paths under ${root}/ over ${n(maxPathBytes)} bytes`);
    if (entries > maxEntries) {
      const most = [...under].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([top, count]) => `${root}/${top}/ (${n(count)})`);
      found.push(`dossier cap: ${root}/ has ${n(entries)} files and directories (max ${n(maxEntries)})${most.length > 0 ? `; the most in ${most.join(', ')}` : ''}`);
    }
    const total = files.reduce((sum, f) => sum + f.bytes, 0);
    if (total > maxTreeBytes) {
      const largest = [...files].sort((a, b) => b.bytes - a.bytes).slice(0, 3).map((f) => `${root}/${f.path} (${n(f.bytes)} bytes)`);
      found.push(`dossier cap: ${root}/'s files come to ${n(total)} bytes (max ${n(maxTreeBytes)}); the largest: ${largest.join(', ')}`);
    }
    const index = files.find((f) => f.path === 'index.html');
    if (directories.includes('index.html')) found.push(`dossier: ${root}/index.html is a directory, not the page`);
    else if (index === undefined) found.push(`dossier: ${root}/index.html is missing (the page a browser opens, at ${root}/'s root)`);
    else if (index.bytes > INDEX_HTML_MAX_BYTES) found.push(`dossier cap: ${root}/index.html is ${n(index.bytes)} bytes (max ${n(INDEX_HTML_MAX_BYTES)})`);
  }

  const shotsDir = join(dir, 'screenshots');
  const maxShots = Math.min(caps.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES);
  const maxShotBytes = Math.min(caps.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES);
  if (!isDirectory(shotsDir)) found.push('dossier: screenshots/ is missing or not a directory (it holds your PNG or JPEG screenshots, the first by name the cover)');
  else {
    const shots = listing(shotsDir, 'screenshots/')
      .filter((e) => e.isFile() && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort();
    if (shots.length === 0) found.push('dossier: screenshots/ holds no image (the first by name is the cover)');
    if (shots.length > maxShots) found.push(`dossier cap: screenshots/ has ${n(shots.length)} files (max ${n(maxShots)}): ${shots.join(', ')}`);
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    for (const name of shots) {
      const path = join(shotsDir, name);
      if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) found.push(`dossier: screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters, not starting with . or -`);
      const bytes = lstatSync(path).size;
      if (bytes > maxShotBytes) found.push(`dossier cap: screenshots/${name} is ${n(bytes)} bytes (max ${n(maxShotBytes)})`);
      const head = Buffer.alloc(8);
      const fd = openSync(path, 'r');
      try { readSync(fd, head, 0, 8, 0); } finally { closeSync(fd); }
      if (!head.equals(png) && !(head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff)) {
        found.push(`dossier: screenshots/${name} is neither a PNG nor a JPEG (screenshots/ holds only the images)`);
      }
    }
  }
  return found;
}

function refusalReport(dir: string, root: 'game' | 'app', caps: DossierCaps, err: Error): string {
  let found: string[] = [];
  try { found = dossierRefusals(dir, root, caps); } catch { /* buildDossier's own words below still name it */ }
  if (found.length === 0) return `main.ts: no dossier.json written: ${err.message}`;
  return [
    `main.ts: no dossier.json written: buildDossier refuses this entry (${found.length === 1 ? '1 reason' : `${found.length} reasons`}):`,
    ...found.map((line) => `  ${line}`),
    `(buildDossier stopped at the first it met: ${err.message})`,
  ].join('\n');
}

// ---- post-write verification: the output must be the source, byte for byte ----

/** A directory's files: POSIX relative path to size, how many directories it holds, and any non-file entry. */
function walkFiles(root: string): { files: Map<string, number>; directories: number; special: string[] } {
  const files = new Map<string, number>();
  const special: string[] = [];
  let directories = 0;
  const stack = [''];
  while (stack.length > 0) {
    const rel = stack.pop()!;
    let entries;
    try {
      entries = readdirSync(rel === '' ? root : join(root, rel), { withFileTypes: true });
    } catch {
      continue; // the caller reports the missing files this leaves behind
    }
    for (const e of entries) {
      const path = rel === '' ? e.name : `${rel}/${e.name}`;
      let st;
      try { st = lstatSync(join(root, path)); } catch { continue; }
      if (st.isDirectory()) { directories++; stack.push(path); }
      else if (st.isFile()) files.set(path, st.size);
      else special.push(path);
    }
  }
  return { files, directories, special };
}

/**
 * Everything the written output must satisfy, as a list of problems (empty when
 * it is good): the copied trees equal the source trees, dossier.json parses and
 * is this entry's dossier, every image it names is the screenshot on disk (same
 * name, media type, sha256 and base64), and its Game-block totals are the copied
 * game tree's own totals.
 */
function verifyOutput(src: string, out: string): string[] {
  const problems: string[] = [];
  const n = (v: number): string => v.toLocaleString('en-US');
  const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const jpeg = Buffer.from([0xff, 0xd8, 0xff]);
  const mediaOf = (bytes: Buffer): string | null =>
    bytes.subarray(0, 8).equals(png) ? 'image/png' : bytes.subarray(0, 3).equals(jpeg) ? 'image/jpeg' : null;

  // 1. The copied trees must equal the source trees: same files, same sizes, nothing extra.
  let outShots: Map<string, number> | null = null;
  for (const tree of ['game', 'screenshots'] as const) {
    const from = walkFiles(join(src, tree));
    const to = walkFiles(join(out, tree));
    if (tree === 'screenshots') outShots = to.files;
    for (const [path, size] of [...from.files].sort()) {
      if (!to.files.has(path)) problems.push(`verify: ${tree}/${path} was not copied to the output`);
      else if (to.files.get(path) !== size) problems.push(`verify: ${tree}/${path} copied as ${n(to.files.get(path)!)} bytes, source is ${n(size)} bytes`);
    }
    for (const path of [...to.files.keys()].sort()) {
      if (!from.files.has(path)) problems.push(`verify: ${tree}/${path} is in the output but not in the source (a stale file in a reused output directory?)`);
    }
    for (const path of from.special) problems.push(`verify: ${tree}/${path} is a symbolic link or special file`);
    for (const path of to.special) problems.push(`verify: ${tree}/${path} is a symbolic link or special file in the output`);
  }

  // 2. dossier.json must parse and be the dossier this entry's bytes describe.
  let doc: unknown;
  try {
    doc = JSON.parse(readFileSync(join(out, 'dossier.json'), 'utf8'));
  } catch (err) {
    problems.push(`verify: dossier.json cannot be read back as JSON (${(err as Error).message})`);
    return problems;
  }
  if (typeof doc !== 'object' || doc === null || Array.isArray(doc)) {
    problems.push('verify: dossier.json is not a JSON object');
    return problems;
  }
  const d = doc as Record<string, unknown>;
  if (d.schema !== DOSSIER_SCHEMA) problems.push(`verify: dossier.json schema is ${JSON.stringify(d.schema)}, not ${JSON.stringify(DOSSIER_SCHEMA)}`);
  if (d.cover !== 0) problems.push(`verify: dossier.json cover is ${JSON.stringify(d.cover)}, not 0`);
  if (typeof d.text !== 'string' || !d.text.startsWith('## Game')) problems.push('verify: dossier.json text is not the "## Game" block');
  if (!Array.isArray(d.images)) {
    problems.push('verify: dossier.json images is not an array');
  } else {
    // 3. Every image the dossier names must be the screenshot on disk: same name, type and bytes.
    for (const image of d.images) {
      if (typeof image !== 'object' || image === null || Array.isArray(image)) { problems.push('verify: dossier.json holds an image that is not an object'); continue; }
      const img = image as Record<string, unknown>;
      if (typeof img.name !== 'string') { problems.push('verify: dossier.json holds an image with no name'); continue; }
      const name = img.name;
      let bytes: Buffer;
      try { bytes = readFileSync(join(out, 'screenshots', name)); } catch { problems.push(`verify: dossier.json names screenshots/${name}, which is not in the output`); continue; }
      const media = mediaOf(bytes);
      if (img.media_type !== media) problems.push(`verify: dossier.json says screenshots/${name} is ${JSON.stringify(img.media_type)}, the bytes are ${media ?? 'neither PNG nor JPEG'}`);
      if (img.sha256 !== createHash('sha256').update(bytes).digest('hex')) problems.push(`verify: dossier.json sha256 for screenshots/${name} does not match the file on disk`);
      if (img.base64 !== bytes.toString('base64')) problems.push(`verify: dossier.json base64 for screenshots/${name} does not match the file on disk`);
    }
    for (const name of [...(outShots ?? new Map<string, number>()).keys()].sort()) {
      if (!d.images.some((image) => typeof image === 'object' && image !== null && (image as Record<string, unknown>).name === name)) {
        problems.push(`verify: screenshots/${name} is in the output but the dossier does not name it`);
      }
    }
  }

  // 4. The dossier's Game-block totals must be the copied game tree's own totals.
  const game = walkFiles(join(out, 'game'));
  const totalBytes = [...game.files.values()].reduce((a, b) => a + b, 0);
  const count = game.files.size + game.directories;
  if (typeof d.text === 'string' && !d.text.includes(`Totals: ${count} files and directories (${totalBytes} bytes)`)) {
    problems.push(`verify: dossier.json text names different Game totals than the copied game/ (${n(count)} entries, ${n(totalBytes)} bytes)`);
  }
  return problems;
}
