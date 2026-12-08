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

// Digit-letters seen in Maghreb Arabizi (3=ع 7=ح 9=ق 5=خ 2=ء, plus 3'=غ 7'=خ). 6 and 8 vary by region and are left alone.
const DIGIT_DIGRAPHS: [RegExp, string][] = [
  [/3['’`]/g, "G"],
  [/7['’`]/g, "X"],
];
const DIGIT_LETTERS: Record<string, string> = { "2": "", "3": "", "5": "X", "7": "h", "9": "k" };

// Skeleton alphabet: vowels, semivowels, ع and ء are dropped; ق, ك and hard c/q share "k". Uppercase marks digraph sounds.
const ARABIC: Record<string, string> = {
  ا: "", و: "", ي: "", ى: "", ء: "", ع: "", ة: "",
  ب: "b", پ: "b", ت: "t", ث: "t", ج: "j", چ: "S", ح: "h", خ: "X", د: "d", ذ: "d", ر: "r", ز: "z", س: "s", ش: "S",
  ص: "s", ض: "d", ط: "t", ظ: "z", غ: "G", ف: "f", ڤ: "f", ق: "k", ڨ: "G", ك: "k", گ: "G", ل: "l", م: "m", ن: "n", ه: "h",
};
const LATIN: Record<string, string> = {
  a: "", e: "", i: "", o: "", u: "", y: "", w: "", c: "k", q: "k", v: "f", p: "b", g: "G",
  "'": "", "’": "", "ʿ": "", "ʾ": "", "`": "", "-": "",
};
const DIGRAPHS: [RegExp, string][] = [
  [/kh/g, "X"], [/gh/g, "G"], [/[sc]h/g, "S"], [/th/g, "t"], [/dh/g, "d"], [/ph/g, "f"], [/dj/g, "j"],
  [/c(?=[eiy])/g, "s"],
];

// ة is dropped in the skeleton, so it must not first become ه.
const BASE = PRESETS.names.filter((rule) => rule !== "teh-marbuta");

export function arabiziKey(text: string): string {
  // Preserve French ç → s before latin-accents strips the cedilla (Fayçal → Faysal).
  const prepared = text.replace(/[çÇ]|c\u0327/gi, "s");
  const skeleton = matchKey(prepared, BASE, { guard: false })
    .split(" ")
    .map((token) => {
      let t = token;
      // Digraphs run before 7 → h so s7/d7/t7/k7 (Is7aq, Med7at, Fat7i) never merge into sh/dh/th/kh.
      for (const [pattern, to] of DIGRAPHS) t = t.replace(pattern, to);
      if (/\p{Script=Latin}/u.test(t) && /\d/.test(t)) {
        for (const [pattern, to] of DIGIT_DIGRAPHS) t = t.replace(pattern, to);
        t = t.replace(/\d/g, (d) => DIGIT_LETTERS[d] ?? d);
      }
      const hadFinalH = /[hهح]$/.test(t);
      let letters = Array.from(t, (c) => ARABIC[c] ?? LATIN[c] ?? c).join("");
      // Strip a token-final h/ه/ح (Fatimah / فاطمه / Salah) without eating medial ح when trailing vowels drop (فتحي / Fathi).
      if (hadFinalH && letters.length > 1) letters = letters.slice(0, -1);
      return letters.replace(/(.)\1+/gu, "$1");
    })
    .join("");
  return skeleton.replace(/(.)\1+/gu, "$1");
}
