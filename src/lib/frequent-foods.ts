import type { FoodLevel, FoodVerdicts } from "@/lib/ai/food";

/** 记录里的一种叫法：哪些天吃过、最常见的一次份量 */
export type RawFood = { name: string; dates: string[]; quantity: string };

/** 合并同一种食物以后，给用户看的一行 */
export type FrequentFood = { food: string; days: number; dates: string[]; level: FoodLevel; kind: string; swap: string };

const RANK: Record<FoodLevel, number> = { low: 0, medium: 1, high: 2 };

/**
 * AI 只负责判断每种叫法是什么食物、容不容易胀气；吃了多少天由程序数。
 * 不同叫法是同一种食物的（水煮蛋 / 水煮鸡蛋）合成一行：天数取并集，程度取最高的那个。
 */
export function mergeFrequentFoods(raw: RawFood[], verdicts: FoodVerdicts): FrequentFood[] {
  const merged = new Map<string, { dates: Set<string>; level: FoodLevel; kind: string; swap: string }>();
  for (const r of raw) {
    const v = verdicts[r.name];
    if (!v) continue; // AI 还没判断过的新叫法，等下次更新
    const m = merged.get(v.food) ?? { dates: new Set<string>(), level: v.level, kind: v.kind, swap: v.swap };
    for (const d of r.dates) m.dates.add(d);
    if (RANK[v.level] > RANK[m.level]) Object.assign(m, { level: v.level, kind: v.kind, swap: v.swap });
    merged.set(v.food, m);
  }
  return [...merged.entries()]
    .map(([food, m]) => ({ food, days: m.dates.size, dates: [...m.dates].sort(), level: m.level, kind: m.kind, swap: m.swap }))
    .sort((a, b) => RANK[b.level] - RANK[a.level] || b.days - a.days);
}

/** 常吃的食物里有这么多种叫法 AI 还没判断过，就重新问一次 */
const MAX_UNKNOWN = 5;
/** 判断结果最多用这么久 */
const MAX_AGE_MS = 7 * 86400_000;

export function foodCheckIsStale(raw: RawFood[], stored: { verdicts: FoodVerdicts; createdAt: number } | null, now: number): boolean {
  if (raw.length === 0) return false;
  if (!stored) return true;
  if (now - stored.createdAt > MAX_AGE_MS) return true;
  return raw.filter((r) => !stored.verdicts[r.name]).length >= MAX_UNKNOWN;
}
