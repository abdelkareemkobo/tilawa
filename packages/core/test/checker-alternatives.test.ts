import { expect, it } from "vitest";
import { bindAlternatives, packAlternatives, packagedAlternatives } from "../src/checker-alternatives.js";
import { alternativeTables, lexicalWords } from "../src/checker-lexical.js";
import { loadReferenceIndex } from "../src/reference.js";

function reference(isolated = "قaمaر") {
  return loadReferenceIndex({
    version: "same-version", inventory: { id: "synthetic", tokens: "نūحبصāلiحقaمر" }, text: "", profile: {},
    ayahs: [
      { s: 1, a: 1, w: ["1"], p: "نūح", o: [0], iso: ["نūح"] },
      { s: 1, a: 2, w: ["2", "3", "4", "5", "6"], p: "بصāāلiحننن", o: [0, 1, 1, 7, 7], iso: ["", "", isolated, "", ""] },
      { s: 2, a: 2, w: ["7"], p: "صāلiح", o: [0], iso: [""] },
    ],
  });
}

it("skips assimilated neighbours, preserves both ends of an ayah and never crosses a surah", () => {
  const index = reference();
  bindAlternatives(index, packAlternatives(alternativeTables(index)));
  const known = packagedAlternatives(index)!;
  expect(known("ب", "^|ص")).toBe(true);
  expect(known("صāلiح", "ب|ن")).toBe(true);
  expect(known("نن", "ح|$")).toBe(true);
  expect(known("نن", "ح|ص")).toBe(false);
  expect(known("صāلiح", "^|$")).toBe(true);
  expect(known("صāلiح")).toBe(false);
  expect(known("صāلiح", "^|ن")).toBe(false);
  expect(known("قaمaر")).toBe(true);
  expect(known("نūح", "ب|ن")).toBe(true);
  expect(known("", "^|$")).toBe(false);
  expect(known("ā".repeat(50))).toBe(false);
});

it("keeps whole-word and own-form rules and isolates equal-version references", () => {
  const original = reference(), changed = reference("صāلiح");
  bindAlternatives(original, packAlternatives(alternativeTables(original)));
  const words = lexicalWords(original);
  expect(words.alternative(0, "صāāلiح", { before: "aب", after: "ننن" })).toBe(true);
  expect(words.alternative(0, "صāلiح", { before: "", after: "" })).toBe(true);
  expect(words.alternative(0, "صāلiح", { before: "ن", after: "ب" })).toBe(false);
  expect(words.alternative(0, "صāلiح")).toBe(false);
  expect(words.alternative(3, "صāلiح", {})).toBe(false);
  expect(lexicalWords(changed).alternative(0, "صāلiح")).toBe(true);
});

it("uses fixed-width code-unit order even for prefixes, delimiters and surrogate pairs", () => {
  const index = reference();
  const entries = ["a", "ab", "aa", "a|", "aن", "نن", "\u{10400}", "ن|a", "بنa", "abc"];
  const packed = (keys: string[]) => packAlternatives({ isolated: new Set(keys), connected: new Map() });
  expect(packed(entries)).toEqual(packed([...entries].reverse()));
  bindAlternatives(index, packed(entries));
  const known = packagedAlternatives(index)!;
  for (const word of entries) expect(known(word)).toBe(true);
  for (const word of ["", "aا", "az", "با", "abcن", "ن|", "\u{10401}"]) expect(known(word)).toBe(false);
});
