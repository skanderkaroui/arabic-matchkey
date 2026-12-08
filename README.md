# arabic-matchkey

Tiny, zero-dependency comparison keys for Arabic text. `matchKey("أَحْمَد")` and `matchKey("احمد")` are the same string, so search, `contains`, `starts with` and `equals` rules, and an indexed SQL key column all treat what Arabic speakers type as the same value. It works in browsers, Node, Bun and Cloudflare Workers (ESM, types included, about 8 KB unminified).

The folds are the ones Lucene, CAMeL Tools, PyArabic, Meilisearch, Algolia and CLDR's search collation already agree on; each rule below names its sources. Three presets keep the contested choices explicit instead of buried. It is a key function, not a search engine: no stemming, no fuzzy matching, no transliteration (apart from one experimental, separate Arabizi helper).

## Install

```sh
npm install arabic-matchkey
```

## Usage

```ts
import { matchKey, equals, contains, startsWith, prefixRange, escapeLike } from "arabic-matchkey";

matchKey("  أَحْمَد  ٣٤ Hédi ");            // "احمد 34 hedi"          (preset "text", the default)
equals("فاطمة", "فاطمه");                   // true
equals("مؤمن", "مومن");                     // false: Moamen with ؤ vs و; ؤ → و is only folded in "names"
equals("مؤمن", "مومن", "names");           // true: both spellings of Moamen match
contains("شارع الحبيب بورقيبة", "بورقيبه"); // true
startsWith("أحمد بن علي", "احمد");          // true
equals("Hédi@Example.com", "hedi@example.com"); // false: whole-value emails and URLs are not folded

const [lo, hi] = prefixRange("أحم", "names"); // SQL: name_key >= lo AND name_key < hi (uses an index)
const pattern = `%${escapeLike(matchKey("100%"))}%`; // SQL: name_key LIKE pattern ESCAPE '\'
```

Apply the key to **both** sides of every comparison. A key is lossy: store it next to the original value, never instead of it.

## Presets and rules

- **`strict`**: Unicode hygiene only. Nothing Arabic-specific is folded.
- **`text`** (default): `strict` plus the Lucene-consensus Arabic folds, Persian look-alikes, Latin accents and ة → ه. For search boxes, filters and workflow conditions on free text.
- **`names`**: `text` plus hamza on waw and on nabra (ؤ → و and ئ → ي). For people and place names.

A custom preset is just a rule list: `matchKey(text, ["invisible", "nfkc", "alef"])`.

