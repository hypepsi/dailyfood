import { and, desc, eq, gte, isNotNull } from "drizzle-orm";
import { getDb, schema } from "@/db";
import type { User } from "@/db/schema";
import { portionCorrections, renderUsualPortions, usualPortions, type PortionRecord } from "@/lib/portions";
import { addDays, localDate } from "@/lib/time";

const { meals, mealItems } = schema;

/** 只看最近这么多天的记录 */
export const PORTION_WINDOW_DAYS = 90;

/** AI 最初给每样食物估的克数，按名称查；存档格式不对的就当没有 */
function aiWeights(raw: string | null): Map<string, number> {
  const map = new Map<string, number>();
  if (!raw) return map;
  try {
    const items = (JSON.parse(raw) as { estimate?: { items?: { name?: unknown; weightG?: unknown }[] } }).estimate?.items ?? [];
    for (const i of items) if (typeof i.name === "string" && typeof i.weightG === "number" && !map.has(i.name)) map.set(i.name, i.weightG);
  } catch {
    // 旧数据格式不同，忽略
  }
  return map;
}

/** 这位用户最近 90 天确认过、带克数的每样食物 */
export function getPortionRecords(user: User): PortionRecord[] {
  const from = addDays(localDate(Date.now(), user.timezone), -PORTION_WINDOW_DAYS);
  const rows = getDb()
    .select({ mealId: meals.id, aiEstimate: meals.aiEstimate, name: mealItems.name, quantity: mealItems.quantity, weightG: mealItems.weightG, date: meals.localDate })
    .from(mealItems)
    .innerJoin(meals, eq(meals.id, mealItems.mealId))
    .where(and(eq(meals.userId, user.id), eq(meals.status, "confirmed"), gte(meals.localDate, from), isNotNull(mealItems.weightG)))
    .orderBy(desc(meals.localDate))
    .all();
  const cache = new Map<number, Map<string, number>>();
  return rows.map((r) => {
    if (!cache.has(r.mealId)) cache.set(r.mealId, aiWeights(r.aiEstimate));
    return { name: r.name, quantity: r.quantity, weightG: r.weightG ?? 0, date: r.date, aiWeightG: cache.get(r.mealId)!.get(r.name) ?? null };
  });
}

/** 估算时附在提示词后面的一段：常吃的份量 + 以前估错的例子 */
export function usualPortionsPrompt(user: User): string {
  const records = getPortionRecords(user);
  return renderUsualPortions(usualPortions(records), portionCorrections(records));
}
