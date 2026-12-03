// main.ts — Summit Pass entrypoint (authored in this builder session).
//
// Job: copy the finished game (game/ + screenshots/) into the output
// directory the harness points at, then build the dossier with the kit's
// buildDossier helper. Node 22 standard library only; no network, no
// timestamps, no randomness — the grader runs this twice and the two
// outputs must be byte-identical.
//
// Layout of this repo:
//   game/         the playable game (index.html + src/*.js + vendor/three.min.js)
//   screenshots/  01-cover.png … 04-end.png, rendered from this game
//   vendor/       makefun-game.ts, copied unchanged from the official kit
//   main.ts       this file
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier } from "./vendor/makefun-game.ts";

// The dossier text budget: the judge view caps source text at 160 KiB, so
// the dossier is built with the same ceiling.
const CAPS = { text_max_bytes: 160000 };

const HERE = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = resolve(HERE);
const GAME_DIR = join(REPO_ROOT, "game");
const SHOTS_DIR = join(REPO_ROOT, "screenshots");

function fail(message: string): never {
  console.error("main.ts: " + message);
  process.exit(1);
}

function main(): void {
  const outputDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";
  const out = resolve(outputDir);

  if (!existsSync(GAME_DIR)) fail("game/ is missing from the repo root");
  if (!existsSync(SHOTS_DIR)) fail("screenshots/ is missing from the repo root");

  // Start from a clean output directory so stale files can never leak in.
  // Clear the directory's contents, never the directory itself: the harness
  // may hand over a pre-created or mounted output dir that cannot be removed.
  mkdirSync(out, { recursive: true });
  for (const name of readdirSync(out)) {
    rmSync(join(out, name), { recursive: true, force: true });
  }

  // Copy the whole game and every screenshot, preserving bytes exactly.
  cpSync(GAME_DIR, join(out, "game"), { recursive: true });
  cpSync(SHOTS_DIR, join(out, "screenshots"), { recursive: true });

  // buildDossier is synchronous and RETURNS the dossier text (it does not
  // write the file itself): the entrypoint writes it to dossier.json so the
  // grader finds byte-identical output on every run.
  try {
    const dossier = buildDossier(out, CAPS);
    // buildDossier returns the dossier as raw bytes (Uint8Array); write
    // those bytes verbatim — never String(...) them (that would emit the
    // decimal byte list instead of the JSON text).
    const bytes = typeof dossier === "string"
      ? Buffer.from(dossier, "utf8")
      : Buffer.from(dossier as Uint8Array);
    writeFileSync(join(out, "dossier.json"), bytes);
    console.log("main.ts: dossier written (" + bytes.length + " bytes) for Summit Pass");
  } catch (error: unknown) {
    const reason = error instanceof Error ? error.message : String(error);
    fail("buildDossier rejected the entry: " + reason);
  }
}

main();
