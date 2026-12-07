import { createHash } from "node:crypto";
import { and, eq, gte, inArray, lte } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema } from "@/db";
import type { User } from "@/db/schema";
import { writeBloatRating, type BloatRating } from "@/lib/ai/bloat";
import type { FoodVerdicts } from "@/lib/ai/food";
import { analyzeBloat, type BloatDay, type BloatFindings, type FoodFinding } from "@/lib/bloat";
import { badRequest } from "@/lib/errors";
import { BLOAT_ENABLED } from "@/lib/features";
import { foodCheckIsStale, mergeFrequentFoods, type FrequentFood, type RawFood } from "@/lib/frequent-foods";
import { log } from "@/lib/logger";
import { MEAL_LABELS } from "@/lib/nutrition";
import { addDays, isDateString, localParts } from "@/lib/time";
import { FREQUENT_WINDOW_DAYS, getRawFrequentFoods, loadFoodVerdicts, refreshFoodVerdicts } from "./food-ai";
import { renderGlucoseData } from "./glucose";
import { getConfirmedMeals, type MealWithItems } from "./meals";

const { bloatLogs, bloatRatings, meals: mealsTable } = schema;

/** 提示词里“食物叫法”这类规则变了就加一，让已经估过的重估一遍 */
const RATING_VERSION = 2;

/** 卡片上的一行：一顿饭和它的胀气估算（没估出来时 rating 为 null） */
export type BloatEntry = { mealId: number; label: string; time: string; title: string; rating: BloatRating | null };

