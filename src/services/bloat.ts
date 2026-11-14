import { createHash } from "node:crypto";
import { and, eq, gte, inArray, lte } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema } from "@/db";
import type { User } from "@/db/schema";
import { writeBloatRating, type BloatRating } from "@/lib/ai/bloat";
import { analyzeBloat, type BloatDay, type BloatFindings } from "@/lib/bloat";
import { badRequest } from "@/lib/errors";
import { log } from "@/lib/logger";
import { MEAL_LABELS } from "@/lib/nutrition";
import { addDays, isDateString, localParts } from "@/lib/time";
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

/** 找元凶时往回看多少天 */
const FINDINGS_WINDOW_DAYS = 60;

/** 最近两个月里，点过感受、而且有估过分的饭的那些天，对照出个人的易胀气食物 */
export function getBloatFindings(user: User, today: string): BloatFindings {
  const db = getDb();
  const start = addDays(today, -(FINDINGS_WINDOW_DAYS - 1));
  const logs = db
    .select()
    .from(bloatLogs)
    .where(and(eq(bloatLogs.userId, user.id), gte(bloatLogs.localDate, start), lte(bloatLogs.localDate, today)))
    .all();
  if (logs.length === 0) return analyzeBloat([]);
  const rated = db
    .select({ date: mealsTable.localDate, content: bloatRatings.content })
    .from(bloatRatings)
    .innerJoin(mealsTable, eq(bloatRatings.mealId, mealsTable.id))
    .where(and(eq(mealsTable.userId, user.id), eq(mealsTable.status, "confirmed"), gte(mealsTable.localDate, start), lte(mealsTable.localDate, today)))
    .all();
  const byDate = new Map<string, BloatRating[]>();
  for (const r of rated) byDate.set(r.date, [...(byDate.get(r.date) ?? []), JSON.parse(r.content) as BloatRating]);
  const days: BloatDay[] = logs.flatMap((l) => {
    const ratings = byDate.get(l.localDate);
    if (!ratings) return []; // 这天的饭没估过分，没法对照
    return [
      {
        date: l.localDate,
        level: l.level,
        foods: [...new Set(ratings.flatMap((r) => r.triggers.map((t) => t.food)))],
        maxScore: Math.max(...ratings.map((r) => r.score)),
      },
    ];
  });
  return analyzeBloat(days);
}
