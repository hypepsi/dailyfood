import type { MealType } from "@/db/schema";
import { MEAL_LABELS, sumNutrients, type Nutrients } from "@/lib/nutrition";
import { RECIPES, type Component, type Recipe, type RecipeKind } from "./data";
import { INGREDIENTS, SHOP_GROUPS, type IngredientKey, type ShopGroup } from "./ingredients";

export { RECIPES, RECIPE_KIND_LABELS, RECIPE_TAGS, type Recipe, type RecipeKind, type RecipeTag } from "./data";
export { INGREDIENTS, SHOP_GROUPS } from "./ingredients";

/** 一天里按这个顺序安排 */
export const PLAN_SLOTS: MealType[] = ["breakfast", "lunch", "snack", "dinner"];
export const SLOT_KIND: Record<MealType, RecipeKind> = { breakfast: "breakfast", lunch: "main", dinner: "main", snack: "snack" };
/** 过去某天一键录入时，按这个时间记 */
export const SLOT_TIME: Record<MealType, string> = { breakfast: "08:00", lunch: "12:00", snack: "15:30", dinner: "18:30" };
/** 一起做的人数上限 */
export const MAX_PEOPLE = 6;

/** 训练日多吃、休息日少吃，一周平均还是目标热量 */
export const TRAINING_DELTA = 100;
export const dayTarget = (calorieTarget: number, training: boolean) => calorieTarget + (training ? TRAINING_DELTA : -TRAINING_DELTA);

const BY_ID = new Map(RECIPES.map((r) => [r.id, r]));
export const getRecipe = (id: string): Recipe | null => BY_ID.get(id) ?? null;
export const recipesForSlot = (slot: MealType) => RECIPES.filter((r) => r.kind === SLOT_KIND[slot]);

function nutrientsOf(lines: Component["ingredients"]): Nutrients {
  return sumNutrients(
    lines.map(([key, g]) => {
      const i = INGREDIENTS[key];
      return { kcal: (i.kcal * g) / 100, proteinG: (i.protein * g) / 100, carbsG: (i.carbs * g) / 100, fatG: (i.fat * g) / 100 };
    }),
  );
}

/** 一样东西（一人份）的营养，由食材表算出来 */
export const componentNutrition = (c: Component) => nutrientsOf(c.ingredients);

/** 一个套餐一人份的营养 */
export const recipeNutrition = (r: Recipe) => nutrientsOf(r.components.flatMap((c) => c.ingredients));

/** 套餐里按 FODMAP 容易胀气的食材（去重），食谱详情里提醒一句 */
export function recipeBloatFoods(r: Recipe): string[] {
  const names = r.components.flatMap((c) => c.ingredients).flatMap(([key]) => {
    const i = INGREDIENTS[key] as { name: string; bloat?: string };
    return i.bloat ? [i.name] : [];
  });
  return [...new Set(names)];
}

const roundTo = (n: number, step: number) => Math.round(n / step) * step;

/**
 * 食材用量写成人能照着做的样子：2 个 / 150 g / 10 毫升（约 2 小勺）/ 少许。
 * buy=true 是购物清单：论个买的东西向上取整（要用半个柠檬也得买一个）。
 */
export function formatAmount(key: IngredientKey, grams: number, buy = false): string {
  const i = INGREDIENTS[key] as { piece?: { grams: number; unit: string }; spoon?: number; liquid?: boolean };
  if (i.piece) {
    const n = buy ? Math.ceil(grams / i.piece.grams - 0.05) : roundTo(grams / i.piece.grams, 0.5);
    if (n >= 0.5) return `${n} ${i.piece.unit}`;
    return grams < 15 ? "少许" : `${Math.round(grams)} g`;
  }
  if (grams < 1.5) return "少许";
  const amount = `${Math.round(grams)} ${i.liquid ? "毫升" : "g"}`;
  if (i.spoon) {
    const spoons = roundTo(grams / i.spoon, 0.5);
    if (spoons >= 0.5 && spoons <= 6) return `${amount}（约 ${spoons} 小勺）`;
  }
  return amount;
}

/** 某一天的安排：每顿选了哪个套餐、几个人吃、录入后对应哪顿饭 */
export type PlanPick = { recipeId: string; people: number; mealId?: number | null };
export type DayPlan = { training: boolean; meals: Partial<Record<MealType, PlanPick>> };

