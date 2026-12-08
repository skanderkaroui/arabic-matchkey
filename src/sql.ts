import { matchKey, type Options, type Preset } from "./matchkey.js";

/**
 * Bounds for `key >= lo AND key < hi`, the indexed form of "starts with" on a
 * stored key column. Correct for SQLite's default BINARY collation (UTF-8 byte
 * order). `hi` appends U+10FFFF, the last code point, so it sorts after every
 * key that begins with `lo`.
 */
export function prefixRange(prefix: string, preset: Preset = "text", options?: Options): [lo: string, hi: string] {
  const lo = matchKey(prefix, preset, options);
  return [lo, lo + "\u{10FFFF}"];
}

/**
 * Escapes `%`, `_` and `\` so text matches literally in `LIKE ? ESCAPE '\'`.
 * Escape a key, not raw input: `escapeLike(matchKey(input))`.
 */
export function escapeLike(text: string): string {
  return text.replace(/[\\%_]/g, "\\$&");
}
