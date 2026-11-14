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

/** 用户自己点的当天感受 */
export const BLOAT_FEELS = [
  { level: 0, label: "没胀" },
  { level: 1, label: "有点胀" },
  { level: 2, label: "很胀" },
] as const;

/** 找元凶用的一天：用户点的感受 + 这天各顿饭里 AI 标出的易胀气食物 */
export type BloatDay = { date: string; level: number; foods: string[]; maxScore: number };

/** 记满这么多天才开始下结论 */
export const FINDINGS_MIN_DAYS = 7;
/** 一样食物至少吃过这么多天、也至少有这么多天没吃，才拿来比较 */
const MIN_EATEN = 3;
const MIN_NOT_EATEN = 2;

export type FoodFinding = {
  food: string;
  /** suspect=嫌疑大；fine=看起来没事；daily=几乎天天吃、没法比较；unclear=还看不出来（次数少，或者吃不吃差别不明显） */
  verdict: "suspect" | "fine" | "daily" | "unclear";
  eaten: number;
  eatenBloated: number;
  notEaten: number;
  notEatenBloated: number;
};

export type BloatFindings = {
  days: number;
  bloatedDays: number;
  ready: boolean;
  foods: FoodFinding[];
  /** 估分高（最高一顿 ≥ 7）的日子里，实际胀了几天 */
  highScore: { days: number; bloated: number };
  /** 接下来最值得试的一件事；数据不够时为 null */
  suggestion: string | null;
};

const ORDER = { suspect: 0, daily: 1, fine: 2, unclear: 3 } as const;

/**
 * 把“哪天胀了”和“哪天吃了什么”对起来。全部是数数，不调用 AI：
 * 吃了某样食物的日子里胀的比例，明显高于没吃的日子，就算嫌疑大。
 * 天数少的时候结论只是线索，所以叫“嫌疑”，并且总是把天数摆出来。
 */
export function analyzeBloat(input: BloatDay[]): BloatFindings {
  const days = input.length;
  const bloatedDays = input.filter((d) => d.level > 0).length;
  const high = input.filter((d) => d.maxScore >= 7);
  const base: BloatFindings = {
    days,
    bloatedDays,
    ready: days >= FINDINGS_MIN_DAYS,
    foods: [],
    highScore: { days: high.length, bloated: high.filter((d) => d.level > 0).length },
    suggestion: null,
  };
  if (!base.ready) return base;

  const names = [...new Set(input.flatMap((d) => d.foods))];
  const foods = names.map((food): FoodFinding => {
    const eatenDays = input.filter((d) => d.foods.includes(food));
    const eaten = eatenDays.length;
    const eatenBloated = eatenDays.filter((d) => d.level > 0).length;
    const notEaten = days - eaten;
    const notEatenBloated = bloatedDays - eatenBloated;
    let verdict: FoodFinding["verdict"] = "unclear";
    if (eaten >= MIN_EATEN && notEaten < MIN_NOT_EATEN) verdict = "daily";
    else if (eaten >= MIN_EATEN) {
      const rate = eatenBloated / eaten;
      const other = notEatenBloated / notEaten;
      if (eatenBloated >= 2 && rate - other >= 0.3) verdict = "suspect";
      else if (rate <= 0.34 || rate <= other) verdict = "fine";
    }
    return { food, verdict, eaten, eatenBloated, notEaten, notEatenBloated };
  });
  // 嫌疑大的排前面，其中吃了以后胀得多的更靠前；其他几类按吃的天数从多到少
  const rate = (f: FoodFinding) => (f.verdict === "suspect" ? f.eatenBloated / f.eaten : 0);
  foods.sort((a, b) => ORDER[a.verdict] - ORDER[b.verdict] || rate(b) - rate(a) || b.eaten - a.eaten);

  const suspect = foods.find((f) => f.verdict === "suspect");
  const daily = foods.find((f) => f.verdict === "daily");
  let suggestion: string;
  if (bloatedDays === 0) suggestion = "这些天都没胀，现在的吃法没问题，保持就好。";
  else if (suspect) suggestion = `接下来 3 天先不吃${suspect.food}，其他照常，看看还胀不胀。`;
  else if (daily && bloatedDays / days >= 0.5) suggestion = `${daily.food}几乎天天吃，分不出是不是它。接下来 3 天先停掉，看看有没有好转。`;
  else suggestion = "还没有哪样食物特别可疑，继续每天点一下，天数多了会更准。";
  return { ...base, foods, suggestion };
}
