import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { basename, join } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const src = fileURLToPath(new URL("../src", import.meta.url));
const engineFiles = /[/\\](checker-lexical|checker-alternatives|reference)\.ts$/;
const sha256 = bytes => createHash("sha256").update(bytes).digest("hex");

/**
 * Use the same reference loader, normalizer and table builder as the embedded checker. The table is
 * part of this one script, not a separately cached asset. No workspace imports or compiled dist needed.
 * engineDir and reference can also select a research engine and a staged reference for parity runs.
 */
export async function androidVocabulary({
  engineDir = join(src, "engine"),
  reference = new URL("../assets/ref-v6-45.json", import.meta.url),
} = {}) {
  const sources = new Map();
  const { outputFiles } = await build({
    stdin: {
      resolveDir: engineDir,
      contents: `
        import { loadReferenceIndex } from "./reference.js";
        import { alternativeTables } from "./checker-lexical.js";
        import { packAlternatives } from "./checker-alternatives.js";
        export const generate = asset => packAlternatives(alternativeTables(loadReferenceIndex(asset)));
      `,
    },
    bundle: true, write: false, platform: "node", format: "esm",
    plugins: [{
      name: "vocabulary-inputs",
      setup(b) {
        b.onLoad({ filter: engineFiles }, async ({ path }) => {
          const contents = await readFile(path);
          sources.set(basename(path), sha256(contents));
          return { contents, loader: "ts" };
        });
      },
    }],
  });
  const { generate } = await import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].contents).toString("base64")}`);
  const bytes = await readFile(reference);
  const packed = generate(JSON.parse(bytes.toString("utf8")));
  const id = sha256(bytes);
  return {
    // Emit the handful of grouped strings as UTF-8 literals: no second JSON parse, no per-word objects.
    charset: "utf8",
    inject: ["tilawa:android-vocabulary"],
    plugins: [{
      name: "android-vocabulary",
      setup(b) {
        // Refuse to combine the generated data with a different checker, even in an overlay build.
        b.onLoad({ filter: engineFiles }, async ({ path }) => {
          const contents = await readFile(path);
          if (sources.get(basename(path)) !== sha256(contents)) throw new Error(`Vocabulary source mismatch: ${path}`);
          return { contents, loader: "ts" };
        });
        b.onResolve({ filter: /^tilawa:android-vocabulary$/ }, () => ({ path: id, namespace: "vocabulary" }));
        b.onLoad({ filter: /.*/, namespace: "vocabulary" }, () => ({
          resolveDir: src,
          contents: `
            import { bindAlternatives } from "./engine/checker-alternatives.js";
            import { androidReference } from "../scripts/android-reference.ts";
            export const __tilawaAndroidVocabulary = androidReference("${id}", index => bindAlternatives(index, ${JSON.stringify(packed)}));
          `,
        }));
      },
    }],
  };
}
