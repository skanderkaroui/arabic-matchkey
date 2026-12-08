import { describe, expect, test } from "bun:test";
import { contains, equals, looksExact, matchKey, PRESETS, RULES, startsWith, type PresetName } from "../src/index.ts";
import { CASES } from "./corpus.ts";

const presets: PresetName[] = ["strict", "text", "names"];
const sources = (rule: string) => RULES.find((r) => r.id === rule)?.sources.join(", ") ?? rule;

describe("corpus", () => {
  for (const c of CASES) {
    for (const preset of presets) {
      test(`${preset.padEnd(6)} [${c.rule}: ${sources(c.rule)}] ${c.a} ~ ${c.b} → ${c[preset]}`, () => {
        expect(equals(c.a, c.b, preset)).toBe(c[preset]);
        expect(equals(c.b, c.a, preset)).toBe(c[preset]);
      });
    }
  }

  test("every rule is exercised by a corpus row that it alone explains", () => {
    for (const rule of RULES) {
      const rows = CASES.filter((c) => c.rule === rule.id && (c.strict || c.text || c.names));
      const solo = rows.some((c) => equals(c.a, c.b, [rule.id], { guard: false }));
      const necessary = rows.some((c) => {
        const preset = c.strict ? PRESETS.strict : c.text ? PRESETS.text : PRESETS.names;
        return !equals(c.a, c.b, preset.filter((r) => r !== rule.id), { guard: false });
      });
      expect([rule.id, solo, necessary]).toEqual([rule.id, true, true]);
    }
  });

  test("every rule names a source", () => {
    for (const rule of RULES) expect(rule.sources.length).toBeGreaterThan(0);
  });
});

describe("presets", () => {
  test("each preset extends the previous one", () => {
    expect(PRESETS.text).toEqual(expect.arrayContaining([...PRESETS.strict]));
    expect(PRESETS.names).toEqual(expect.arrayContaining([...PRESETS.text]));
    expect(PRESETS.names.length).toBeGreaterThan(PRESETS.text.length);
  });

  test("text is the default", () => {
    expect(matchKey("أحمد")).toBe(matchKey("أحمد", "text"));
  });

  test("a custom rule list is a preset", () => {
    const noTeh = PRESETS.text.filter((r) => r !== "teh-marbuta");
    expect(equals("سنة", "سنه", noTeh)).toBe(false);
    expect(equals("أحمد", "احمد", noTeh)).toBe(true);
  });

  test("unknown preset throws (including Object.prototype keys and guarded inputs)", () => {
    // @ts-expect-error
    expect(() => matchKey("x", "nope")).toThrow(RangeError);
    // @ts-expect-error
    expect(() => matchKey("x", "toString")).toThrow(new RangeError("unknown preset: toString"));
    // @ts-expect-error
    expect(() => matchKey("x", "constructor")).toThrow(new RangeError("unknown preset: constructor"));
    // @ts-expect-error
    expect(() => matchKey("a@b.co", "nope")).toThrow(RangeError);
  });

  test("unknown rule id in a custom rule list throws and names the id", () => {
    // @ts-expect-error
    expect(() => matchKey("أحمد", ["alef", "teh_marbuta"])).toThrow(new RangeError("unknown rule: teh_marbuta"));
    // @ts-expect-error
    expect(() => matchKey("a@b.co", ["bogus"])).toThrow(new RangeError("unknown rule: bogus"));
    // @ts-expect-error
    expect(() => equals("a", "b", ["bogus"])).toThrow(RangeError);
    expect(matchKey("أحمد", ["alef"])).toBe("احمد");
    expect(matchKey("أحمد", ["alef", "alef"])).toBe("احمد");
  });

  test("keys of concrete strings", () => {
    expect(matchKey("  أَحْمَد  ٣٤ Hédi ـ فاطمة مؤمن وائل کریم ", "strict")).toBe("أَحْمَد 34 hédi ـ فاطمة مؤمن وائل کریم");
    expect(matchKey("  أَحْمَد  ٣٤ Hédi ـ فاطمة مؤمن وائل کریم ", "text")).toBe("احمد 34 hedi فاطمه مؤمن وائل كريم");
    expect(matchKey("  أَحْمَد  ٣٤ Hédi ـ فاطمة مؤمن وائل کریم ", "names")).toBe("احمد 34 hedi فاطمه مومن وايل كريم");
  });
});

describe("helpers", () => {
  test("contains / startsWith fold both sides", () => {
    expect(contains("شارع الحبيب بورقيبة، تونس", "بورقيبه")).toBe(true);
    expect(contains("شارع الحبيب بورقيبة", "بورقيبه", "strict")).toBe(false);
    expect(startsWith("أحمد بن علي", "احمد")).toBe(true);
    expect(startsWith("أحمد بن علي", "علي")).toBe(false);
  });

  test("an empty needle matches, like String.includes", () => {
    expect(contains("x", "")).toBe(true);
    expect(startsWith("x", "")).toBe(true);
  });

  test("keys are trimmed: a trailing space in the needle is lost", () => {
    expect(contains("abc", "ab ")).toBe(true);
  });
});

