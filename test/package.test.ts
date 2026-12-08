import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { rulesTable } from "../scripts/rules-table.ts";

const src = readdirSync("src").map((f) => [f, readFileSync(`src/${f}`, "utf8")] as const);

describe("package", () => {
  test("README rules table is generated from RULES", () => {
    const readme = readFileSync("README.md", "utf8");
    const block = readme.split("<!-- rules:start -->")[1]?.split("<!-- rules:end -->")[0];
    expect(block?.trim()).toBe(rulesTable().trim());
  });

  test("src stays portable: no Node or Bun APIs, no runtime dependencies", () => {
    for (const [file, code] of src) {
      expect([file, /node:|bun:|require\(|\bprocess\.|\bBuffer\b|\bfs\./.test(code)]).toEqual([file, false]);
    }
    expect(JSON.parse(readFileSync("package.json", "utf8")).dependencies).toBeUndefined();
  });
});
