import { PRESETS, RULES, type PresetName, type RuleId } from "./rules.js";

/** A preset name, or an explicit rule list for a custom preset. */
export type Preset = PresetName | readonly RuleId[];

export interface Options {
  /**
   * Whole-value guard, on by default: a value that is entirely an email address
   * or a URL gets the `strict` key whatever the preset, so Arabic and accent
   * folds never alter it. Pass `false` to apply the preset to everything.
   */
  guard?: boolean;
}

type Key = (text: string) => string;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/u;
const URL_LIKE = /^(?:[a-z][a-z0-9+.-]*:\/\/|www\.)\S+$/iu;

/** True when the whole trimmed value is one email address or URL. */
export function looksExact(text: string): boolean {
  const value = text.trim();
  return EMAIL.test(value) || URL_LIKE.test(value);
}

const digitCache = new Map<string, string>();
// Nd digits come in runs that start at a zero and hold a multiple of ten, so the
// distance from the start of the run, mod 10, is the digit's value.
function asciiDigit(digit: string): string {
  let value = digitCache.get(digit);
  if (value === undefined) {
    let start = digit.codePointAt(0)!;
    const code = start;
    while (/\p{Nd}/u.test(String.fromCodePoint(start - 1))) start--;
    value = String((code - start) % 10);
    digitCache.set(digit, value);
  }
  return value;
}

const stripLatinAccents = (text: string) =>
  text.replace(/\p{Script=Latin}\p{M}*/gu, (letter) => letter.normalize("NFD").replace(/\p{M}/gu, ""));

function compile(ruleIds: readonly RuleId[]): Key {
  const on = new Set(ruleIds);
  const chars = new Map<string, string>();
  for (const rule of RULES) {
    if (on.has(rule.id) && rule.chars) for (const [from, to] of Object.entries(rule.chars)) chars.set(from, to);
  }
  const fold = chars.size
    ? new RegExp(`[${[...chars.keys()].map((c) => `\\u{${c.codePointAt(0)!.toString(16)}}`).join("")}]`, "gu")
    : null;

  return (input) => {
    let text = input;
    if (on.has("invisible")) text = text.replace(/\p{Cf}/gu, "");
    if (on.has("nfkc")) text = text.normalize("NFKC");
    if (fold) text = text.replace(fold, (c) => chars.get(c)!);
    if (on.has("digits")) text = text.replace(/\p{Nd}/gu, asciiDigit);
    if (on.has("lowercase")) {
      // Lowercasing can emit characters NFKC rewrites (ǆ → dž, i + U+0307 mark order), so settle once more.
      text = text.toLowerCase();
      if (on.has("nfkc")) text = text.normalize("NFKC");
    }
    if (on.has("latin-accents")) text = stripLatinAccents(text);
    if (on.has("whitespace")) text = text.replace(/\s+/gu, " ").trim();
    return text;
  };
}

const KNOWN_RULES: ReadonlySet<string> = new Set(RULES.map((rule) => rule.id));

const cache = new Map<string, Key>();
function keyFor(preset: Preset): Key {
  const ids = typeof preset === "string" ? PRESETS[preset] : preset;
  if (!ids) throw new RangeError(`unknown preset: ${String(preset)}`);
  if (typeof preset !== "string") {
    for (const id of ids) {
      if (!KNOWN_RULES.has(id)) throw new RangeError(`unknown rule: ${String(id)}`);
    }
  }
  const name = typeof preset === "string" ? preset : [...ids].sort().join(",");
  let key = cache.get(name);
  if (!key) cache.set(name, (key = compile(ids)));
  return key;
}

/**
 * The comparison key for `text`. Apply it to both sides of every comparison.
 * Lossy by design: never store or display it in place of the original.
 */
export function matchKey(text: string, preset: Preset = "text", options: Options = {}): string {
  if (options.guard !== false) {
    // Decide on the strict key, so invisible characters cannot change the verdict between passes.
    const strict = keyFor("strict")(text);
    if (looksExact(strict)) return strict;
  }
  return keyFor(preset)(text);
}

export function equals(a: string, b: string, preset: Preset = "text", options?: Options): boolean {
  return matchKey(a, preset, options) === matchKey(b, preset, options);
}

/** Keys are trimmed, so a needle cannot express leading or trailing spaces. An empty needle matches. */
export function contains(haystack: string, needle: string, preset: Preset = "text", options?: Options): boolean {
  return matchKey(haystack, preset, options).includes(matchKey(needle, preset, options));
}

export function startsWith(text: string, prefix: string, preset: Preset = "text", options?: Options): boolean {
  return matchKey(text, preset, options).startsWith(matchKey(prefix, preset, options));
}
