import { createHash } from "node:crypto";
import { inArray } from "drizzle-orm";
import { getDb, schema } from "@/db";
import type { User } from "@/db/schema";
import { writeBloatRating, type BloatRating } from "@/lib/ai/bloat";
import { log } from "@/lib/logger";
import { MEAL_LABELS } from "@/lib/nutrition";
import { localParts } from "@/lib/time";
import { renderGlucoseData } from "./glucose";
import { getConfirmedMeals, type MealWithItems } from "./meals";

const { bloatRatings } = schema;

/** 卡片上的一行：一顿饭和它的胀气估算（没估出来时 rating 为 null） */
export type BloatEntry = { mealId: number; label: string; time: string; title: string; rating: BloatRating | null };

/** 这顿饭吃了什么、吃了多少，变了就要重新估 */
export function bloatHash(meal: MealWithItems): string {
  const items = meal.items.map((i) => [i.name, i.quantity, i.weightG, i.eatenFraction, i.personal]);
  return createHash("sha1")
    .update(JSON.stringify([meal.sharePeople, items]))
    .digest("hex");
}

function storedFor(meals: MealWithItems[]) {
  if (meals.length === 0) return new Map<number, { dataHash: string; content: string }>();
  const rows = getDb()
    .select()
    .from(bloatRatings)
    .where(inArray(bloatRatings.mealId, meals.map((m) => m.id)))
    .all();
  return new Map(rows.map((r) => [r.mealId, r]));
}

const toEntry = (meal: MealWithItems, tz: string, rating: BloatRating | null): BloatEntry => ({
  mealId: meal.id,
  label: MEAL_LABELS[meal.mealType],
  time: localParts(meal.eatenAt, tz).time,
  title: meal.title || meal.items.map((i) => i.name).join("、"),
  rating,
});

/** 看过去某天时只显示当时估过、而且之后没改过的，不为翻历史再去调用 AI */
export function getStoredBloat(user: User, date: string): BloatEntry[] {
  const meals = getConfirmedMeals(user, date);
  const stored = storedFor(meals);
  return meals.flatMap((m) => {
    const row = stored.get(m.id);
    return row && row.dataHash === bloatHash(m) ? [toEntry(m, user.timezone, JSON.parse(row.content) as BloatRating)] : [];
  });
}

/**
 * 当天每顿饭的胀气估算：每顿单独估、单独缓存。
 * 记了新的一顿只估新的那一顿，之前几顿的分数不会跟着变；改了某顿，只重估那一顿。
 */
export async function getBloatRatings(user: User, date: string): Promise<BloatEntry[]> {
  const meals = getConfirmedMeals(user, date);
  const stored = storedFor(meals);
  return Promise.all(
    meals.map(async (meal) => {
      const dataHash = bloatHash(meal);
      const row = stored.get(meal.id);
      if (row?.dataHash === dataHash) return toEntry(meal, user.timezone, JSON.parse(row.content) as BloatRating);
      try {
        const rating = await writeBloatRating(user, renderGlucoseData([meal], user.timezone));
        const values = { mealId: meal.id, dataHash, content: JSON.stringify(rating), createdAt: Date.now() };
        try {
          getDb().insert(bloatRatings).values(values).onConflictDoUpdate({ target: bloatRatings.mealId, set: values }).run();
        } catch (err) {
          // 估算期间这顿饭被删了之类的情况：结果照常返回，只是不保存
          log.error("failed to save bloat rating", err, { mealId: meal.id });
        }
        return toEntry(meal, user.timezone, rating);
      } catch (err) {
        // 一顿没估出来，不影响其他几顿
        log.error("bloat rating failed", err, { mealId: meal.id });
        return toEntry(meal, user.timezone, null);
      }
    }),
  );
}
