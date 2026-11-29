import { beforeEach, describe, expect, it } from "vitest";
import { openDb, schema, setDbForTests, type Db } from "@/db";
import type { User } from "@/db/schema";
import {
  INGREDIENTS,
  PLAN_SLOTS,
  RECIPES,
  autoFill,
  dayTarget,
  formatAmount,
  getRecipe,
  mealItemsFor,
  planNutrition,
  recipeNutrition,
  shoppingList,
  type DayPlan,
} from "@/lib/recipes";
import { deleteMeal, getConfirmedMeals, getDailyTotals } from "@/services/meals";
import { getPlan, getPlans, logPlannedMeal, savePlan } from "@/services/recipes";

describe("食谱仓库的数据", () => {
  it("每个套餐的食材都在食材表里，做法和名字不重复", () => {
    expect(new Set(RECIPES.map((r) => r.id)).size).toBe(RECIPES.length);
    for (const r of RECIPES) {
      expect(r.steps.length, r.name).toBeGreaterThan(0);
      for (const c of r.components) for (const [key, g] of c.ingredients) {
        expect(INGREDIENTS[key], `${r.name} 的 ${key}`).toBeDefined();
        expect(g, `${r.name} 的 ${key}`).toBeGreaterThan(0);
      }
    }
  });

  it("每类的热量都在一顿该有的范围里", () => {
    const range = { breakfast: [350, 520], main: [380, 600], snack: [100, 260] } as const;
    for (const r of RECIPES) {
      const k = recipeNutrition(r).kcal;
      expect(k, r.name).toBeGreaterThanOrEqual(range[r.kind][0]);
      expect(k, r.name).toBeLessThanOrEqual(range[r.kind][1]);
    }
  });

  it("用量写成照着做的样子", () => {
    expect(formatAmount("egg", 100)).toBe("2 个");
    expect(formatAmount("soySauce", 12)).toBe("12 毫升（约 2 小勺）");
    expect(formatAmount("chickenBreast", 120)).toBe("120 g");
    expect(formatAmount("blackPepper", 0.5)).toBe("少许");
    expect(formatAmount("lemon", 5)).toBe("少许");
    expect(formatAmount("lemon", 5, true)).toBe("1 个"); // 买的时候要买整个
    expect(formatAmount("egg", 75, true)).toBe("2 个");
  });
});

describe("安排一天", () => {
  it("训练日多 100、休息日少 100", () => {
    expect([dayTarget(1650, true), dayTarget(1650, false)]).toEqual([1750, 1550]);
  });

  it("帮我配齐：已选的不动，总热量接近目标，午晚不重复", () => {
    let seed = 0;
    const random = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
    for (const target of [1550, 1750]) {
      for (let i = 0; i < 20; i++) {
        const plan = autoFill({ training: target === 1750, meals: { breakfast: { recipeId: "greek-yogurt-bowl", people: 2 } } }, target, random);
        expect(plan.meals.breakfast!.recipeId).toBe("greek-yogurt-bowl");
        expect(PLAN_SLOTS.every((s) => plan.meals[s])).toBe(true);
        expect(plan.meals.lunch!.recipeId).not.toBe(plan.meals.dinner!.recipeId);
        expect(plan.meals.lunch!.people).toBe(2); // 跟着已选的人数
        expect(Math.abs(planNutrition(plan).kcal - target)).toBeLessThanOrEqual(60);
        if (target === 1750) expect(getRecipe(plan.meals.snack!.recipeId)!.tags).toContain("训练日");
      }
    }
  });

  it("购物清单按人数加起来、按类别分组", () => {
    const one = shoppingList([{ recipeId: "teriyaki-chicken-rice", people: 1 }]);
    const two = shoppingList([
      { recipeId: "teriyaki-chicken-rice", people: 2 },
      { recipeId: "roast-chicken-tray", people: 1 },
    ]);
    const thigh = (s: typeof one) => s.flatMap((x) => x.items).find((i) => i.key === "chickenThigh")!.grams;
    expect(thigh(one)).toBe(130);
    expect(thigh(two)).toBe(130 * 2 + 150);
    expect(two.map((s) => s.group)).toEqual(["肉蛋水产", "蔬菜菌菇", "主食", "调料干货"]);
  });

  it("录入的明细：两个人吃按整桌记，除以人数正好是一人份", () => {
    const r = getRecipe("bibimbap")!;
    const items = mealItemsFor(r, 2);
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ name: "韩式拌饭", quantity: "2 人份", personal: false });
    expect(Math.abs(items[0].kcal / 2 - recipeNutrition(r).kcal)).toBeLessThanOrEqual(1);
  });
});

