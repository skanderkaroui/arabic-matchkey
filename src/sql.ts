import { matchKey, type Options, type Preset } from "./matchkey.js";

function nextPrefix(lo: string): string {
  let end = lo.length;
  while (end > 0) {
    let start = end - 1;
    let cp = lo.charCodeAt(start);
    if (cp >= 0xdc00 && cp <= 0xdfff && start > 0) {
      const hi = lo.charCodeAt(start - 1);
      if (hi >= 0xd800 && hi <= 0xdbff) {
        start--;
        cp = ((hi - 0xd800) << 10) + (cp - 0xdc00) + 0x10000;
      }
    }
    if (cp < 0x10ffff) {
      const next = cp >= 0xd7ff && cp < 0xe000 ? 0xe000 : cp + 1;
      return lo.slice(0, start) + String.fromCodePoint(next);
    }
    end = start;
  }
  return lo + "\u{10FFFF}";
}

/**
 * Bounds for `key >= lo AND key < hi`, the indexed form of "starts with" on a
 * stored key column. Exact for UTF-8 byte order (SQLite BINARY, PostgreSQL C,
 * MySQL utf8mb4_bin): increments the last Unicode scalar value of `lo` (e.g.
 * `"احم"` → `["احم", "احن"]`), falling back to `U+10FFFF` for an empty key.
 */
export function prefixRange(prefix: string, preset: Preset = "text", options?: Options): [lo: string, hi: string] {
  const lo = matchKey(prefix, preset, options);
  return [lo, nextPrefix(lo)];
}

/**
 * Escapes `%`, `_` and `\` so text matches literally in `LIKE ? ESCAPE '\'`.
 * Escape a key, not raw input: `escapeLike(matchKey(input))`.
 */
export function escapeLike(text: string): string {
  return text.replace(/[\\%_]/g, "\\$&");
}