describe("guard", () => {
  test("emails and URLs keep their accents and get no Arabic folds", () => {
    expect(equals("Hédi@Example.com", "hedi@example.com")).toBe(false);
    expect(equals("Hédi@Example.com", "hédi@example.com")).toBe(true);
    expect(matchKey("https://x.com/Ab?q=١")).toBe("https://x.com/ab?q=1");
  });

  test("guard: false applies the preset to everything", () => {
    expect(equals("Hédi@Example.com", "hedi@example.com", "text", { guard: false })).toBe(true);
  });

  test("guard on a custom rule list never adds omitted strict rules", () => {
    expect(matchKey("User@Example.com", ["alef"])).toBe("User@Example.com");
    expect(matchKey("  أ@b.co  ", ["whitespace", "alef"])).toBe("أ@b.co");
    expect(matchKey("https://x.com/١", PRESETS.text.filter((r) => r !== "digits"))).toBe("https://x.com/١");
    expect(matchKey("Hédi@Example.com", [])).toBe("Hédi@Example.com");
  });

  test("guard catches NFKC compatibility forms of @, :, and .", () => {
    expect(matchKey("Hédi\uff20Example\uff0ecom")).toBe("hédi@example.com");
    expect(matchKey("https\uff1a//x.com/فاطمة")).toBe("https://x.com/فاطمة");
    expect(matchKey("Hédi@x\u2024com")).toBe("hédi@x.com");
  });

  test("detects only whole values and ignores invisible format characters", () => {
    expect(looksExact("a@b.co")).toBe(true);
    expect(looksExact("\u200f a@b.co")).toBe(true);
    expect(looksExact("a\u200f@b.co")).toBe(true);
    expect(looksExact(" https://x.com ")).toBe(true);
    expect(looksExact("www.example.com/x")).toBe(true);
    expect(looksExact("write to a@b.co please")).toBe(false);
    expect(looksExact("فاطمة")).toBe(false);
  });

  test("phone-like strings need no guard: no preset folds digits and spaces differently", () => {
    const phone = "+٢١٦ ٢٠  123 456";
    expect(matchKey(phone, "text", { guard: false })).toBe(matchKey(phone, "strict", { guard: false }));
    expect(matchKey(phone)).toBe("+216 20 123 456");
  });
});

// Deterministic fuzz: strings built from characters the rules touch, plus the Cf / Nd / combining mix-ins.
function rng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const POOL = [
  ..."أإآٱاىيیکكؤئءةهۀہے وو ـ\u064b\u064e\u0651\u0652\u0653\u0654\u0655\u0670\u200d\u200f\ufeff \u00a0 ٣۳3１ Hé  eÉİıﬁﷲﻻﻓ@.:/-+",
  "e\u0301", "a\u0300\u0301", "x@y.zz", "https://a.b/C", "Σ", "ǅ", "Ω",
];

describe("idempotent", () => {
  test("matchKey(matchKey(x)) === matchKey(x), fuzzed, every preset, guard on and off", () => {
    const rand = rng(42);
    for (let n = 0; n < 60000; n++) {
      const len = 1 + Math.floor(rand() * 8);
      let s = "";
      for (let i = 0; i < len; i++) s += POOL[Math.floor(rand() * POOL.length)];
      for (const preset of presets) {
        for (const guard of [true, false]) {
          const once = matchKey(s, preset, { guard });
          const twice = matchKey(once, preset, { guard });
          if (once !== twice) throw new Error(`not idempotent: ${JSON.stringify(s)} (${preset}, guard ${guard}) → ${JSON.stringify(once)} → ${JSON.stringify(twice)}`);
        }
      }
    }
  });

  test("random strings over the whole BMP and astral digits", () => {
    const rand = rng(7);
    const pick = () => {
      const r = rand();
      if (r < 0.05) return String.fromCodePoint(0x1d7ce + Math.floor(rand() * 50));
      let cp = Math.floor(rand() * 0xffff);
      if (cp >= 0xd800 && cp <= 0xdfff) cp = 0x41;
      return String.fromCharCode(cp);
    };
    for (let n = 0; n < 40000; n++) {
      let s = "";
      for (let i = 1 + Math.floor(rand() * 4); i > 0; i--) s += pick();
      for (const preset of presets) {
        const once = matchKey(s, preset);
        if (once !== matchKey(once, preset)) throw new Error(`not idempotent: ${JSON.stringify(s)} (${preset})`);
      }
    }
  });

  test("every single BMP code point and every corpus string", () => {
    const inputs: string[] = [];
    for (let cp = 0; cp <= 0xffff; cp++) if (cp < 0xd800 || cp > 0xdfff) inputs.push(String.fromCharCode(cp));
    for (const c of CASES) inputs.push(c.a, c.b);
    for (const s of inputs) {
      for (const preset of presets) {
        const once = matchKey(s, preset);
        if (once !== matchKey(once, preset)) throw new Error(`not idempotent: U+${s.codePointAt(0)?.toString(16)} ${JSON.stringify(s)} (${preset})`);
      }
    }
  });

  test("idempotent on custom rule subsets, including guarded emails/URLs", () => {
    const subsets = [
      [],
      ["alef"],
      ["invisible", "alef"],
      ["whitespace", "alef", "teh-marbuta"],
      PRESETS.text.filter((r) => r !== "lowercase"),
      PRESETS.text.filter((r) => r !== "digits"),
      PRESETS.text.filter((r) => r !== "teh-marbuta"),
    ] as const;
    const samples = [
      "User@Example.com",
      "  أ\u200f@b.co  ",
      "https://x.com/Ab?q=١",
      "  أَحْمَد  ٣٤ Hédi ",
      "Hédi\uff20Example\uff0ecom",
      "فاطمة",
    ];
    for (const rules of subsets) {
      for (const s of samples) {
        for (const guard of [true, false]) {
          const once = matchKey(s, rules, { guard });
          expect(matchKey(once, rules, { guard })).toBe(once);
        }
      }
    }
  });
});
