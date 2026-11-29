import { and, eq, gte, inArray, lte } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema } from "@/db";
import { MEAL_TYPES, type MealType, type User } from "@/db/schema";
import { AppError, badRequest } from "@/lib/errors";
import { EMPTY_PLAN, MAX_PEOPLE, SLOT_KIND, SLOT_TIME, getRecipe, mealItemsFor, type DayPlan, type PlanPick } from "@/lib/recipes";
import { addDays, isDateString, localParts } from "@/lib/time";
import { createManualMeal } from "./meals";

const { mealPlans, meals: mealsTable } = schema;

/** 能安排前两天（补录用）到之后 6 天 */
export const PLAN_PAST_DAYS = 2;
export const PLAN_AHEAD_DAYS = 6;

const pickInput = z.object({ recipeId: z.string().max(60), people: z.number().int().min(1).max(MAX_PEOPLE) });

export const planInput = z.object({
  training: z.boolean(),
  meals: z.object(Object.fromEntries(MEAL_TYPES.map((t) => [t, pickInput.nullable().optional()])) as Record<MealType, z.ZodOptional<z.ZodNullable<typeof pickInput>>>),
});
export type PlanInput = z.infer<typeof planInput>;

export const logInput = z.object({ slot: z.enum(MEAL_TYPES) });

function planWindow(user: User, now: number) {
  const today = localParts(now, user.timezone).date;
  return { today, from: addDays(today, -PLAN_PAST_DAYS), to: addDays(today, PLAN_AHEAD_DAYS) };
}

function assertPlanDate(user: User, date: string, now: number) {
  const { from, to } = planWindow(user, now);
  if (!isDateString(date) || date < from || date > to) throw badRequest("只能安排前两天到之后一周");
}

/** 存的 JSON 读回来：认不出来的套餐丢掉；录入过的那顿饭被删了，就当没录入 */
function parsePlan(row: { training: boolean; meals: string } | undefined, existing: Set<number>): DayPlan {
  if (!row) return EMPTY_PLAN;
  let raw: Record<string, PlanPick> = {};
  try {
    raw = JSON.parse(row.meals);
  } catch {
    raw = {};
  }
  const meals: DayPlan["meals"] = {};
  for (const slot of MEAL_TYPES) {
    const p = raw[slot];
    if (!p || !getRecipe(p.recipeId)) continue;
    meals[slot] = { recipeId: p.recipeId, people: p.people, mealId: p.mealId && existing.has(p.mealId) ? p.mealId : null };
  }
  return { training: row.training, meals };
}

function existingMeals(user: User, ids: number[]): Set<number> {
  if (ids.length === 0) return new Set();
  const rows = getDb()
    .select({ id: mealsTable.id })
    .from(mealsTable)
    .where(and(eq(mealsTable.userId, user.id), inArray(mealsTable.id, ids)))
    .all();
  return new Set(rows.map((r) => r.id));
}

const mealIdsIn = (rows: { meals: string }[]) =>
  rows.flatMap((r) => {
    try {
      return Object.values(JSON.parse(r.meals) as Record<string, PlanPick>).flatMap((p) => (p?.mealId ? [p.mealId] : []));
    } catch {
      return [];
    }
  });

/** 食谱页要显示的几天（前两天到之后一周）的安排，没安排的日子是空的 */
export function getPlans(user: User, now = Date.now()): { today: string; days: { date: string; plan: DayPlan }[] } {
  const { today, from, to } = planWindow(user, now);
  const rows = getDb()
    .select()
    .from(mealPlans)
    .where(and(eq(mealPlans.userId, user.id), gte(mealPlans.localDate, from), lte(mealPlans.localDate, to)))
    .all();
  const existing = existingMeals(user, mealIdsIn(rows));
  const byDate = new Map(rows.map((r) => [r.localDate, r]));
  const days = [];
  for (let d = from; d <= to; d = addDays(d, 1)) days.push({ date: d, plan: parsePlan(byDate.get(d), existing) });
  return { today, days };
}

export function getPlan(user: User, date: string): DayPlan {
  const row = getDb()
    .select()
    .from(mealPlans)
    .where(and(eq(mealPlans.userId, user.id), eq(mealPlans.localDate, date)))
    .get();
  return parsePlan(row, existingMeals(user, row ? mealIdsIn([row]) : []));
}

function writePlan(user: User, date: string, plan: DayPlan, now: number) {
  const values = { userId: user.id, localDate: date, training: plan.training, meals: JSON.stringify(plan.meals), updatedAt: now };
  getDb()
    .insert(mealPlans)
    .values(values)
    .onConflictDoUpdate({ target: [mealPlans.userId, mealPlans.localDate], set: values })
    .run();
}

/**
 * 保存某天的安排。套餐必须认得、而且放在对的餐次（早餐只能选早餐的）。
 * 已经录入过的那顿，套餐和人数都没变就保留“已录入”；换了就当成新的一顿（之前录入的那顿饭不动）。
 */
export function savePlan(user: User, date: string, input: PlanInput, now = Date.now()): DayPlan {
  assertPlanDate(user, date, now);
  const before = getPlan(user, date);
  const meals: DayPlan["meals"] = {};
  for (const slot of MEAL_TYPES) {
    const p = input.meals[slot];
    if (!p) continue;
    const recipe = getRecipe(p.recipeId);
    if (!recipe || recipe.kind !== SLOT_KIND[slot]) throw badRequest("这个套餐不能放在这一顿");
    const old = before.meals[slot];
    const same = old && old.recipeId === p.recipeId && old.people === p.people;
    meals[slot] = { recipeId: p.recipeId, people: p.people, mealId: same ? (old.mealId ?? null) : null };
  }
  const plan = { training: input.training, meals };
  writePlan(user, date, plan, now);
  return plan;
}

/**
 * 一键录入：把安排好的这一顿按套餐的份量记成一顿已确认的饭。
 * 几个人一起吃时按整桌的量记，人数写进这顿饭，统计时自动按人数分。
 * 今天记成现在的时间；补录前几天按这一顿的常见时间。
 */
export function logPlannedMeal(user: User, date: string, slot: MealType, now = Date.now()): { mealId: number; plan: DayPlan } {
  assertPlanDate(user, date, now);
  const local = localParts(now, user.timezone);
  if (date > local.date) throw badRequest("还没到这一天，到了再录入");
  const plan = getPlan(user, date);
  const pick = plan.meals[slot];
  if (!pick) throw new AppError(404, "not_found", "这一顿还没有安排");
  if (pick.mealId) throw new AppError(409, "already_logged", "这一顿已经录入过了");
  const recipe = getRecipe(pick.recipeId)!;

  const mealId = createManualMeal(user, {
    mealType: slot,
    date,
    time: date === local.date ? local.time : SLOT_TIME[slot],
    title: recipe.name.slice(0, 60),
    people: pick.people,
    items: mealItemsFor(recipe, pick.people),
  });
  const next: DayPlan = { ...plan, meals: { ...plan.meals, [slot]: { ...pick, mealId } } };
  writePlan(user, date, next, now);
  return { mealId, plan: next };
}
