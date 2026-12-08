# arabic-matchkey

Arabic speakers type the same word in many ways — with or without hamza (`أحمد` and `احمد`), harakat (`مُحَمَّد` and `محمد`), teh marbuta (`فاطمة` and `فاطمه`), alef maksura (`مصطفى` and `مصطفي`), Eastern Arabic digits (`٣٤` and `34`), or Persian keyboard look-alikes. Plain string equality and SQL indexes treat all of those as different values.

`arabic-matchkey` turns any string into a deterministic **comparison key** (`matchKey("أَحْمَد") === matchKey("احمد")`) so search, `equals` / `contains` / `startsWith` checks, and indexed SQL columns match what users actually type. Zero dependencies, ESM with TypeScript types, ~12 KB unminified, and works in browsers, Node, Bun, and Cloudflare Workers.

Three explicit presets (`strict`, `text`, `names`) keep contested folds transparent instead of hidden, using the rules Lucene, CAMeL Tools, PyArabic, Meilisearch, Algolia, and CLDR already agree on. It is a key function, not a search engine: no stemming, no fuzzy matching, and no transliteration (apart from one separate, experimental Arabizi helper).

## Install

```sh
npm install arabic-matchkey
```

## Usage

```ts
import { matchKey, equals, contains, startsWith, prefixRange, escapeLike } from "arabic-matchkey";

// 1. Turn text into a comparison key (default preset: "text")
matchKey("  أَحْمَد  ٣٤ Hédi ");                 // "احمد 34 hedi"

// 2. Compare in memory (both sides are keyed with the same preset)
equals("فاطمة", "فاطمه");                        // true
equals("عائشة", "عايشة", "names");               // true (names preset matches ؤ with و and ئ with ي)
contains("شارع الحبيب بورقيبة", "بورقيبه");      // true
startsWith("أحمد بن علي", "احمد");               // true

// 3. Whole-value emails and URLs are guarded (Arabic and accent folds are skipped)
equals("Hédi@Example.com", "hedi@example.com");  // false

// 4. Query an indexed SQL key column (SQLite / D1 / Postgres C / MySQL utf8mb4_bin)
const [lo, hi] = prefixRange("أحم", "names");    // ["احم", "احن"] → WHERE name_key >= lo AND name_key < hi
const pattern = `%${escapeLike(matchKey("100%"))}%`; // WHERE name_key LIKE pattern ESCAPE '\'
```

Always apply the key to **both** sides of a comparison. A key is lossy by design: store it next to the original value, never instead of it.

## Presets and rules

- **`strict`**: Unicode hygiene only. Nothing Arabic-specific is folded.
- **`text`** (default): `strict` plus the Lucene-consensus Arabic folds, Persian look-alikes, Latin accents and ة to ه. For search boxes, filters and workflow conditions on free text.
- **`names`**: `text` plus matching hamza on waw/nabra to the hamza-less spelling (ؤ with و, ئ with ي). For people and place names.

A custom preset is just a rule list: `matchKey(text, ["invisible", "nfkc", "alef"])`.

