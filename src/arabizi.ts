/**
 * EXPERIMENTAL, and not an established convention: no reference library or
 * platform in the research behind this package folds Arabizi. This is one
 * possible design, kept out of the main entry point on purpose.
 *
 * `arabiziKey` maps a name written in Arabic script OR in Latin letters (with
 * Maghreb digit-letters: 3 7 9 5 2) to a short consonant skeleton, so that
 * "محمد", "Mohamed" and "Mo7amed" share one key. It is lossy and recall-first:
 * حسن (Hassan) and حسين (Hussein) get the same key. Use it for name search
 * suggestions only, ranked below exact matches. Never for rules, equality,
 * ids, phone numbers or codes.
 *
 * Digits are folded only inside tokens that mix Latin letters and digits, so
 * "7" and "2024" alone stay numbers.
 */
import { matchKey } from "./matchkey.js";
import { PRESETS } from "./rules.js";

// Digit-letters seen in Maghreb Arabizi (3=ع 7=ح 9=ق 5=خ 2=ء). 6 and 8 vary by region and are left alone.
const DIGIT_LETTERS: Record<string, string> = { "2": "", "3": "", "5": "X", "7": "h", "9": "k" };

// Skeleton alphabet: vowels, semivowels, ع and ء are dropped; ق, ك and c/q share "k". Uppercase marks digraph sounds.
const ARABIC: Record<string, string> = {
  ا: "", و: "", ي: "", ى: "", ء: "", ع: "", ة: "",
  ب: "b", ت: "t", ث: "t", ج: "j", ح: "h", خ: "X", د: "d", ذ: "d", ر: "r", ز: "z", س: "s", ش: "S",
  ص: "s", ض: "d", ط: "t", ظ: "z", غ: "G", ف: "f", ق: "k", ك: "k", ل: "l", م: "m", ن: "n", ه: "h",
};
const LATIN: Record<string, string> = {
  a: "", e: "", i: "", o: "", u: "", y: "", w: "", c: "k", q: "k", v: "f", p: "b", g: "G",
  "'": "", "’": "", "ʿ": "", "ʾ": "", "`": "", "-": "",
};
const DIGRAPHS: [RegExp, string][] = [
  [/kh/g, "X"], [/gh/g, "G"], [/[sc]h/g, "S"], [/th/g, "t"], [/dh/g, "d"], [/ph/g, "f"], [/dj/g, "j"],
];

// ة is dropped in the skeleton, so it must not first become ه.
const BASE = PRESETS.names.filter((rule) => rule !== "teh-marbuta");

export function arabiziKey(text: string): string {
  const skeleton = matchKey(text, BASE, { guard: false })
    .split(" ")
    .map((token) => {
      let t = token;
      if (/\p{Script=Latin}/u.test(t) && /\d/.test(t)) t = t.replace(/\d/g, (d) => DIGIT_LETTERS[d] ?? d);
      for (const [pattern, to] of DIGRAPHS) t = t.replace(pattern, to);
      const letters = Array.from(t, (c) => ARABIC[c] ?? LATIN[c] ?? c).join("").replace(/(.)\1+/gu, "$1");
      // A final h is ة or ه in Arabic and often absent in Latin (Fatima / Fatimah / فاطمة / فاطمه).
      return letters.length > 1 ? letters.replace(/h$/, "") : letters;
    })
    .join("");
  return skeleton.replace(/(.)\1+/gu, "$1");
}
