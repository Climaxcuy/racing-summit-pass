// Summit Pass — entrypoint (Node 22, standard library only).
//
// The hand-in for "Make the best racing game": the game is the static files
// in game/ (index.html plus its ES modules, three.js vendored under
// game/vendor/, no network request anywhere) and the screenshots in
// screenshots/ (the first by name is the cover). This program copies both
// into the output directory the grader hands it (MAKEFUN_OUTPUT_DIR, or
// /output inside the grader) and writes /output/dossier.json, the summary
// the judge reads, using the vendored make.fun library.
//
// Deterministic by construction: no timestamp, no random value and no
// environment reading anywhere in this file, so two runs byte-match.
//
// Local check before submit:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';
import { DossierError } from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

// The repo root is the directory this file lives in.
const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// 1. Ship the game and its screenshots, exactly as committed.
mkdirSync(outputDir, { recursive: true });
cpSync(join(repoRoot, 'game'), join(outputDir, 'game'), { recursive: true });
mkdirSync(join(outputDir, 'screenshots'), { recursive: true });
if (existsSync(join(repoRoot, 'screenshots'))) {
  cpSync(join(repoRoot, 'screenshots'), join(outputDir, 'screenshots'), { recursive: true });
}

// 2. The judge's caps for a game entry: dossier text, screenshot count and
// size, and the size of the game tree itself. A file over any of these is a
// refused entry, so the caps are checked here, before the dossier is built.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

// 3. Build the dossier the judge reads and write it next to the game.
try {
  writeFileSync(join(outputDir, 'dossier.json'), buildDossier(outputDir, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  console.error('main.ts: fix the file the message names (screenshot over 256 KiB,');
  console.error('main.ts: game tree over 48 MiB / 993 entries, or a missing index.html)');
  process.exitCode = 1;
}
