import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { alignWordsCtc40ms, loadReferenceIndex, PosteriorFrames, type ReferenceAssetV6 } from "@tilawa/core";
import { refineV6TimelineFromPosteriorFrames } from "../src/v6-session.js";

const asset: ReferenceAssetV6 = JSON.parse(readFileSync(new URL("../../core/assets/ref-v6-45.json", import.meta.url), "utf8"));
const index = loadReferenceIndex({ ...asset, ayahs: asset.ayahs!.filter(({ s, a }) => s === 2 && a === 58) });
const tokenToId = new Map([...index.tokens].map((p, i) => [p, i + 1]));
const words = Array.from({ length: 12 }, (_, i) => i);
const interior = words.slice(1);
const skipped = interior.filter((wi) => wi !== 4);

function frames(heard: number[]) {
  const ids: number[] = [], probs: number[] = [];
  for (const wi of heard) {
    const w = index.words[wi];
    for (const p of index.phonemes.slice(w.start, w.end)) {
      const id = tokenToId.get(p)!;
      ids.push(id, 0, id, 0, 0, id);
      probs.push(0.98, 0.01, 0.98, 0.01, 0.98, 0.01);
    }
  }
  const pf = new PosteriorFrames(tokenToId.size);
  pf.append({ startFrame: 13, nFrames: ids.length / 2, k: 2, ids, probs });
  return pf;
}

function locks(locked: number[]) {
  return locked.map((wi, i) => ({ wi, t10: 100 + i * 40, start10: 0, end10: 0, ref: index.words[wi], aligned: false }));
}

describe("v6 word refinement", () => {
  it.each([
    { name: "ayah start", heard: words, locked: words, expected: words },
    { name: "unspoken prefix", heard: interior, locked: interior, expected: interior },
    { name: "spoken prefix", heard: words, locked: interior, expected: words },
    { name: "passage boundary", heard: words, locked: interior, expected: interior, minWi: 1 },
    { name: "spoken gap after rejected prefix", heard: interior, locked: skipped, expected: interior, fillGaps: true },
    { name: "unspoken gap", heard: skipped, locked: skipped, expected: skipped, fillGaps: true },
    { name: "short chunk", heard: [1, 2], locked: [1, 2], expected: [1, 2] },
  ])("matches direct shifted alignment: $name", ({ heard, locked, expected, minWi, fillGaps }) => {
    const pf = frames(heard);
    const raw = locks(locked);
    for (const shift10ms of [-8, 3]) {
      const timeline = refineV6TimelineFromPosteriorFrames(pf, raw, index, tokenToId, { minWi, fillGaps, shift10ms });
      const spans = alignWordsCtc40ms(pf, index, expected, pf.startFrame, pf.endFrame, { tokenToId, shift10ms });
      expect(timeline).toEqual(spans!.map(({ wi, start10, end10 }) => {
        const { surah, ayah, word } = index.words[wi];
        return { wi, start10, end10, t10: end10, ref: { surah, ayah, word }, aligned: true };
      }));
    }
  });

  it("keeps tracker times when there are too few frames to align", () => {
    const raw = locks(interior);
    expect(refineV6TimelineFromPosteriorFrames(frames([1]), raw, index, tokenToId)).toEqual(raw);
  });
});
