import type { AndroidVocabulary } from "../src/embedded.js";
import { loadReferenceIndex, type ReferenceIndex } from "../src/engine/reference.js";

/** Proof follows the parsed asset, not a session-global flag or caller-supplied version. */
export function androidReference(sha256: string, bind: (index: ReferenceIndex) => void): AndroidVocabulary {
  const verified = new WeakSet<object>();
  return {
    load(host, base, file) {
      if (sha256 !== file.sha256 || !host.loadVerifiedText) return;
      const asset = JSON.parse(host.loadVerifiedText({ url: base + file.path, key: file.path, bytes: file.bytes, sha256 }));
      verified.add(asset);
      return asset;
    },
    index(asset) {
      const index = loadReferenceIndex(asset);
      if (verified.delete(asset)) bind(index);
      return index;
    },
  };
}
