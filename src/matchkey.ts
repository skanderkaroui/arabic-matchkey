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
// Every Unicode scalar value whose NFKC contains `@`, `:`, or `.` lies in these ranges.
const MAYBE_EXACT = /[@:.]|[\u2024-\u33ff\ufe10-\ufe6f\uff00-\uff65\u{1f100}-\u{1f1ff}]/u;

/** True when the whole trimmed value (ignoring invisible format characters) is one email address or URL. */
export function looksExact(text: string): boolean {
  const value = text.replace(/\p{Cf}/gu, "").trim();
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

const RULE_BIT = new Map<string, number>(RULES.map((rule, i) => [rule.id, 1 << i]));
const bit = (id: RuleId): number => RULE_BIT.get(id)!;

const STRICT_MASK = PRESETS.strict.reduce((m, id) => m | bit(id), 0);
const PRESET_MASKS: Record<PresetName, number> = {
  strict: STRICT_MASK,
  text: PRESETS.text.reduce((m, id) => m | bit(id), 0),
  names: PRESETS.names.reduce((m, id) => m | bit(id), 0),
};

const B_INVISIBLE = bit("invisible");
const B_NFKC = bit("nfkc");
const B_DIGITS = bit("digits");
const B_LOWERCASE = bit("lowercase");
const B_LATIN_ACCENTS = bit("latin-accents");
const B_WHITESPACE = bit("whitespace");

function compile(mask: number): Key {
  if (mask === 0) return (input) => input;
  const chars = new Map<string, string>();
  for (let i = 0; i < RULES.length; i++) {
    const rule = RULES[i]!;
    if ((mask & (1 << i)) !== 0 && rule.chars) {
      for (const [from, to] of Object.entries(rule.chars)) chars.set(from, to);
    }
  }
  const fold = chars.size
    ? new RegExp(`[${[...chars.keys()].map((c) => `\\u{${c.codePointAt(0)!.toString(16)}}`).join("")}]`, "gu")
    : null;
  const hasInvisible = (mask & B_INVISIBLE) !== 0;
  const hasNfkc = (mask & B_NFKC) !== 0;
  const hasDigits = (mask & B_DIGITS) !== 0;
  const hasLowercase = (mask & B_LOWERCASE) !== 0;
  const hasLatinAccents = (mask & B_LATIN_ACCENTS) !== 0;
  const hasWhitespace = (mask & B_WHITESPACE) !== 0;

  return (input) => {
    let text = input;
    if (hasInvisible) text = text.replace(/\p{Cf}/gu, "");
    if (hasNfkc) text = text.normalize("NFKC");
    if (fold) text = text.replace(fold, (c) => chars.get(c)!);
    if (hasDigits) text = text.replace(/(?![0-9])\p{Nd}/gu, asciiDigit);
    if (hasLowercase) {
      // Lowercasing can emit characters NFKC rewrites (ǆ → dž, i + U+0307 mark order), so settle once more.
      text = text.toLowerCase();
      if (hasNfkc) text = text.normalize("NFKC");
    }
    if (hasLatinAccents) text = stripLatinAccents(text);
    if (hasWhitespace) text = text.replace(/\s+/gu, " ").trim();
    return text;
  };
}

const cache = new Map<number, Key>();
function keyForMask(mask: number): Key {
  let key = cache.get(mask);
  if (!key) cache.set(mask, (key = compile(mask)));
  return key;
}

function maskFor(preset: Preset): number {
  if (typeof preset === "string") {
    if (!Object.hasOwn(PRESET_MASKS, preset)) throw new RangeError(`unknown preset: ${String(preset)}`);
    return PRESET_MASKS[preset];
  }
  let mask = 0;
  for (const id of preset) {
    const b = RULE_BIT.get(id);
    if (b === undefined) throw new RangeError(`unknown rule: ${String(id)}`);
    mask |= b;
  }
  return mask;
}

/**
 * The comparison key for `text`. Apply it to both sides of every comparison.
 * Lossy by design: never store or display it in place of the original.
 */
export function matchKey(text: string, preset: Preset = "text", options: Options = {}): string {
  const mask = maskFor(preset);
  if (options.guard !== false && (mask & ~STRICT_MASK) !== 0 && MAYBE_EXACT.test(text)) {
    // Decide on the strict key, so invisible characters cannot change the verdict between passes.
    const strict = keyForMask(STRICT_MASK)(text);
    if (looksExact(strict)) {
      const guardedMask = mask & STRICT_MASK;
      return guardedMask === STRICT_MASK ? strict : keyForMask(guardedMask)(text);
    }
  }
  return keyForMask(mask)(text);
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