/** 这顿饭吃了什么、吃了多少，变了就要重新估 */
export function bloatHash(meal: MealWithItems): string {
  const items = meal.items.map((i) => [i.name, i.quantity, i.weightG, i.eatenFraction, i.personal]);
  return createHash("sha1")
    .update(JSON.stringify([RATING_VERSION, meal.sharePeople, items]))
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

/** 估过以后又被改了的饭有几顿：过去某天有这样的饭时，卡片要去重估，不能留着旧分数 */
export function countChangedBloat(user: User, date: string): number {
  const meals = getConfirmedMeals(user, date);
  const stored = storedFor(meals);
  return meals.filter((m) => stored.has(m.id) && stored.get(m.id)!.dataHash !== bloatHash(m)).length;
}

/**
 * 当天每顿饭的胀气估算：每顿单独估、单独缓存。
 * 记了新的一顿只估新的那一顿，之前几顿的分数不会跟着变；改了某顿，只重估那一顿。
 * onlyRated：只管以前估过的饭（改了的重估，从没估过的跳过），翻看过去某天时用，免得把老记录全估一遍。
 */
export async function getBloatRatings(user: User, date: string, opts: { onlyRated?: boolean } = {}): Promise<BloatEntry[]> {
  const all = getConfirmedMeals(user, date);
  const stored = storedFor(all);
  const meals = all.filter((m) => !opts.onlyRated || stored.has(m.id));
  return Promise.all(
    meals.map(async (meal) => {
      const dataHash = bloatHash(meal);
      const row = stored.get(meal.id);
      if (row?.dataHash === dataHash) return toEntry(meal, user.timezone, JSON.parse(row.content) as BloatRating);
      // 胀气暂停：不再调用 AI，没估过或改过的这顿不给分
      if (!BLOAT_ENABLED) return toEntry(meal, user.timezone, null);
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

export const bloatFeelInput = z.object({
  date: z.string().refine(isDateString),
  /** 0=没胀，1=有点胀，2=很胀；null=取消 */
  level: z.number().int().min(0).max(2).nullable(),
});

/** 用户点的“这一天实际胀不胀”。可以改、可以取消，不能记未来的日子 */
export function setBloatFeel(user: User, input: z.infer<typeof bloatFeelInput>, now = Date.now()) {
  if (input.date > localParts(now, user.timezone).date) throw badRequest("还没到这一天");
  const db = getDb();
  if (input.level === null) {
    db.delete(bloatLogs).where(and(eq(bloatLogs.userId, user.id), eq(bloatLogs.localDate, input.date))).run();
    return;
  }
  const values = { userId: user.id, localDate: input.date, level: input.level, updatedAt: now };
  db.insert(bloatLogs).values(values).onConflictDoUpdate({ target: [bloatLogs.userId, bloatLogs.localDate], set: values }).run();
}

export function getBloatFeel(user: User, date: string): number | null {
  const row = getDb().select().from(bloatLogs).where(and(eq(bloatLogs.userId, user.id), eq(bloatLogs.localDate, date))).get();
  return row?.level ?? null;
}

/** 「胀气元凶」的一行：一样常吃的食物，AI 按 FODMAP 的估计，加上（够天数以后）实际对照的结果 */
export type SuspectFood = Omit<FrequentFood, "dates"> & { finding: FoodFinding | null };
export type BloatOverview = { findings: BloatFindings; foods: SuspectFood[]; windowDays: number; stale: boolean };

const LEVEL_RANK = { low: 0, medium: 1, high: 2 } as const;

/**
 * 一份清单说清楚“哪些食物让我胀气”：
 * - 清单是最近 30 天常吃的食物，吃了几天由程序数；
 * - AI 先按 FODMAP 估每样容不容易胀（没有实际数据时只能看这个）；
 * - 用户点过感受的日子够 7 天后，程序按吃了 / 没吃的日子对比，实际结果盖过估计。
 */
function buildOverview(user: User, today: string, raw: RawFood[], verdicts: FoodVerdicts | null, stale: boolean): BloatOverview {
  const db = getDb();
  const start = addDays(today, -(FREQUENT_WINDOW_DAYS - 1));
  const frequent = verdicts ? mergeFrequentFoods(raw, verdicts) : [];
  const logs = db
    .select()
    .from(bloatLogs)
    .where(and(eq(bloatLogs.userId, user.id), gte(bloatLogs.localDate, start), lte(bloatLogs.localDate, today)))
    .all();
  // 点了感受但那天一顿饭都没记的，没法对照，不算
  const mealDates = new Set(
    db
      .selectDistinct({ date: mealsTable.localDate })
      .from(mealsTable)
      .where(and(eq(mealsTable.userId, user.id), eq(mealsTable.status, "confirmed"), gte(mealsTable.localDate, start), lte(mealsTable.localDate, today)))
      .all()
      .map((r) => r.date),
  );
  const days: BloatDay[] = logs
    .filter((l) => mealDates.has(l.localDate))
    .map((l) => ({ date: l.localDate, level: l.level, foods: frequent.filter((f) => f.dates.includes(l.localDate)).map((f) => f.food) }));
  const findings = analyzeBloat(days, new Set(frequent.filter((f) => f.level === "low").map((f) => f.food)));
  const foods = frequent
    .map(({ dates: _dates, ...f }): SuspectFood => ({ ...f, finding: findings.foods.find((x) => x.food === f.food) ?? null }))
    .sort((a, b) => Number(b.finding?.verdict === "suspect") - Number(a.finding?.verdict === "suspect") || LEVEL_RANK[b.level] - LEVEL_RANK[a.level] || b.days - a.days);
  return { findings, foods, windowDays: FREQUENT_WINDOW_DAYS, stale };
}

/** 页面和首页直接用保存过的 AI 判断显示，不调用 AI；stale 为 true 时页面再去接口更新 */
export function getStoredBloatOverview(user: User, today: string, now = Date.now()): BloatOverview {
  const raw = getRawFrequentFoods(user, today);
  const saved = loadFoodVerdicts(user);
  return buildOverview(user, today, raw, saved?.verdicts ?? null, foodCheckIsStale(raw, saved, now));
}

/** AI 的判断过期了才重新问；吃了几天、胀了几天每次都由程序现数 */
export async function getBloatOverview(user: User, today: string, now = Date.now()): Promise<BloatOverview> {
  const raw = getRawFrequentFoods(user, today);
  const saved = loadFoodVerdicts(user);
  const verdicts = BLOAT_ENABLED && foodCheckIsStale(raw, saved, now) ? await refreshFoodVerdicts(user, raw, now) : (saved?.verdicts ?? null);
  return buildOverview(user, today, raw, verdicts, false);
}
