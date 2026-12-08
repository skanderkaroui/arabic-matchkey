import type { RuleId } from "../src/rules.ts";

/**
 * One pair per row, with the expected verdict under each preset. `rule` ties the
 * row to RULES (and so to its sources); `kept` rows are pairs that must NOT
 * match under any preset; `trade-off` rows are documented false positives.
 */
export interface Case {
  rule: RuleId | "kept" | "trade-off" | "control";
  a: string;
  b: string;
  strict: boolean;
  text: boolean;
  names: boolean;
  why?: string;
}

const all = (rule: Case["rule"], a: string, b: string, why?: string): Case => ({ rule, a, b, strict: true, text: true, names: true, why });
const textUp = (rule: Case["rule"], a: string, b: string, why?: string): Case => ({ rule, a, b, strict: false, text: true, names: true, why });
const namesUp = (rule: Case["rule"], a: string, b: string, why?: string): Case => ({ rule, a, b, strict: false, text: false, names: true, why });
const never = (rule: Case["rule"], a: string, b: string, why?: string): Case => ({ rule, a, b, strict: false, text: false, names: false, why });

export const CASES: Case[] = [
  all("invisible", "أحمد\u200f", "أحمد", "RLM pasted from a chat"),
  all("invisible", "a\u200db\u200c", "ab", "ZWJ / ZWNJ"),
  all("invisible", "\ufeffعلي", "علي", "BOM"),

  all("nfkc", "ﻓﺎﻃﻤﺔ", "فاطمة", "presentation forms"),
  all("nfkc", "ﷲ", "الله", "ligature ﷲ"),
  all("nfkc", "ﻻ", "لا", "lam-alef ligature (PyArabic normalize_ligature does only this part)"),
  all("nfkc", "Ａｈｍｅｄ", "Ahmed", "full-width Latin"),

  all("digits", "٣٤", "34", "Arabic-Indic"),
  all("digits", "۳۴", "34", "Extended Arabic-Indic (Persian)"),
  all("digits", "شارع ١٢", "شارع 12"),
  all("digits", "१२", "12", "any Nd digit, as Lucene's DecimalDigitFilter"),
  never("digits", "٣٤", "35"),

  all("lowercase", "Ahmed", "AHMED"),
  all("whitespace", "أحمد  علي", "أحمد علي"),
  all("whitespace", "  x\t\n", "x"),
  all("whitespace", "أحمد\u00a0علي", "أحمد علي", "NBSP"),

  textUp("harakat", "مُحَمَّد", "محمد", "tashkeel"),
  textUp("harakat", "الرحمٰن", "الرحمن", "dagger alef U+0670 (CAMeL dediac)"),
  textUp("harakat", "كِتَابٌ", "كتاب", "tanwin"),
  textUp("tatweel", "محـــمد", "محمد"),
  textUp("alef", "أحمد", "احمد"),
  textUp("alef", "إسلام", "اسلام"),
  textUp("alef", "آدم", "ادم"),
  textUp("alef", "ٱلله", "الله", "alef wasla: CAMeL / Meilisearch fold it, Lucene and CLDR search do not"),
  textUp("alef-maksura", "مصطفى", "مصطفي"),
  textUp("farsi-yeh", "علی", "علي"),
  textUp("farsi-kaf", "کتاب", "كتاب", "Farsi kaf U+06A9"),
  textUp("heh-ye-forms", "ہند", "هند", "heh goal U+06C1"),
  textUp("heh-ye-forms", "خانۀ", "خانه", "heh with yeh above U+06C0"),
  textUp("heh-ye-forms", "ہ\u0654", "ه", "composed heh goal with hamza U+06C2"),
  textUp("heh-ye-forms", "ے", "ي", "yeh barree U+06D2"),
  textUp("heh-ye-forms", "ے\u0654", "ي", "composed yeh barree with hamza U+06D3"),
  textUp("latin-accents", "Hédi", "Hedi", "Tunisian French names"),
  textUp("latin-accents", "Café Crème", "cafe creme"),
  textUp("teh-marbuta", "فاطمة", "فاطمه"),
  textUp("teh-marbuta", "مدرسة", "مدرسه"),
  namesUp("hamza-waw-nabra", "مؤمن", "مومن", "CLDR search: ؤ equals و"),
  namesUp("hamza-waw-nabra", "سائل", "سايل", "CLDR search: ئ equals ي"),
  namesUp("hamza-waw-nabra", "عائشة", "عايشة"),

  // Documented false positives: folding trades these for fewer silent misses.
  textUp("trade-off", "سنة", "سنه", "year / his age"),
  textUp("trade-off", "أمة", "أمه", "nation / his mother"),
  textUp("trade-off", "قصة", "قصه", "story / he cut it"),
  textUp("trade-off", "على", "علي", "'on' / the name Ali"),
  textUp("trade-off", "أنا", "آنا", "'I' / the name Ana (arabic-nlp docstring)"),

  // Left exact on purpose.
  never("kept", "جزء", "جزا", "standalone ء is never folded"),
  never("kept", "جزء", "جز"),
  never("kept", "ڨابس", "قابس", "ڨ is the Tunisian/Maghrebi gāf (/g/), distinct from ق"),
  never("kept", "ڤيديو", "فيديو"),
  never("kept", "پاسبور", "باسبور"),
  never("kept", "چاي", "جاي"),
  never("kept", "گاز", "كاز"),
  never("kept", "مسئول", "مسؤول", "hamza on nabra (ئ) and hamza on waw (ؤ) stay different"),

  never("control", "أحمد", "محمد"),
  never("control", "كريم", "كرم"),
  never("control", "Zied", "Ziad"),
  never("control", "علي", "علا"),
];
