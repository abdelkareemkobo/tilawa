import { CONSONANTS, columnCosts, deletionCost, insertionCost } from "./fuzzy.js";

/** The binding is optional. Absent in web, Node, iOS and earlier Android hosts. */
type Step = (...args: (number | ArrayBufferLike)[]) => number;
interface PreparedWindow {
  lo: number;
  n: number;
  ids: Map<string, number>;
  meta: Uint32Array;
  prices: Float64Array;
  rows: Map<string, { id: number; sub: Float64Array; plain: number }>;
}

export function nativeLocalColumn(
  ref: string, opens: (at: number) => boolean, surahFirst: ReadonlySet<number>,
  surahOf: (at: number) => number, jump: number, distance: number, surahEntry: number,
) {
  const step = (globalThis as typeof globalThis & { __tilawaLocalStepV1?: Step }).__tilawaLocalStepV1;
  if (!step) return;

  // Mirror the actual window, not a saved cursor. A restored search may immediately move to a different window.
  // Slot i holds the reference phoneme at lo+i-1. Include both neighbours just OUTSIDE the window for insertions.
  const prepare = (lo: number, n: number): PreparedWindow => {
    const ids = new Map<string, number>();
    const meta = new Uint32Array(3 * (n + 1));
    const prices = new Float64Array(3 * n);
    for (let i = 0; i <= n; i++) {
      const at = lo + i, left = ref[at - 1], right = ref[at];
      const j = i * 3;
      if (left !== undefined) {
        let id = ids.get(left);
        if (id === undefined) ids.set(left, id = ids.size + 1);
        meta[j] = id;
      }
      if (i === n) break;
      if (left !== undefined) prices[j] = insertionCost(ref, at, left);
      if (right !== undefined && right !== left) prices[j + 1] = insertionCost(ref, at, right);
      if (!i) continue;
      const first = opens(at - 1);
      const hit = CONSONANTS.has(left) && (first || ref[at - 2] !== left);
      meta[j + 1] = (first ? 1 : 0) | (hit ? 2 : 0) | (first && surahFirst.has(at - 1) ? 4 : 0);
      if (first) meta[j + 2] = surahOf(at - 1);
      prices[j + 2] = deletionCost(ref, at - 1);
    }
    return { lo, n, ids, meta, prices, rows: new Map() };
  };
  let window: PreparedWindow | undefined;
  const delta = new Float64Array(1);
  const advance = (
    p: string, lo: number, best: number, jumpsTo: number, restart: boolean,
    cost: Float64Array, origin: Int32Array, edits: Int32Array, matches: Int32Array, hits: Int32Array, previous: Int32Array,
    c: Float64Array, o: Int32Array, e: Int32Array, m: Int32Array, q: Int32Array, r: Int32Array,
  ) => {
    const n = cost.length;
    if (!window || window.lo !== lo || window.n !== n) window = prepare(lo, n);
    const { ids, meta, prices, rows } = window;
    let row = rows.get(p);
    if (!row) {
      // Raw substitution costs, not alignSubstring's EDIT-augmented ranking key. 0 is the absent neighbour;
      // a token outside this window must not match that sentinel, even at the very first or last phoneme.
      const costs = columnCosts(p);
      const sub = new Float64Array(ids.size + 1);
      for (const [token, id] of ids) sub[id] = costs.sub(token);
      row = { id: ids.get(p) ?? ids.size + 1, sub, plain: costs.plain };
      rows.set(p, row);
    }
    const mode = (m.length ? 1 : 0) | (q.length ? 2 : 0) | (restart ? 4 : 0);
    return step(n, lo, best, jumpsTo, surahOf(Math.max(0, best - 1)), mode, row.id, row.plain, jump, distance, surahEntry,
      meta.buffer, prices.buffer, row.sub.buffer, delta.buffer,
      cost.buffer, origin.buffer, edits.buffer, matches.buffer, hits.buffer, previous.buffer,
      c.buffer, o.buffer, e.buffer, m.buffer, q.buffer, r.buffer);
  };
  return { advance, delta };
}