export const EMPTY_PLAN: DayPlan = { training: false, meals: {} };

/** 一天一人份的合计（自己吃的量，和人数无关） */
export function planNutrition(plan: DayPlan): Nutrients {
  return sumNutrients(
    PLAN_SLOTS.flatMap((s) => {
      const r = plan.meals[s] && getRecipe(plan.meals[s]!.recipeId);
      return r ? [recipeNutrition(r)] : [];
    }),
  );
}

/**
 * 帮我配一天：已经选好的不动，把空着的几顿配齐，让一天的总热量尽量接近目标。
 * 在误差 60 卡以内的组合里随机挑一个（每次点出来不一样）；没有就取最接近的。
 * 训练日的加餐优先挑标了“训练日”的；同一天午餐和晚餐不重复。
 */
export function autoFill(plan: DayPlan, target: number, random: () => number = Math.random): DayPlan {
  const empty = PLAN_SLOTS.filter((s) => !plan.meals[s]);
  if (empty.length === 0) return plan;
  const fixed = planNutrition(plan).kcal;
  const used = new Set(Object.values(plan.meals).map((p) => p!.recipeId));

  const options = empty.map((slot) => {
    let pool = recipesForSlot(slot).filter((r) => !used.has(r.id));
    if (slot === "snack" && plan.training) {
      const training = pool.filter((r) => r.tags.includes("训练日"));
      if (training.length) pool = training;
    }
    return pool.map((r) => ({ id: r.id, kcal: recipeNutrition(r).kcal }));
  });

  type Combo = { ids: string[]; kcal: number };
  let combos: Combo[] = [{ ids: [], kcal: fixed }];
  for (const opts of options) {
    combos = combos.flatMap((c) => opts.filter((o) => !c.ids.includes(o.id)).map((o) => ({ ids: [...c.ids, o.id], kcal: c.kcal + o.kcal })));
  }
  if (combos.length === 0) return plan;

  const close = combos.filter((c) => Math.abs(c.kcal - target) <= 60);
  const pick = close.length ? close[Math.floor(random() * close.length)] : combos.reduce((a, b) => (Math.abs(b.kcal - target) < Math.abs(a.kcal - target) ? b : a));

  const people = Object.values(plan.meals)[0]?.people ?? 1;
  const meals = { ...plan.meals };
  empty.forEach((slot, i) => (meals[slot] = { recipeId: pick.ids[i], people }));
  return { ...plan, meals };
}

export type ShopItem = { key: IngredientKey; name: string; grams: number; text: string };
export type ShopSection = { group: ShopGroup; items: ShopItem[] };

/** 购物清单：把几顿要用的食材按人数加起来，按类别分组 */
export function shoppingList(picks: { recipeId: string; people: number }[]): ShopSection[] {
  const total = new Map<IngredientKey, number>();
  for (const p of picks) {
    const r = getRecipe(p.recipeId);
    if (!r) continue;
    for (const [key, g] of r.components.flatMap((c) => c.ingredients)) total.set(key, (total.get(key) ?? 0) + g * p.people);
  }
  return SHOP_GROUPS.flatMap((group) => {
    const items = [...total.entries()]
      .filter(([key]) => INGREDIENTS[key].group === group)
      .map(([key, grams]) => ({ key, name: INGREDIENTS[key].name, grams, text: formatAmount(key, grams, true) }))
      .sort((a, b) => b.grams - a.grams);
    return items.length ? [{ group, items }] : [];
  });
}

/**
 * 一键录入用的明细：套餐里每样东西一条。
 * 几个人一起吃时明细按整桌的量保存（份量 × 人数），配合这顿饭的人数，统计时自动除回一人份。
 */
export function mealItemsFor(r: Recipe, people: number) {
  return r.components.map((c) => {
    const n = componentNutrition(c);
    const grams = c.ingredients.reduce((s, [, g]) => s + g, 0);
    return {
      name: c.name,
      quantity: people > 1 ? `${people} 人份` : "1 份",
      weightG: Math.round(grams * people),
      kcal: Math.round(n.kcal * people),
      proteinG: Math.round(n.proteinG * people * 10) / 10,
      carbsG: Math.round(n.carbsG * people * 10) / 10,
      fatG: Math.round(n.fatG * people * 10) / 10,
      personal: false,
      eatenFraction: 1,
    };
  });
}

export const slotLabel = (s: MealType) => MEAL_LABELS[s];
