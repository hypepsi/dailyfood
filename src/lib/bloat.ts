/** 胀气估算里前后端都要用的部分（不依赖服务器代码，卡片组件可以直接引用） */

/** 易胀气食物的类别（FODMAP 的几类，加上汽水、油腻这些“其他”） */
export const BLOAT_KINDS = ["果聚糖", "低聚半乳糖", "乳糖", "果糖", "糖醇", "其他"] as const;

/** 分数 → 三档，由程序换算，不让 AI 自己给档 */
export type BloatLevel = "low" | "medium" | "high";
export function bloatLevel(score: number): BloatLevel {
  if (score <= 3) return "low";
  if (score <= 6) return "medium";
  return "high";
}
