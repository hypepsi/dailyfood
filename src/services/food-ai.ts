import { and, eq, gte, lte } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema } from "@/db";
import type { User } from "@/db/schema";
import { askAboutFood, checkFrequentFoods, type FoodAnswer, type FoodVerdicts } from "@/lib/ai/food";
import { foodCheckIsStale, mergeFrequentFoods, type FrequentFood, type RawFood } from "@/lib/frequent-foods";
import { addDays, localDate } from "@/lib/time";
import { getDaySummary } from "./snapshot";

const { foodChecks, mealItems, meals } = schema;

/* ---------- 吃之前问一下 ---------- */

export const foodAskInput = z.object({ text: z.string().trim().min(1).max(200) });

/** kcalLeft：今天已经记的加上这一份之后，离热量目标还剩多少（负数是超了），由程序算 */
export type FoodAskResult = { answer: FoodAnswer; kcalLeft: number };

/** 只回答，不记录：真吃了再去拍照或手动记 */
export async function askFood(user: User, text: string, now = Date.now()): Promise<FoodAskResult> {
  const answer = await askAboutFood(user, text);
  const day = getDaySummary(user, localDate(now, user.timezone));
  return { answer, kcalLeft: Math.round(day.kcalRemaining - answer.kcal) };
}

/* ---------- 常吃食物体检 ---------- */

export const FREQUENT_WINDOW_DAYS = 30;
/** 至少吃过这么多天才算常吃 */
const MIN_DAYS = 2;
const MAX_FOODS = 30;

/** 最近 30 天里吃过的每种叫法：哪些天吃过、最常见的份量。只取常吃的前 30 种 */
export function getRawFrequentFoods(user: User, today: string): RawFood[] {
  const rows = getDb()
    .select({ name: mealItems.name, quantity: mealItems.quantity, date: meals.localDate })
    .from(mealItems)
    .innerJoin(meals, eq(mealItems.mealId, meals.id))
    .where(and(eq(meals.userId, user.id), eq(meals.status, "confirmed"), gte(meals.localDate, addDays(today, -(FREQUENT_WINDOW_DAYS - 1))), lte(meals.localDate, today)))
    .all();
  const byName = new Map<string, { dates: Set<string>; quantities: Map<string, number> }>();
  for (const r of rows) {
    const name = r.name.trim();
    if (!name) continue;
    const f = byName.get(name) ?? { dates: new Set<string>(), quantities: new Map<string, number>() };
    f.dates.add(r.date);
    f.quantities.set(r.quantity, (f.quantities.get(r.quantity) ?? 0) + 1);
    byName.set(name, f);
  }
  return [...byName.entries()]
    .map(([name, f]) => ({ name, dates: [...f.dates].sort(), quantity: [...f.quantities.entries()].sort((a, b) => b[1] - a[1])[0][0] }))
    .filter((f) => f.dates.length >= MIN_DAYS)
    .sort((a, b) => b.dates.length - a.dates.length || a.name.localeCompare(b.name))
    .slice(0, MAX_FOODS);
}

function stored(user: User): { verdicts: FoodVerdicts; createdAt: number } | null {
  const row = getDb().select().from(foodChecks).where(eq(foodChecks.userId, user.id)).get();
  return row ? { verdicts: JSON.parse(row.content) as FoodVerdicts, createdAt: row.createdAt } : null;
}

export type FoodCheck = { foods: FrequentFood[]; stale: boolean };

/** 页面先用保存过的判断直接显示；stale 为 true 时再去接口更新 */
export function getStoredFoodCheck(user: User, today: string, now = Date.now()): FoodCheck {
  const raw = getRawFrequentFoods(user, today);
  const saved = stored(user);
  return { foods: saved ? mergeFrequentFoods(raw, saved.verdicts) : [], stale: foodCheckIsStale(raw, saved, now) };
}

/** 判断过期了（一周以上，或者常吃的东西换了不少）才调用 AI；吃了多少天每次都由程序现数 */
export async function getFoodCheck(user: User, today: string, now = Date.now()): Promise<FoodCheck> {
  const raw = getRawFrequentFoods(user, today);
  const saved = stored(user);
  if (!foodCheckIsStale(raw, saved, now)) return { foods: saved ? mergeFrequentFoods(raw, saved.verdicts) : [], stale: false };
  const verdicts = await checkFrequentFoods(user, raw);
  const values = { userId: user.id, content: JSON.stringify(verdicts), createdAt: now };
  getDb().insert(foodChecks).values(values).onConflictDoUpdate({ target: foodChecks.userId, set: values }).run();
  return { foods: mergeFrequentFoods(raw, verdicts), stale: false };
}
