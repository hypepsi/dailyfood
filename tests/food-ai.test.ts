import { describe, expect, it } from "vitest";
import { normalizeFoodAnswer, normalizeFoodCheck, type FoodVerdicts } from "@/lib/ai/food";
import { foodCheckIsStale, mergeFrequentFoods, type RawFood } from "@/lib/frequent-foods";

describe("吃之前问一下的结果校验", () => {
  const full = { food: "珍珠奶茶", portion: "1 杯，约 500 毫升", kcal: 420.4, score: 12, triggers: [{ food: "牛奶", kind: "乳糖" }], note: "牛奶多，容易胀。", tip: "下次换成无糖茶。" };
  it("分数夹到 0~10，热量取整，去掉建议开头的“下次”", () => {
    expect(normalizeFoodAnswer(full)).toMatchObject({ score: 10, kcal: 420, tip: "换成无糖茶。" });
  });
  it("问的不是吃的时返回 null", () => {
    expect(normalizeFoodAnswer({ ...full, food: " " })).toBeNull();
  });
  it("没有说明时拒绝", () => {
    expect(() => normalizeFoodAnswer({ ...full, note: "" })).toThrow();
  });
});

describe("常吃食物体检", () => {
  const raw: RawFood[] = [
    { name: "水煮蛋", dates: ["2026-11-01", "2026-11-02"], quantity: "1 个" },
    { name: "水煮鸡蛋", dates: ["2026-11-02", "2026-11-03"], quantity: "2 个" },
    { name: "无糖豆浆", dates: ["2026-11-01", "2026-11-02", "2026-11-03"], quantity: "1 碗" },
    { name: "新叫法", dates: ["2026-11-01", "2026-11-02"], quantity: "" },
  ];
  const verdicts: FoodVerdicts = {
    水煮蛋: { food: "鸡蛋", level: "low", kind: "其他", swap: "" },
    水煮鸡蛋: { food: "鸡蛋", level: "low", kind: "其他", swap: "" },
    无糖豆浆: { food: "豆浆", level: "high", kind: "低聚半乳糖", swap: "换成无乳糖奶" },
  };

  it("同一种食物的不同叫法合成一行，天数取并集；容易胀的排前面", () => {
    expect(mergeFrequentFoods(raw, verdicts)).toEqual([
      { food: "豆浆", days: 3, dates: ["2026-11-01", "2026-11-02", "2026-11-03"], level: "high", kind: "低聚半乳糖", swap: "换成无乳糖奶" },
      { food: "鸡蛋", days: 3, dates: ["2026-11-01", "2026-11-02", "2026-11-03"], level: "low", kind: "其他", swap: "" },
    ]);
  });

  it("只留清单里有的叫法；问题不大的不带替换建议", () => {
    const out = normalizeFoodCheck(
      { items: [{ name: "水煮蛋", food: "鸡蛋", level: "low", kind: "其他", swap: "换成别的" }, { name: "编出来的", food: "西瓜", level: "high", kind: "果糖", swap: "" }] },
      ["水煮蛋"],
    );
    expect(out).toEqual({ 水煮蛋: { food: "鸡蛋", level: "low", kind: "其他", swap: "" } });
  });

  it("没判断过、超过一周、或常吃的换了很多时才重新问 AI", () => {
    const now = 1_800_000_000_000;
    expect(foodCheckIsStale(raw, null, now)).toBe(true);
    expect(foodCheckIsStale([], null, now)).toBe(false);
    expect(foodCheckIsStale(raw, { verdicts, createdAt: now - 86400_000 }, now)).toBe(false);
    expect(foodCheckIsStale(raw, { verdicts, createdAt: now - 8 * 86400_000 }, now)).toBe(true);
    const many = [1, 2, 3, 4, 5].map((n) => ({ name: `新${n}`, dates: ["2026-11-01", "2026-11-02"], quantity: "" }));
    expect(foodCheckIsStale([...raw, ...many], { verdicts, createdAt: now }, now)).toBe(true);
  });
});
