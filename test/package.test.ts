import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { rulesTable } from "../scripts/rules-table.ts";
import { arabiziKey } from "../src/arabizi.ts";
import { contains, equals, escapeLike, matchKey, prefixRange, RULES, startsWith } from "../src/index.ts";

const src = readdirSync("src").map((f) => [f, readFileSync(`src/${f}`, "utf8")] as const);

describe("package", () => {
  test("README rules table is generated from RULES", () => {
    const readme = readFileSync("README.md", "utf8");
    const block = readme.split("<!-- rules:start -->")[1]?.split("<!-- rules:end -->")[0];
    expect(block?.trim()).toBe(rulesTable().trim());
  });

  test("README and RULES avoid bidi-reversing arrows/slashes between Arabic characters", () => {
    const bidiTrap = /\p{Script=Arabic}\s*[→/]\s*\p{Script=Arabic}/u;
    const readme = readFileSync("README.md", "utf8");
    expect(readme).not.toMatch(bidiTrap);
    for (const rule of RULES) expect(rule.does).not.toMatch(bidiTrap);
  });

  test("README usage examples match their documented outputs", () => {
    expect(matchKey("  أَحْمَد  ٣٤ Hédi ")).toBe("احمد 34 hedi");
    expect(equals("فاطمة", "فاطمه")).toBe(true);
    expect(equals("عائشة", "عايشة", "names")).toBe(true);
    expect(contains("شارع الحبيب بورقيبة", "بورقيبه")).toBe(true);
    expect(startsWith("أحمد بن علي", "احمد")).toBe(true);
    expect(equals("Hédi@Example.com", "hedi@example.com")).toBe(false);
    expect(prefixRange("أحم", "names")).toEqual(["احم", "احن"]);
    expect(`%${escapeLike(matchKey("100%"))}%`).toBe("%100\\%%");
    expect(arabiziKey("محمد")).toBe(arabiziKey("Mo7amed"));
    expect(arabiziKey("خالد")).toBe(arabiziKey("5aled"));
  });

  test("src stays portable: no Node or Bun APIs, no runtime dependencies", () => {
    for (const [file, code] of src) {
      expect([file, /node:|bun:|require\(|\bprocess\.|\bBuffer\b|\bfs\./.test(code)]).toEqual([file, false]);
    }
    expect(JSON.parse(readFileSync("package.json", "utf8")).dependencies).toBeUndefined();
  });
});
