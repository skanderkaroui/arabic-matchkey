import { PRESETS, RULES, SOURCE_URLS } from "../src/rules.ts";

export function rulesTable(): string {
  const mark = (rule: string, preset: keyof typeof PRESETS) => (PRESETS[preset].includes(rule as never) ? "✓" : "–");
  const rows = RULES.map((rule) => {
    const sources = rule.sources.map((s) => (SOURCE_URLS[s] ? `[${s}](${SOURCE_URLS[s]})` : s)).join(", ");
    return `| \`${rule.id}\` | ${rule.does} | ${sources} | ${mark(rule.id, "strict")} | ${mark(rule.id, "text")} | ${mark(rule.id, "names")} |`;
  });
  return [
    "| Rule | Does | Sources | strict | text | names |",
    "|---|---|---|:-:|:-:|:-:|",
    ...rows,
  ].join("\n");
}

if (import.meta.main && process.argv.includes("--write")) {
  const fs = await import("node:fs");
  const readme = fs.readFileSync("README.md", "utf8");
  const next = readme.replace(
    /<!-- rules:start -->[\s\S]*<!-- rules:end -->/,
    `<!-- rules:start -->\n${rulesTable()}\n<!-- rules:end -->`,
  );
  fs.writeFileSync("README.md", next);
} else if (import.meta.main) {
  console.log(rulesTable());
}