<!-- rules:start -->
| Rule | Does | Sources | strict | text | names |
|---|---|---|:-:|:-:|:-:|
| `invisible` | remove invisible format characters (RLM, LRM, ZWJ, ZWNJ, bidi controls, BOM) | judgment | ✓ | ✓ | ✓ |
| `nfkc` | Unicode NFKC: presentation forms, lam-alef ligatures and ﷲ become plain letters | [CAMeL](https://github.com/CAMeL-Lab/camel_tools/blob/master/camel_tools/utils/normalize.py), [CLDR search](https://github.com/unicode-org/cldr/blob/main/common/collation/root.xml) | ✓ | ✓ | ✓ |
| `digits` | every Unicode decimal digit (٣ ۳ ３) becomes ASCII | [Lucene ArabicAnalyzer](https://github.com/apache/lucene/blob/main/lucene/analysis/common/src/java/org/apache/lucene/analysis/ar/ArabicAnalyzer.java), [Postgres recipe](https://moutawakkil.me/blog/postgresql-arabic-search/) | ✓ | ✓ | ✓ |
| `lowercase` | lowercase | [Lucene ArabicAnalyzer](https://github.com/apache/lucene/blob/main/lucene/analysis/common/src/java/org/apache/lucene/analysis/ar/ArabicAnalyzer.java) | ✓ | ✓ | ✓ |
| `whitespace` | collapse runs of whitespace to one space, trim | judgment | ✓ | ✓ | ✓ |
| `harakat` | remove harakat, shadda, sukun, tanwin, combining hamza/madda (U+064B–065F) and dagger alef (U+0670) | [Lucene](https://github.com/apache/lucene/blob/main/lucene/analysis/common/src/java/org/apache/lucene/analysis/ar/ArabicNormalizer.java), [CAMeL dediac](https://github.com/CAMeL-Lab/camel_tools/blob/master/camel_tools/utils/dediac.py), [PyArabic](https://github.com/linuxscout/pyarabic/blob/master/pyarabic/araby.py), [Meilisearch](https://docs.rs/charabia/latest/src/charabia/normalizer/arabic.rs.html), [Postgres recipe](https://moutawakkil.me/blog/postgresql-arabic-search/), [CLDR search](https://github.com/unicode-org/cldr/blob/main/common/collation/root.xml) | – | ✓ | ✓ |
| `tatweel` | remove tatweel ـ (U+0640) | [Lucene](https://github.com/apache/lucene/blob/main/lucene/analysis/common/src/java/org/apache/lucene/analysis/ar/ArabicNormalizer.java), [PyArabic](https://github.com/linuxscout/pyarabic/blob/master/pyarabic/araby.py), [Meilisearch](https://docs.rs/charabia/latest/src/charabia/normalizer/arabic.rs.html), [Postgres recipe](https://moutawakkil.me/blog/postgresql-arabic-search/), [CLDR search](https://github.com/unicode-org/cldr/blob/main/common/collation/root.xml) | – | ✓ | ✓ |
| `alef` | alef variants (أ إ آ ٱ) to ا | [Lucene](https://github.com/apache/lucene/blob/main/lucene/analysis/common/src/java/org/apache/lucene/analysis/ar/ArabicNormalizer.java), [CAMeL](https://github.com/CAMeL-Lab/camel_tools/blob/master/camel_tools/utils/normalize.py), [PyArabic](https://github.com/linuxscout/pyarabic/blob/master/pyarabic/araby.py), [Meilisearch](https://docs.rs/charabia/latest/src/charabia/normalizer/arabic.rs.html), [Postgres recipe](https://moutawakkil.me/blog/postgresql-arabic-search/), [CLDR search](https://github.com/unicode-org/cldr/blob/main/common/collation/root.xml) | – | ✓ | ✓ |
| `alef-maksura` | alef maksura ى to ي | [Lucene](https://github.com/apache/lucene/blob/main/lucene/analysis/common/src/java/org/apache/lucene/analysis/ar/ArabicNormalizer.java), [CAMeL](https://github.com/CAMeL-Lab/camel_tools/blob/master/camel_tools/utils/normalize.py), [Meilisearch](https://docs.rs/charabia/latest/src/charabia/normalizer/arabic.rs.html), [Tashaphyne](https://pythonhosted.org/Tashaphyne/tashaphyne.normalize-pysrc.html), [CLDR search](https://github.com/unicode-org/cldr/blob/main/common/collation/root.xml) | – | ✓ | ✓ |
| `farsi-yeh` | Farsi yeh ی to ي | [Lucene PersianNormalizer](https://github.com/apache/lucene/blob/main/lucene/analysis/common/src/java/org/apache/lucene/analysis/fa/PersianNormalizer.java), [Algolia](https://www.algolia.com/doc/guides/managing-results/optimize-search-results/handling-natural-languages-nlp/in-depth/normalization), [CirrusSearch](https://www.mediawiki.org/wiki/User:TJones_(WMF)/Notes/Normalization_for_Arabic_Script_Across_Languages), [Postgres recipe](https://moutawakkil.me/blog/postgresql-arabic-search/) | – | ✓ | ✓ |
| `farsi-kaf` | Farsi kaf ک to ك | [Lucene PersianNormalizer](https://github.com/apache/lucene/blob/main/lucene/analysis/common/src/java/org/apache/lucene/analysis/fa/PersianNormalizer.java), [Algolia](https://www.algolia.com/doc/guides/managing-results/optimize-search-results/handling-natural-languages-nlp/in-depth/normalization), [CirrusSearch](https://www.mediawiki.org/wiki/User:TJones_(WMF)/Notes/Normalization_for_Arabic_Script_Across_Languages), [Postgres recipe](https://moutawakkil.me/blog/postgresql-arabic-search/) | – | ✓ | ✓ |
| `heh-ye-forms` | heh/yeh forms (ۀ ہ ۂ) to ه and (ے ۓ) to ي | [Lucene PersianNormalizer](https://github.com/apache/lucene/blob/main/lucene/analysis/common/src/java/org/apache/lucene/analysis/fa/PersianNormalizer.java) | – | ✓ | ✓ |
| `latin-accents` | strip accents from Latin letters (Hédi → Hedi); hamza on waw/nabra is not touched | [Algolia](https://www.algolia.com/doc/guides/managing-results/optimize-search-results/handling-natural-languages-nlp/in-depth/normalization), [CirrusSearch](https://www.mediawiki.org/wiki/User:TJones_(WMF)/Notes/Normalization_for_Arabic_Script_Across_Languages) | – | ✓ | ✓ |
| `teh-marbuta` | teh marbuta ة to ه | [Lucene](https://github.com/apache/lucene/blob/main/lucene/analysis/common/src/java/org/apache/lucene/analysis/ar/ArabicNormalizer.java), [CAMeL](https://github.com/CAMeL-Lab/camel_tools/blob/master/camel_tools/utils/normalize.py), [PyArabic](https://github.com/linuxscout/pyarabic/blob/master/pyarabic/araby.py), [Meilisearch](https://docs.rs/charabia/latest/src/charabia/normalizer/arabic.rs.html), [Tashaphyne](https://pythonhosted.org/Tashaphyne/tashaphyne.normalize-pysrc.html), [Postgres recipe](https://moutawakkil.me/blog/postgresql-arabic-search/), [CLDR search](https://github.com/unicode-org/cldr/blob/main/common/collation/root.xml) | – | ✓ | ✓ |
| `hamza-waw-nabra` | hamza on waw/nabra: ؤ matches و, ئ matches ي (standalone ء stays) | [PyArabic](https://github.com/linuxscout/pyarabic/blob/master/pyarabic/araby.py), [Postgres recipe](https://moutawakkil.me/blog/postgresql-arabic-search/), [CLDR search](https://github.com/unicode-org/cldr/blob/main/common/collation/root.xml) | – | – | ✓ |
<!-- rules:end -->

The sources agree on the direction of each fold, not always on its extent: Lucene deletes U+064B–0652 only, ٱ is folded by CAMeL, Meilisearch and the Postgres recipe but not by Lucene or CLDR search, and the Postgres recipe folds only Arabic-Indic digits where Lucene folds every decimal digit. Source links are to the code or documentation read for this package (December 2026).

Left exact in every preset: standalone ء, and ڤ ڨ پ چ گ (distinct letters; ڨ is the Tunisian/Maghrebi gāf, /g/). No reference project folds them in a general key.

## Judgment calls and what they cost

- **Teh marbuta** (ة to ه) is in `text`, not only in `names`. Lucene, CAMeL, PyArabic, Meilisearch, Tashaphyne, CLDR's search collation and a Postgres recipe all fold it (Algolia does not document it), and a miss is silent: the user sees an empty result and concludes the data is not there. A third-party test of 20 Arabic stores found the ة vs ه pair was the weakest of four, with 10 stores returning different products ([Voctos, Oct 2026](https://voctos.net/ar/arabic-site-search-normalization/)). The cost is real word pairs that become equal: سنة (year) and سنه (his age), أمة (nation) and أمه (his mother), قصة (story) and قصه (he cut it). The corpus in `test/corpus.ts` asserts them. If a field cannot tolerate that, drop the rule: `PRESETS.text.filter((r) => r !== "teh-marbuta")`.
- **Hamza on waw and on nabra only in `names`.** Names are often typed without the hamza (عائشة written عايشة), so in `names` ؤ matches و and ئ matches ي. CLDR's search collation, PyArabic's "tasheel" mode and a Postgres recipe fold them; Lucene, CAMeL, Meilisearch and Algolia do not. Names are where the variation is common and a false match is cheap.
- **Alef maksura and alef wasla** (ى to ي and ٱ to ا) in every Arabic preset. على (on) and علي (Ali) become equal. Lucene and CAMeL accept that cost. ٱ (alef wasla) is rare in names; Lucene and CLDR search leave it, CAMeL and Meilisearch fold it.
- **Latin accents are stripped in `text`.** Tunisian users write Hédi and Hedi interchangeably. Letters with no decomposition (ø, ł, ß) are not transliterated; this is not a full ASCII fold.
- **The guard.** A value that is entirely an email address or URL skips Arabic and accent folds, keeping only the `strict` rules enabled by the preset (the full `strict` key for built-in presets, which still lowercases as most email systems do; custom rule lists never gain `strict` rules they omitted). It looks at the whole value only: an address inside a sentence is folded like the rest. Turn it off with `{ guard: false }`. Phone numbers need no guard, because no preset folds digits differently from `strict`; canonicalise them to E.164 before keying. Ids, SKUs and coupon codes are not detectable: do not key them.
- **Keys are trimmed and whitespace-collapsed**, so a needle cannot express a leading or trailing space. An empty needle matches everything, like `String.prototype.includes`.
- **Only decimal digits are folded**, not the Arabic decimal and thousands separators (٫ ٬): amounts should be parsed, not keyed.

`matchKey` is idempotent (`matchKey(matchKey(x)) === matchKey(x)`); the tests fuzz this over 100,000 random strings and every BMP code point, which found and fixed two real violations during development (lowercasing re-ordering combining marks, and a guard decision that depended on invisible characters).

## What it deliberately is not

No stemming or `ال` stripping, no fuzzy or typo tolerance, no synonym lists, no word segmentation, no highlighting offsets, no keyboard-layout repair. For those, use a search engine (Lucene's `arabic` analyzer, Meilisearch, Algolia) or a fuzzy library, and feed it the same keys if you want consistent behaviour.

## SQLite and Cloudflare D1

SQLite has no NFKC and `LOWER` is ASCII-only, so fold in your app and store the key in an indexed column:

```sql
ALTER TABLE contacts ADD COLUMN name_key TEXT;
CREATE INDEX contacts_name_key ON contacts (name_key);
```

```ts
const key = (s: string) => matchKey(s, "names");

// write: keep the original name, add its key
await db.prepare("INSERT INTO contacts (name, name_key) VALUES (?, ?)").bind(name, key(name)).run();

// equals (indexed)
db.prepare("SELECT * FROM contacts WHERE name_key = ?").bind(key(q));

// starts with (indexed range scan; LIKE 'x%' would scan the table)
const [lo, hi] = prefixRange(q, "names");
db.prepare("SELECT * FROM contacts WHERE name_key >= ? AND name_key < ?").bind(lo, hi);

// contains (a scan; prefer instr() over LIKE, D1 caps LIKE patterns at 50 bytes)
db.prepare("SELECT * FROM contacts WHERE instr(name_key, ?) > 0").bind(key(q));
```

`prefixRange` assumes UTF-8 byte order (SQLite's default BINARY collation, PostgreSQL `COLLATE "C"`, MySQL `utf8mb4_bin`). If you need `LIKE`, `escapeLike` escapes `%`, `_` and `\` for use with `ESCAPE '\'`. Re-run your backfill if you change presets or rules.

## Arabizi (experimental, separate import)

```ts
import { arabiziKey } from "arabic-matchkey/arabizi";

arabiziKey("محمد") === arabiziKey("Mo7amed"); // true
arabiziKey("خالد") === arabiziKey("5aled");   // true
```

**This is not an established convention.** No reference library or platform in the research behind this package folds Arabizi; this is one design. It maps a name in Arabic or Latin script to a consonant skeleton (vowels, ع and ء dropped; ق, ك and hard c/q share one letter; soft c/ç maps to s; kh, gh, sh/ch digraphs), and folds 2 3 5 7 9 (plus 3'/7') only inside tokens that mix Latin letters and digits. It is lossy and recall-first: حسن (Hassan) and حسين (Hussein) share a key. Use it to add name-search suggestions below exact matches. Never use it for rules, equality, ids or codes. The digits 6 and 8 vary by region and are not folded.

## Development

```sh
bun install
bun test          # corpus, idempotence fuzz, SQLite and Arabizi tests
bun run docs      # regenerate the rules table above from src/rules.ts
npm run build     # tsc to dist/
```

MIT licensed (see LICENSE).
