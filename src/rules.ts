/** Where a rule comes from. Every rule names at least one; `judgment` marks rules no reference project documents. */
export type Source =
  | "Lucene"
  | "Lucene ArabicAnalyzer"
  | "Lucene PersianNormalizer"
  | "CAMeL"
  | "CAMeL dediac"
  | "PyArabic"
  | "Tashaphyne"
  | "Meilisearch"
  | "Algolia"
  | "CLDR search"
  | "CirrusSearch"
  | "Postgres recipe"
  | "judgment";

export const SOURCE_URLS: Record<Source, string> = {
  Lucene: "https://github.com/apache/lucene/blob/main/lucene/analysis/common/src/java/org/apache/lucene/analysis/ar/ArabicNormalizer.java",
  "Lucene ArabicAnalyzer": "https://github.com/apache/lucene/blob/main/lucene/analysis/common/src/java/org/apache/lucene/analysis/ar/ArabicAnalyzer.java",
  "Lucene PersianNormalizer": "https://github.com/apache/lucene/blob/main/lucene/analysis/common/src/java/org/apache/lucene/analysis/fa/PersianNormalizer.java",
  CAMeL: "https://github.com/CAMeL-Lab/camel_tools/blob/master/camel_tools/utils/normalize.py",
  "CAMeL dediac": "https://github.com/CAMeL-Lab/camel_tools/blob/master/camel_tools/utils/dediac.py",
  PyArabic: "https://github.com/linuxscout/pyarabic/blob/master/pyarabic/araby.py",
  Tashaphyne: "https://pythonhosted.org/Tashaphyne/tashaphyne.normalize-pysrc.html",
  Meilisearch: "https://docs.rs/charabia/latest/src/charabia/normalizer/arabic.rs.html",
  Algolia: "https://www.algolia.com/doc/guides/managing-results/optimize-search-results/handling-natural-languages-nlp/in-depth/normalization",
  "CLDR search": "https://github.com/unicode-org/cldr/blob/main/common/collation/root.xml",
  CirrusSearch: "https://www.mediawiki.org/wiki/User:TJones_(WMF)/Notes/Normalization_for_Arabic_Script_Across_Languages",
  "Postgres recipe": "https://moutawakkil.me/blog/postgresql-arabic-search/",
  judgment: "",
};

export type RuleId =
  | "invisible"
  | "nfkc"
  | "digits"
  | "lowercase"
  | "whitespace"
  | "harakat"
  | "tatweel"
  | "alef"
  | "alef-maksura"
  | "farsi-yeh"
  | "farsi-kaf"
  | "heh-ye-forms"
  | "latin-accents"
  | "teh-marbuta"
  | "hamza-waw-nabra";

export interface Rule {
  id: RuleId;
  /** What it does, one line, for the README table. */
  does: string;
  sources: readonly Source[];
  /** Character folds. An empty replacement deletes the character. Applied after NFKC. */
  chars?: Readonly<Record<string, string>>;
}

const range = (from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, i) => String.fromCodePoint(from + i));
const deleteAll = (chars: string[]) => Object.fromEntries(chars.map((c) => [c, ""]));

export const RULES: readonly Rule[] = [
  { id: "invisible", does: "remove invisible format characters (RLM, LRM, ZWJ, ZWNJ, bidi controls, BOM)", sources: ["judgment"] },
  { id: "nfkc", does: "Unicode NFKC: presentation forms, lam-alef ligatures and ﷲ become plain letters", sources: ["CAMeL", "CLDR search"] },
  { id: "digits", does: "every Unicode decimal digit (٣ ۳ ３) becomes ASCII", sources: ["Lucene ArabicAnalyzer", "Postgres recipe"] },
  { id: "lowercase", does: "lowercase", sources: ["Lucene ArabicAnalyzer"] },
  { id: "whitespace", does: "collapse runs of whitespace to one space, trim", sources: ["judgment"] },
  {
    id: "harakat",
    does: "remove harakat, shadda, sukun, tanwin, combining hamza/madda (U+064B–065F) and dagger alef (U+0670)",
    sources: ["Lucene", "CAMeL dediac", "PyArabic", "Meilisearch", "Postgres recipe", "CLDR search"],
    chars: deleteAll([...range(0x064b, 0x065f), "\u0670"]),
  },
  {
    id: "tatweel",
    does: "remove tatweel ـ (U+0640)",
    sources: ["Lucene", "PyArabic", "Meilisearch", "Postgres recipe", "CLDR search"],
    chars: { "\u0640": "" },
  },
  {
    id: "alef",
    does: "alef variants (أ إ آ ٱ) to ا",
    sources: ["Lucene", "CAMeL", "PyArabic", "Meilisearch", "Postgres recipe", "CLDR search"],
    chars: { "\u0623": "\u0627", "\u0625": "\u0627", "\u0622": "\u0627", "\u0671": "\u0627" },
  },
  {
    id: "alef-maksura",
    does: "alef maksura ى to ي",
    sources: ["Lucene", "CAMeL", "Meilisearch", "Tashaphyne", "CLDR search"],
    chars: { "\u0649": "\u064a" },
  },
  {
    id: "farsi-yeh",
    does: "Farsi yeh ی to ي",
    sources: ["Lucene PersianNormalizer", "Algolia", "CirrusSearch", "Postgres recipe"],
    chars: { "\u06cc": "\u064a" },
  },
  {
    id: "farsi-kaf",
    does: "Farsi kaf ک to ك",
    sources: ["Lucene PersianNormalizer", "Algolia", "CirrusSearch", "Postgres recipe"],
    chars: { "\u06a9": "\u0643" },
  },
  {
    id: "heh-ye-forms",
    does: "heh/yeh forms (ۀ ہ ۂ) to ه and (ے ۓ) to ي",
    sources: ["Lucene PersianNormalizer"],
    chars: { "\u06c0": "\u0647", "\u06c1": "\u0647", "\u06c2": "\u0647", "\u06d2": "\u064a", "\u06d3": "\u064a" },
  },
  {
    id: "latin-accents",
    does: "strip accents from Latin letters (Hédi → Hedi); hamza on waw/nabra is not touched",
    sources: ["Algolia", "CirrusSearch"],
  },
  {
    id: "teh-marbuta",
    does: "teh marbuta ة to ه",
    sources: ["Lucene", "CAMeL", "PyArabic", "Meilisearch", "Tashaphyne", "Postgres recipe", "CLDR search"],
    chars: { "\u0629": "\u0647" },
  },
  {
    id: "hamza-waw-nabra",
    does: "hamza on waw/nabra: ؤ matches و, ئ matches ي (standalone ء stays)",
    sources: ["PyArabic", "Postgres recipe", "CLDR search"],
    chars: { "\u0624": "\u0648", "\u0626": "\u064a" },
  },
];

export type PresetName = "strict" | "text" | "names";

const STRICT: RuleId[] = ["invisible", "nfkc", "digits", "lowercase", "whitespace"];
const TEXT: RuleId[] = [
  ...STRICT, "harakat", "tatweel", "alef", "alef-maksura", "farsi-yeh", "farsi-kaf", "heh-ye-forms", "latin-accents", "teh-marbuta",
];

export const PRESETS: Readonly<Record<PresetName, readonly RuleId[]>> = {
  strict: STRICT,
  text: TEXT,
  names: [...TEXT, "hamza-waw-nabra"],
};
