// main.ts — Summit Pass entrypoint (authored in this session, R4).
// Copies game/ + screenshots/ into MAKEFUN_OUTPUT_DIR and builds the
// dossier with the vendored kit helper. The output directory itself is
// NEVER removed — only its previous contents are cleared — so a grade
// run never deletes the directory the grader handed us.
//
// Layout rule: every path here is resolved from this file's own location
// (fileURLToPath), never from the process working directory, because the
// server grader runs main.ts from a foreign cwd.
import { buildDossier } from './vendor/makefun-game.ts';
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const gameDir = join(here, 'game');
const shotsDir = join(here, 'screenshots');
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

function clearContents(dir: string): void {
  if (!existsSync(dir)) return;
  for (const entry of readdirSync(dir)) {
    rmSync(join(dir, entry), { recursive: true, force: true });
  }
}

mkdirSync(outDir, { recursive: true });
clearContents(outDir);
cpSync(gameDir, join(outDir, 'game'), { recursive: true });
cpSync(shotsDir, join(outDir, 'screenshots'), { recursive: true });

const dossier = buildDossier(outDir, {
  text_max_bytes: 160 * 1024,
  screenshots: { max: 8, max_bytes: 4 * 1024 * 1024 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000,
});
writeFileSync(join(outDir, 'dossier.json'), dossier);
