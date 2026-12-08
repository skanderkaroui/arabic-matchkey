import { describe, expect, test } from "bun:test";
import { arabiziKey } from "../src/arabizi.ts";

const same = (...group: string[]) => {
  const key = arabiziKey(group[0]!);
  expect(key).not.toBe("");
  for (const name of group) expect([name, arabiziKey(name)]).toEqual([name, key]);
};

describe("arabiziKey (experimental)", () => {
  test("one person, many spellings", () => {
    same("محمد", "Mohamed", "Mo7amed", "Mohammed", "Muhammad");
    same("فاطمة", "فاطمه", "Fatima", "Fatma", "Fatimah");
    same("خالد", "Khaled", "5aled");
    same("علي", "Ali", "3ali");
    same("يوسف", "Youssef", "Yousef");
    same("عبد الله", "Abdellah", "Abdallah");
    same("كريم", "Karim");
  });

  test("known collision: recall first (حسن / حسين share a key)", () => {
    expect(arabiziKey("حسن")).toBe(arabiziKey("حسين"));
  });

  test("different names stay apart", () => {
    expect(arabiziKey("محمد")).not.toBe(arabiziKey("أحمد"));
    expect(arabiziKey("Karim")).not.toBe(arabiziKey("Salim"));
  });

  test("digits fold only inside tokens that mix Latin letters and digits", () => {
    expect(arabiziKey("7")).toBe("7");
    expect(arabiziKey("2024")).toBe("2024");
    expect(arabiziKey("store 7")).toBe("str7");
    expect(arabiziKey("7amza")).toBe(arabiziKey("حمزة"));
  });

  test("idempotent on its own output is not promised; empty stays empty", () => {
    expect(arabiziKey("")).toBe("");
    expect(arabiziKey("   ")).toBe("");
  });
});