describe("保存安排和一键录入", () => {
  let db: Db;
  let user: User;
  const NOW = Date.parse("2026-11-29T04:00:00Z"); // 上海 12:00
  const TODAY = "2026-11-29";
  const day = (meals: DayPlan["meals"], training = false) => ({
    training,
    meals: Object.fromEntries(Object.entries(meals).map(([k, v]) => [k, v ? { recipeId: v.recipeId, people: v.people } : null])),
  });

  beforeEach(() => {
    db = openDb(":memory:");
    setDbForTests(db);
    user = db
      .insert(schema.users)
      .values({ username: "dd", passwordHash: "x", displayName: "dd", sex: "female", calorieTarget: 1650, proteinTargetG: 95, createdAt: 0, updatedAt: 0 })
      .returning()
      .get();
  });

  it("保存后读回来一样；套餐放错餐次、日期太远都不行", () => {
    const plan = savePlan(user, "2026-11-30", day({ breakfast: { recipeId: "bagel-egg-cheese", people: 1 }, dinner: { recipeId: "sukiyaki", people: 2 } }, true), NOW);
    expect(getPlan(user, "2026-11-30")).toEqual(plan);
    expect(plan).toMatchObject({ training: true, meals: { dinner: { recipeId: "sukiyaki", people: 2, mealId: null } } });
    expect(() => savePlan(user, TODAY, day({ breakfast: { recipeId: "sukiyaki", people: 1 } }), NOW)).toThrow("不能放在这一顿");
    expect(() => savePlan(user, "2026-12-07", day({}), NOW)).toThrow();
    expect(() => savePlan(user, "2026-11-26", day({}), NOW)).toThrow();
    const { days } = getPlans(user, NOW);
    expect(days.map((d) => d.date)).toEqual(["2026-11-27", "2026-11-28", "2026-11-29", "2026-11-30", "2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04", "2026-12-05"]);
  });

  it("一键录入：记成已确认的饭，两个人吃统计里是一人份；不能重复录、不能录明天的", () => {
    savePlan(user, TODAY, day({ lunch: { recipeId: "japanese-curry", people: 2 } }), NOW);
    const { mealId, plan } = logPlannedMeal(user, TODAY, "lunch", NOW);
    expect(plan.meals.lunch!.mealId).toBe(mealId);

    const [meal] = getConfirmedMeals(user, TODAY);
    expect(meal).toMatchObject({ id: mealId, mealType: "lunch", sharePeople: 2, title: "日式咖喱鸡肉饭", source: "manual" });
    const perPerson = recipeNutrition(getRecipe("japanese-curry")!).kcal;
    expect(Math.abs(getDailyTotals(user, TODAY, TODAY)[0].kcal - perPerson)).toBeLessThanOrEqual(2);

    expect(() => logPlannedMeal(user, TODAY, "lunch", NOW)).toThrow("已经录入过了");
    savePlan(user, "2026-11-30", day({ lunch: { recipeId: "japanese-curry", people: 1 } }), NOW);
    expect(() => logPlannedMeal(user, "2026-11-30", "lunch", NOW)).toThrow("还没到这一天");
    expect(() => logPlannedMeal(user, TODAY, "dinner", NOW)).toThrow("还没有安排");
  });

  it("录入后：改人数就当新的一顿；那顿饭被删了也变回没录入", async () => {
    savePlan(user, TODAY, day({ breakfast: { recipeId: "pork-congee", people: 1 } }), NOW);
    const { mealId } = logPlannedMeal(user, TODAY, "breakfast", NOW);
    // 只改了别的，已录入保留
    expect(savePlan(user, TODAY, day({ breakfast: { recipeId: "pork-congee", people: 1 } }, true), NOW).meals.breakfast!.mealId).toBe(mealId);
    // 改了人数，变成待录入
    expect(savePlan(user, TODAY, day({ breakfast: { recipeId: "pork-congee", people: 2 } }), NOW).meals.breakfast!.mealId).toBeNull();
    savePlan(user, TODAY, day({ breakfast: { recipeId: "pork-congee", people: 1 } }), NOW);
    const again = logPlannedMeal(user, TODAY, "breakfast", NOW).mealId;
    await deleteMeal(user, again);
    expect(getPlan(user, TODAY).meals.breakfast!.mealId).toBeNull();
  });
});
