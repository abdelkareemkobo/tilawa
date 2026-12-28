import type { ReferenceIndex } from "./reference.js";

export type AlternativeLookup = (word: string, context?: string) => boolean;
type Rows = (string | null)[];
export type PackedAlternatives = [isolated: Rows, connected: Rows];

/** Build time only. UTF-16 length is both the bucket and the stride; sort by code unit, not locale. */
export function packAlternatives({ isolated, connected }: {
  isolated: ReadonlySet<string>;
  connected: ReadonlyMap<string, ReadonlySet<string>>;
}): PackedAlternatives {
  const group = (keys: Iterable<string>): Rows => {
    const buckets: string[][] = [];
    for (const key of keys) (buckets[key.length] ??= []).push(key);
    return Array.from(buckets, bucket => bucket ? bucket.sort().join("") : null);
  };
  function* contextual() {
    for (const [word, contexts] of connected) {
      // An isolated pronunciation is already accepted in every context. The suffix is always X|Y.
      if (!isolated.has(word)) for (const context of contexts) yield word + context;
    }
  }
  return [group(isolated), group(contextual())];
}

function contains(rows: Rows, key: string): boolean {
  const width = key.length;
  const row = rows[width];
  if (!row) return false;
  let lo = 0, hi = row.length / width;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    const start = mid * width;
    let i = 0;
    while (i < width && row.charCodeAt(start + i) === key.charCodeAt(i)) i++;
    if (i === width) return true;
    if (row.charCodeAt(start + i) < key.charCodeAt(i)) lo = mid + 1;
    else hi = mid;
  }
  return false;
}

let packaged: WeakMap<ReferenceIndex, AlternativeLookup> | undefined;

/** Only for an index just loaded from the verified bytes that produced these tables. */
export function bindAlternatives(index: ReferenceIndex, [isolated, connected]: PackedAlternatives): void {
  packaged ??= new WeakMap();
  packaged.set(index, (word, context) => contains(isolated, word) ||
    (context !== undefined && contains(connected, word + context)));
}

export function packagedAlternatives(index: ReferenceIndex): AlternativeLookup | undefined {
  return packaged?.get(index);
}