<!-- rules:start -->
| Rule | Does | Sources | strict | text | names |
|---|---|---|:-:|:-:|:-:|
| `invisible` | remove invisible format characters (RLM, LRM, ZWJ, ZWNJ, bidi controls, BOM) | judgment | ✓ | ✓ | ✓ |
| `nfkc` | Unicode NFKC: presentation forms, lam-alef ligatures and ﷲ become plain letters | [CAMeL](https://github.com/CAMeL-Lab/camel_tools/blob/master/camel_tools/utils/normalize.py), [CLDR search](https://github.com/unicode-org/cldr/blob/main/common/collation/root.xml) | ✓ | ✓ | ✓ |
| `digits` | every Unicode decimal digit (٣ ۳ ３) becomes ASCII | [Lucene](https://github.com/apache/lucene/blob/main/lucene/analysis/common/src/java/org/apache/lucene/analysis/ar/ArabicNormalizer.java), [Postgres recipe](https://moutawakkil.me/blog/postgresql-arabic-search/) | ✓ | ✓ | ✓ |
| `lowercase` | lowercase | [Lucene](https://github.com/apache/lucene/blob/main/lucene/analysis/common/src/java/org/apache/lucene/analysis/ar/ArabicNormalizer.java) | ✓ | ✓ | ✓ |
| `whitespace` | collapse runs of whitespace to one space, trim | judgment | ✓ | ✓ | ✓ |
| `harakat` | remove harakat, shadda, sukun, tanwin, combining hamza/madda (U+064B–065F) and dagger alef (U+0670) | [Lucene](https://github.com/apache/lucene/blob/main/lucene/analysis/common/src/java/org/apache/lucene/analysis/ar/ArabicNormalizer.java), [CAMeL](https://github.com/CAMeL-Lab/camel_tools/blob/master/camel_tools/utils/normalize.py), [PyArabic](https://github.com/linuxscout/pyarabic/blob/master/pyarabic/araby.py), [Meilisearch](https://docs.rs/charabia/latest/src/charabia/normalizer/arabic.rs.html), [Postgres recipe](https://moutawakkil.me/blog/postgresql-arabic-search/), [CLDR search](https://github.com/unicode-org/cldr/blob/main/common/collation/root.xml) | – | ✓ | ✓ |
| `tatweel` | remove tatweel ـ (U+0640) | [Lucene](https://github.com/apache/lucene/blob/main/lucene/analysis/common/src/java/org/apache/lucene/analysis/ar/ArabicNormalizer.java), [PyArabic](https://github.com/linuxscout/pyarabic/blob/master/pyarabic/araby.py), [Meilisearch](https://docs.rs/charabia/latest/src/charabia/normalizer/arabic.rs.html), [Postgres recipe](https://moutawakkil.me/blog/postgresql-arabic-search/), [CLDR search](https://github.com/unicode-org/cldr/blob/main/common/collation/root.xml) | – | ✓ | ✓ |
| `alef` | alef variants أ إ آ ٱ → ا | [Lucene](https://github.com/apache/lucene/blob/main/lucene/analysis/common/src/java/org/apache/lucene/analysis/ar/ArabicNormalizer.java), [CAMeL](https://github.com/CAMeL-Lab/camel_tools/blob/master/camel_tools/utils/normalize.py), [PyArabic](https://github.com/linuxscout/pyarabic/blob/master/pyarabic/araby.py), [Meilisearch](https://docs.rs/charabia/latest/src/charabia/normalizer/arabic.rs.html), [Postgres recipe](https://moutawakkil.me/blog/postgresql-arabic-search/), [CLDR search](https://github.com/unicode-org/cldr/blob/main/common/collation/root.xml) | – | ✓ | ✓ |
| `alef-maksura` | alef maksura ى → ي | [Lucene](https://github.com/apache/lucene/blob/main/lucene/analysis/common/src/java/org/apache/lucene/analysis/ar/ArabicNormalizer.java), [CAMeL](https://github.com/CAMeL-Lab/camel_tools/blob/master/camel_tools/utils/normalize.py), [Meilisearch](https://docs.rs/charabia/latest/src/charabia/normalizer/arabic.rs.html), [Tashaphyne](https://pythonhosted.org/Tashaphyne/tashaphyne.normalize-pysrc.html), [CLDR search](https://github.com/unicode-org/cldr/blob/main/common/collation/root.xml) | – | ✓ | ✓ |
| `farsi-yeh` | Farsi yeh ی → ي | [Algolia](https://www.algolia.com/doc/guides/managing-results/optimize-search-results/handling-natural-languages-nlp/in-depth/normalization), [CirrusSearch](https://www.mediawiki.org/wiki/User:TJones_(WMF)/Notes/Normalization_for_Arabic_Script_Across_Languages), [Postgres recipe](https://moutawakkil.me/blog/postgresql-arabic-search/) | – | ✓ | ✓ |
| `farsi-kaf` | Farsi kaf ک → ك | [Algolia](https://www.algolia.com/doc/guides/managing-results/optimize-search-results/handling-natural-languages-nlp/in-depth/normalization), [CirrusSearch](https://www.mediawiki.org/wiki/User:TJones_(WMF)/Notes/Normalization_for_Arabic_Script_Across_Languages), [Postgres recipe](https://moutawakkil.me/blog/postgresql-arabic-search/) | – | ✓ | ✓ |
| `heh-ye-forms` | heh/yeh forms ۀ ہ → ه and ے → ي | [Lucene](https://github.com/apache/lucene/blob/main/lucene/analysis/common/src/java/org/apache/lucene/analysis/ar/ArabicNormalizer.java) | – | ✓ | ✓ |
| `latin-accents` | strip accents from Latin letters (Hédi → hedi); hamza on waw/nabra is not touched | [Algolia](https://www.algolia.com/doc/guides/managing-results/optimize-search-results/handling-natural-languages-nlp/in-depth/normalization), [CirrusSearch](https://www.mediawiki.org/wiki/User:TJones_(WMF)/Notes/Normalization_for_Arabic_Script_Across_Languages) | – | ✓ | ✓ |
| `teh-marbuta` | teh marbuta ة → ه | [Lucene](https://github.com/apache/lucene/blob/main/lucene/analysis/common/src/java/org/apache/lucene/analysis/ar/ArabicNormalizer.java), [CAMeL](https://github.com/CAMeL-Lab/camel_tools/blob/master/camel_tools/utils/normalize.py), [PyArabic](https://github.com/linuxscout/pyarabic/blob/master/pyarabic/araby.py), [Meilisearch](https://docs.rs/charabia/latest/src/charabia/normalizer/arabic.rs.html), [Tashaphyne](https://pythonhosted.org/Tashaphyne/tashaphyne.normalize-pysrc.html), [Postgres recipe](https://moutawakkil.me/blog/postgresql-arabic-search/), [CLDR search](https://github.com/unicode-org/cldr/blob/main/common/collation/root.xml) | – | ✓ | ✓ |
| `hamza-waw-nabra` | hamza on waw/nabra ؤ → و and ئ → ي (standalone ء stays) | [PyArabic](https://github.com/linuxscout/pyarabic/blob/master/pyarabic/araby.py), [Postgres recipe](https://moutawakkil.me/blog/postgresql-arabic-search/), [CLDR search](https://github.com/unicode-org/cldr/blob/main/common/collation/root.xml) | – | – | ✓ |
<!-- rules:end -->

The sources agree on the direction of each fold, not always on its extent: Lucene deletes U+064B–0652 only, ٱ is folded by CAMeL, Meilisearch and the Postgres recipe but not by Lucene or CLDR search, and the Postgres recipe folds only Arabic-Indic digits where Lucene folds every decimal digit. Source links are to the code or documentation read for this package (December 2026).

Left exact in every preset: standalone ء, and ڤ ڨ پ چ گ (distinct letters, ڨ is the Tunisian qāf). No reference project folds them in a general key.

## Judgment calls and what they cost

- **Teh marbuta** (ة → ه) is in `text`, not only in `names`. Lucene, CAMeL, PyArabic, Meilisearch, Tashaphyne, CLDR's search collation and a Postgres recipe all fold it (Algolia does not document it), and a miss is silent: the user sees an empty result and concludes the data is not there. A third-party test of 20 Arabic stores found the ة/ه pair was the weakest of four, with 10 stores returning different products ([Voctos, Oct 2026](https://voctos.net/ar/arabic-site-search-normalization/)). The cost is real word pairs that become equal: سنة / سنه (year / his age), أمة / أمه (nation / his mother), قصة / قصه (story / he cut it). The corpus in `test/corpus.ts` asserts them. If a field cannot tolerate that, drop the rule: `PRESETS.text.filter((r) => r !== "teh-marbuta")`.
- **Hamza on waw and on nabra** (ؤ → و and ئ → ي) only in `names`. CLDR's search collation, PyArabic's "tasheel" mode and a Postgres recipe fold them (عائشة / عايشة); Lucene, CAMeL, Meilisearch and Algolia do not. Names are where the variation is common and a false match is cheap.
- **Alef maksura and alef wasla** (ى → ي and ٱ → ا) in every Arabic preset. على (on) and علي (Ali) become equal. Lucene and CAMeL accept that cost. ٱ (alef wasla) is rare in names; Lucene and CLDR search leave it, CAMeL and Meilisearch fold it.
- **Latin accents are stripped in `text`.** Tunisian users write Hédi and Hedi interchangeably. Letters with no decomposition (ø, ł, ß) are not transliterated; this is not a full ASCII fold.
- **The guard.** A value that is entirely an email address or URL gets the `strict` key whatever the preset, so accents and Arabic folds never touch it (`strict` still lowercases, as most email systems do). It looks at the whole value only: an address inside a sentence is folded like the rest. Turn it off with `{ guard: false }`. Phone numbers need no guard, because no preset folds digits differently from `strict`; canonicalise them to E.164 before keying. Ids, SKUs and coupon codes are not detectable: do not key them.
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

`prefixRange` assumes the default BINARY collation. If you need `LIKE`, `escapeLike` escapes `%`, `_` and `\` for use with `ESCAPE '\'`. Re-run your backfill if you change presets or rules.

## Arabizi (experimental, separate import)

```ts
import { arabiziKey } from "arabic-matchkey/arabizi";

arabiziKey("محمد") === arabiziKey("Mo7amed"); // true
arabiziKey("خالد") === arabiziKey("5aled");   // true
```

**This is not an established convention.** No reference library or platform in the research behind this package folds Arabizi; this is one design. It maps a name in Arabic or Latin script to a consonant skeleton (vowels, ع and ء dropped; ق ك c q share one letter; kh, gh, sh/ch digraphs), and folds 2 3 5 7 9 only inside tokens that mix Latin letters and digits. It is lossy and recall-first: حسن (Hassan) and حسين (Hussein) share a key. Use it to add name-search suggestions below exact matches. Never use it for rules, equality, ids or codes. The digits 6 and 8 vary by region and are not folded.

## Development

```sh
bun install
bun test          # corpus, idempotence fuzz, SQLite and Arabizi tests
bun run docs      # regenerate the rules table above from src/rules.ts
npm run build     # tsc to dist/
```

MIT licensed (see LICENSE).
