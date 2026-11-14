import { describe, expect, it } from "vitest";
import { normalizeBloat } from "@/lib/ai/bloat";
import { analyzeBloat, bloatLevel, type BloatDay } from "@/lib/bloat";
import { bloatHash } from "@/services/bloat";
import type { MealWithItems } from "@/services/meals";

const meal = (items: object[], extra: Partial<MealWithItems> = {}) =>
  ({ id: 1, mealType: "lunch", sharePeople: 1, updatedAt: 1, items, totals: { kcal: 600, proteinG: 30, carbsG: 70, fatG: 20 }, ...extra }) as unknown as MealWithItems;
const apple = { name: "苹果", quantity: "1 个", weightG: 200, eatenFraction: 1, personal: false };

describe("胀气分数换算成三档", () => {
  it("0~3 不易胀，4~6 可能胀，7~10 容易胀", () => {
    expect([0, 3, 4, 6, 7, 10].map(bloatLevel)).toEqual(["low", "low", "medium", "medium", "high", "high"]);
  });
});

describe("胀气估算结果的校验", () => {
  const full = { score: 6, triggers: [{ food: "苹果", kind: "果糖" }], note: "一整个苹果果糖和糖醇都不少。", tip: "苹果换成一个橙子。" };
  it("分数夹在 0~10 的整数", () => {
    expect(normalizeBloat({ ...full, score: 14 }).score).toBe(10);
    expect(normalizeBloat({ ...full, score: -2 }).score).toBe(0);
    expect(normalizeBloat({ ...full, score: 5.6 }).score).toBe(6);
  });
  it("去掉建议开头重复的“下次”", () => {
    expect(normalizeBloat({ ...full, tip: "下次红薯减到半个。" }).tip).toBe("红薯减到半个。");
  });
  it("最多三样易胀气食物", () => {
    const t = { food: "洋葱", kind: "果聚糖" };
    expect(normalizeBloat({ ...full, triggers: [t, t, t, t] }).triggers).toHaveLength(3);
  });
  it("没有说明、类别不对时拒绝", () => {
    expect(() => normalizeBloat({ ...full, note: " " })).toThrow();
    expect(() => normalizeBloat({ ...full, triggers: [{ food: "苹果", kind: "FODMAP" }] })).toThrow();
  });
});

describe("什么时候要重新估", () => {
  it("吃的东西或份量变了才重估", () => {
    const base = bloatHash(meal([apple]));
    expect(bloatHash(meal([apple], { updatedAt: 99 } as never))).toBe(base);
    expect(bloatHash(meal([{ ...apple, eatenFraction: 0.5 }]))).not.toBe(base);
    expect(bloatHash(meal([{ ...apple, name: "梨" }]))).not.toBe(base);
    expect(bloatHash(meal([apple], { sharePeople: 2 }))).not.toBe(base);
  });
});

describe("找个人的易胀气食物", () => {
  const day = (n: number, level: number, foods: string[]): BloatDay => ({ date: `2026-11-${String(n).padStart(2, "0")}`, level, foods });

  it("不满 7 天不下结论", () => {
    const f = analyzeBloat([day(1, 1, ["苹果"]), day(2, 0, [])]);
    expect(f.ready).toBe(false);
    expect(f.foods).toEqual([]);
    expect(f.suggestion).toBeNull();
  });

  it("吃了就胀、不吃就不胀的算嫌疑大，并建议先停它", () => {
    const f = analyzeBloat([
      day(1, 1, ["苹果", "米饭"]), day(2, 2, ["苹果"]), day(3, 1, ["苹果", "米饭"]), day(4, 0, ["米饭"]),
      day(5, 0, ["米饭"]), day(6, 0, []), day(7, 0, ["苹果", "米饭"]), day(8, 0, ["米饭"]),
    ]);
    const apple = f.foods[0];
    expect(apple).toMatchObject({ food: "苹果", verdict: "suspect", eaten: 4, eatenBloated: 3, notEaten: 4, notEatenBloated: 0 });
    expect(f.foods.find((x) => x.food === "米饭")!.verdict).toBe("fine");
    expect(f.suggestion).toContain("不吃苹果");
  });

  it("几乎天天吃的没法比较，建议停几天试试", () => {
    const days = [1, 2, 3, 4, 5, 6, 7].map((n) => day(n, n % 2, ["豆浆"]));
    const f = analyzeBloat(days);
    expect(f.foods[0]).toMatchObject({ food: "豆浆", verdict: "daily" });
    expect(f.suggestion).toContain("豆浆几乎天天吃");
  });

  it("只吃过一两次的不下结论", () => {
    const f = analyzeBloat([day(1, 1, ["西瓜"]), day(2, 0, []), day(3, 0, []), day(4, 0, []), day(5, 0, []), day(6, 0, []), day(7, 0, [])]);
    expect(f.foods[0].verdict).toBe("unclear");
  });

  it("AI 判断问题不大的食物：天天吃也不建议停，但真对照出问题照样算嫌疑大", () => {
    const low = new Set(["鸡蛋", "米饭"]);
    const days = [
      day(1, 1, ["鸡蛋", "米饭"]), day(2, 1, ["鸡蛋", "米饭"]), day(3, 1, ["鸡蛋", "米饭"]), day(4, 0, ["鸡蛋"]),
      day(5, 0, ["鸡蛋"]), day(6, 0, ["鸡蛋"]), day(7, 1, ["鸡蛋"]),
    ];
    const f = analyzeBloat(days, low);
    expect(f.foods.find((x) => x.food === "鸡蛋")!.verdict).toBe("fine");
    expect(f.foods.find((x) => x.food === "米饭")!.verdict).toBe("suspect");
    expect(f.suggestion).toContain("不吃米饭");
  });

  it("一天都没胀时不乱找元凶", () => {
    const f = analyzeBloat([1, 2, 3, 4, 5, 6, 7].map((n) => day(n, 0, n < 5 ? ["苹果"] : [])));
    expect(f.foods.every((x) => x.verdict !== "suspect")).toBe(true);
    expect(f.suggestion).toContain("保持");
  });
});
