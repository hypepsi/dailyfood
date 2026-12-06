import { describe, expect, it } from "vitest";
import { parseCount, portionCorrections, portionKey, renderUsualPortions, usualPortions, type PortionRecord } from "@/lib/portions";

const rec = (name: string, quantity: string, weightG: number, day: number, aiWeightG: number | null = null): PortionRecord => ({
  name,
  quantity,
  weightG,
  date: `2026-11-${String(day).padStart(2, "0")}`,
  aiWeightG,
});

describe("常吃份量", () => {
  it("认得出按个数记的份量", () => {
    expect(parseCount("2 个")).toEqual({ n: 2, unit: "个" });
    expect(parseCount("约2个")).toEqual({ n: 2, unit: "个" });
    expect(parseCount("半根")).toEqual({ n: 0.5, unit: "根" });
    expect(parseCount("1 碗")).toBeNull();
    expect(parseCount("2 块")).toBeNull();
    expect(parseCount("约半盘")).toBeNull();
  });

  it("去掉括号里的备注再合并", () => {
    expect(portionKey("杂粮饭团（疑似）")).toBe("杂粮饭团");
    expect(portionKey("米饭 ")).toBe("米饭");
  });

  it("少于 3 次的不算常吃，取最近几次的中位数", () => {
    const list = usualPortions([
      rec("米饭", "1 碗", 400, 1),
      ...[2, 3, 4, 5, 6, 7, 8, 9].map((d) => rec("米饭", "1 碗", d % 2 ? 180 : 220, d)),
      rec("牛排", "1 块", 200, 1),
      rec("牛排", "1 块", 150, 2),
    ]);
    expect(list).toHaveLength(1);
    // 最早那次 400 g 不在最近 8 次里
    expect(list[0]).toMatchObject({ name: "米饭", weightG: 200, low: 180, high: 220, count: 8, perUnit: null });
  });

  it("按个数记的算每个多重", () => {
    const [egg] = usualPortions([rec("水煮蛋", "2 个", 100, 1), rec("水煮蛋", "1 个", 50, 2), rec("水煮蛋", "2个", 100, 3), rec("水煮蛋", "1 个", 100, 4)]);
    expect(egg).toMatchObject({ perUnit: { unit: "个", weightG: 50 }, low: 50, high: 100 });
  });

  it("没有重量的记录不算，常吃的排在前面", () => {
    const list = usualPortions([
      ...[1, 2, 3].map((d) => rec("香蕉", "1 根", 120, d)),
      ...[1, 2, 3, 4].map((d) => rec("苹果", "1 个", 180, d)),
      ...[1, 2, 3].map((d) => rec("可乐", "1 罐", 0, d)),
    ]);
    expect(list.map((p) => p.name)).toEqual(["苹果", "香蕉"]);
  });

  it("用户改过的克数比没动过的更算数", () => {
    const [p] = usualPortions([rec("蒸红薯", "1 份", 300, 1), rec("蒸红薯", "1 份", 280, 2), rec("蒸红薯", "1 份", 250, 3), rec("蒸红薯", "1 份", 130, 4, 220)]);
    // 没动过的 3 次 + 改过的 1 次按 3 次算 → 中位数在 130 和 250 之间
    expect(p.weightG).toBe(190);
  });

  it("挑出最近改过的例子，统计往哪边改", () => {
    const c = portionCorrections([
      rec("米饭", "1 碗", 220, 5, 400),
      rec("米饭", "1 碗", 200, 3, 250),
      rec("包子", "2 个", 180, 4, 300),
      rec("水煮蛋", "2 个", 100, 2, 50),
      rec("香蕉", "1 根", 120, 2, 120),
      rec("可乐", "1 罐", 330, 2, null),
    ]);
    expect(c.examples).toEqual([
      { name: "米饭", aiWeightG: 400, weightG: 220 },
      { name: "包子", aiWeightG: 300, weightG: 180 },
      { name: "水煮蛋", aiWeightG: 50, weightG: 100 },
    ]);
    expect(c).toMatchObject({ down: 3, up: 1 });
  });

  it("写给模型的说明", () => {
    expect(renderUsualPortions([])).toBe("");
    const text = renderUsualPortions([
      { name: "米饭", weightG: 200, perUnit: null, low: 180, high: 220, count: 8 },
      { name: "水煮蛋", weightG: 100, perUnit: { unit: "个", weightG: 50 }, low: 50, high: 50, count: 8 },
    ]);
    expect(text).toContain("【这位用户常吃的份量】");
    expect(text).toContain("- 米饭：一般 200 g（最近 8 次在 180~220 g）");
    expect(text).toContain("- 水煮蛋：每个约 50 g，按个数算（最近 8 次每个都是 50 g）");
    const both = renderUsualPortions([], { examples: [{ name: "米饭", aiWeightG: 400, weightG: 220 }], down: 9, up: 1 });
    expect(both).toContain("【你以前估错的份量】");
    expect(both).toContain("- 米饭：400 g → 220 g");
    expect(both).toContain("往小里估");
    expect(both).not.toContain("【这位用户常吃的份量】");
  });
});
