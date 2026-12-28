#!/usr/bin/env node
/** Builds `dist/embedded/tilawa-embedded.js`: the engine as one script for a native app's JS engine (ADR 0002). */
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const options = {
  entryPoints: [fileURLToPath(new URL("../src/embedded.ts", import.meta.url))],
  bundle: true,
  // A classic script defining the global `Tilawa`: no imports, no Node or DOM APIs.
  format: "iife",
  globalName: "Tilawa",
  platform: "neutral",
  // JavaScriptCore from iOS 15.4 (the engine calls `Array.prototype.at`), QuickJS.
  target: ["es2022", "safari15"],
  logLevel: "warning",
};
const portable = { define: { __tilawaAndroidVocabulary: "undefined" } };

/** The bundle's source, built in memory (tests). */
export async function bundle() {
  const { outputFiles } = await build({ ...options, ...portable, write: false });
  return outputFiles[0].text;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  // After sync-engine: npm run build:embedded -- --android. Never overwrite the portable bundle.
  const android = process.argv.includes("--android");
  const extra = android ? await (await import("./android-vocabulary.mjs")).androidVocabulary() : portable;
  const name = android ? "tilawa-android.js" : "tilawa-embedded.js";
  await build({ ...options, ...extra, outfile: fileURLToPath(new URL(`../dist/embedded/${name}`, import.meta.url)) });
}
