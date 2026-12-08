import { Database } from "bun:sqlite";
import { describe, expect, test } from "bun:test";
import { escapeLike, matchKey, prefixRange, startsWith } from "../src/index.ts";

const NAMES = [
  "أحمد بن علي", "احمد", "أحمدي", "فاطمة الزهراء", "فاطمه", "100% عصير", "100 عصير", "a_b", "axb", "a\\b", "Hédi", "hedi", "𝒜hmed",
  "مُحَمَّد", "محمد", "", "الأمين",
];

function db(preset: "text" | "names" = "text") {
  const d = new Database(":memory:");
  d.run("CREATE TABLE person (id INTEGER PRIMARY KEY, name TEXT, name_key TEXT)");
  d.run("CREATE INDEX person_name_key ON person (name_key)");
  const insert = d.prepare("INSERT INTO person (name, name_key) VALUES (?, ?)");
  for (const n of NAMES) insert.run(n, matchKey(n, preset));
  return d;
}
const names = (rows: unknown) => (rows as { name: string }[]).map((r) => r.name).sort();

describe("prefixRange against SQLite", () => {
  const d = db();
  const q = d.prepare("SELECT name FROM person WHERE name_key >= ? AND name_key < ?");

  test("equals JS startsWith on keys, for every prefix of every key", () => {
    const keys = NAMES.map((n) => matchKey(n));
    for (const key of keys) {
      for (let i = 0; i <= key.length; i++) {
        const prefix = key.slice(0, i);
        if ([...prefix].length !== i && /[\ud800-\udbff]$/.test(prefix)) continue; // do not cut a surrogate pair
        const [lo, hi] = prefixRange(prefix);
        const expected = NAMES.filter((n) => startsWith(n, prefix)).sort();
        expect(names(q.all(lo, hi))).toEqual(expected);
      }
    }
  });

  test("folds the typed prefix and returns a clean upper bound", () => {
    const [lo, hi] = prefixRange("أحم");
    expect([lo, hi]).toEqual(["احم", "احن"]);
    expect(names(q.all(lo, hi))).toEqual(["احمد", "أحمد بن علي", "أحمدي"].sort());
    expect(prefixRange("")).toEqual(["", "\u{10FFFF}"]);
  });

  test("handles boundary scalar values including U+D7FF, U+FFFF, and U+10FFFF", () => {
    const d2 = new Database(":memory:");
    d2.run("CREATE TABLE t (k TEXT)");
    const rows = ["a\ud7ff", "a\ud7ffx", "a\ue000", "a\uffff", "a\uffffx", "a\u{10000}", "a\u{10FFFF}", "a\u{10FFFF}x", "b"];
    const ins = d2.prepare("INSERT INTO t (k) VALUES (?)");
    for (const r of rows) ins.run(r);
    const sel = d2.prepare("SELECT k FROM t WHERE k >= ? AND k < ?");
    for (const prefix of ["a\ud7ff", "a\uffff", "a\u{10FFFF}"]) {
      const [lo, hi] = prefixRange(prefix, []);
      const got = (sel.all(lo, hi) as { k: string }[]).map((r) => r.k).sort();
      const expected = rows.filter((r) => r.startsWith(prefix)).sort();
      expect(got).toEqual(expected);
    }
  });

  test("uses the index", () => {
    const [lo, hi] = prefixRange("احمد");
    const plan = d.query("EXPLAIN QUERY PLAN SELECT name FROM person WHERE name_key >= ? AND name_key < ?").all(lo, hi);
    expect(JSON.stringify(plan)).toContain("USING INDEX person_name_key");
  });
});

describe("escapeLike against SQLite", () => {
  const d = db();
  const like = d.prepare("SELECT name FROM person WHERE name_key LIKE ? ESCAPE '\\'");

  test("% _ and \\ in user input match literally", () => {
    expect(names(like.all(`%${escapeLike(matchKey("100%"))}%`))).toEqual(["100% عصير"]);
    expect(names(like.all(`%${escapeLike(matchKey("a_b"))}%`))).toEqual(["a_b"]);
    expect(names(like.all(`%${escapeLike(matchKey("a\\b"))}%`))).toEqual(["a\\b"]);
  });

  test("unescaped, the same input is a wildcard (why the helper exists)", () => {
    expect(names(like.all("%a_b%"))).toEqual(["a\\b", "a_b", "axb"].sort());
    expect(names(like.all(`%${escapeLike(matchKey("a_b"))}%`))).toEqual(["a_b"]);
    expect(names(like.all("%100%%"))).toEqual(["100 عصير", "100% عصير"].sort());
    expect(names(like.all(`%${escapeLike(matchKey("100%"))}%`))).toEqual(["100% عصير"]);
  });

  test("contains on the stored key folds like the JS helper", () => {
    expect(names(like.all(`%${escapeLike(matchKey("فاطمه"))}%`))).toEqual(["فاطمة الزهراء", "فاطمه"].sort());
  });
});

describe("names preset key column", () => {
  test("hamza on waw and nabra folds in the stored key", () => {
    const d = db("names");
    d.run("INSERT INTO person (name, name_key) VALUES ('مؤمن', ?)", [matchKey("مؤمن", "names")]);
    const [lo, hi] = prefixRange("مومن", "names");
    expect(names(d.query("SELECT name FROM person WHERE name_key >= ? AND name_key < ?").all(lo, hi))).toEqual(["مؤمن"]);
  });
});
