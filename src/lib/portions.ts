/**
 * 常吃食物的份量记忆。
 *
 * AI 看照片估份量时，按的是“一般人的一份”，常常比这家人实际吃的多。
 * 用户亲自确认过的克数才是真实的，所以从用户自己的记录里，
 * 算出每样常吃食物“一般多少克”，估算时告诉模型照着估。
 * 这里只做纯计算，查数据库在 services/portions.ts。
 */

export type PortionRecord = {
  name: string;
  quantity: string;
  weightG: number;
  /** 本地日期 YYYY-MM-DD，用来挑最近的几次 */
  date: string;
  /** AI 最初估的克数；手动记录、或者对不上 AI 原始结果的为 null */
  aiWeightG: number | null;
};

/** 用户把 AI 估的克数改过（差 10% 以上、且超过 5 克） */
export function isCorrected(r: PortionRecord): boolean {
  return r.aiWeightG !== null && r.aiWeightG > 0 && Math.abs(r.weightG - r.aiWeightG) > Math.max(5, r.aiWeightG * 0.1);
}

/** 用户亲手改过的数字比没动过的（多半是 AI 原样留下的）更可信，按 3 次算 */
export const CORRECTED_WEIGHT = 3;

export type UsualPortion = {
  name: string;
  /** 一般的整份重量（克或毫升） */
  weightG: number;
  /** 按个数算的食物：每个多重，例如鸡蛋每个 50 g */
  perUnit: { unit: string; weightG: number } | null;
  /** 最近几次的范围；按个数算的是每个的范围 */
  low: number;
  high: number;
  /** 参与计算的最近几次 */
  count: number;
};

/** 至少记过几次才算“常吃” */
export const PORTION_MIN_COUNT = 3;
/** 每样食物只看最近几次，口味和份量会变 */
export const PORTION_RECENT = 8;
/** 最多告诉模型多少样 */
export const PORTION_LIMIT = 30;

const UNIT_RE = /^(?:约\s*)?(\d+(?:\.\d+)?|半|一|两)\s*(个|根|只|颗|枚|杯|瓶|罐|盒|袋|包|串)$/;
// 块、片、盘、碗大小差别太大，不按个数算

/** “2 个”→ {n: 2, unit: "个"}；“1 碗”“半盘”这类不好按个数算的返回 null */
export function parseCount(quantity: string): { n: number; unit: string } | null {
  const m = quantity.trim().match(UNIT_RE);
  if (!m) return null;
  const n = m[1] === "半" ? 0.5 : m[1] === "一" ? 1 : m[1] === "两" ? 2 : Number(m[1]);
  return n > 0 ? { n, unit: m[2] } : null;
}

/** 同一种食物的不同写法合成一个名字，例如“杂粮饭团（疑似）”→“杂粮饭团” */
export function portionKey(name: string): string {
  return name.replace(/[（(][^）)]*[）)]/g, "").replace(/\s+/g, "").trim();
}

function median(values: number[]): number {
  const s = [...values].sort((a, b) => a - b);
  const mid = s.length >> 1;
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

/** 改过的记录重复几次再取中位数 */
function weightedMedian(entries: { value: number; corrected: boolean }[]): number {
  return median(entries.flatMap((e) => Array<number>(e.corrected ? CORRECTED_WEIGHT : 1).fill(e.value)));
}

/** 10 克以上按 5 克取整，小东西按 1 克 */
function roundGrams(g: number): number {
  return g >= 10 ? Math.round(g / 5) * 5 : Math.max(1, Math.round(g));
}

export function usualPortions(records: PortionRecord[]): UsualPortion[] {
  const groups = new Map<string, PortionRecord[]>();
  for (const r of records) {
    if (!(r.weightG > 0)) continue;
    const key = portionKey(r.name);
    if (!key) continue;
    const list = groups.get(key) ?? [];
    list.push(r);
    groups.set(key, list);
  }
  const result: (UsualPortion & { total: number; last: string })[] = [];
  for (const [name, list] of groups) {
    if (list.length < PORTION_MIN_COUNT) continue;
    const recent = [...list].sort((a, b) => b.date.localeCompare(a.date)).slice(0, PORTION_RECENT);
    const weights = recent.map((r) => r.weightG);
    const fixed = recent.map(isCorrected);
    // 按个数记的（多数次都写成“N 个”且单位一致）：算每个多重，比整份重量更可靠
    const counts = recent.map((r) => parseCount(r.quantity));
    const unitTally = new Map<string, number>();
    for (const c of counts) if (c) unitTally.set(c.unit, (unitTally.get(c.unit) ?? 0) + 1);
    const [unit, hits] = [...unitTally].sort((a, b) => b[1] - a[1])[0] ?? ["", 0];
    let perUnit: UsualPortion["perUnit"] = null;
    let spread = weights;
    if (hits * 2 >= recent.length && hits >= PORTION_MIN_COUNT) {
      const each = recent.flatMap((r, i) => (counts[i]?.unit === unit ? [{ value: r.weightG / counts[i]!.n, corrected: fixed[i] }] : []));
      spread = each.map((e) => e.value);
      perUnit = { unit, weightG: roundGrams(weightedMedian(each)) };
    }
    result.push({
      name,
      weightG: roundGrams(weightedMedian(recent.map((r, i) => ({ value: r.weightG, corrected: fixed[i] })))),
      perUnit,
      low: roundGrams(Math.min(...spread)),
      high: roundGrams(Math.max(...spread)),
      count: recent.length,
      total: list.length,
      last: recent[0].date,
    });
  }
  return result
    .sort((a, b) => b.total - a.total || b.last.localeCompare(a.last) || a.name.localeCompare(b.name))
    .slice(0, PORTION_LIMIT)
    .map(({ total: _total, last: _last, ...p }) => p);
}

export type PortionCorrection = { name: string; aiWeightG: number; weightG: number };

/** 最多给模型看几条改过的例子 */
export const CORRECTION_LIMIT = 12;

/** 用户最近改过的克数，每种食物只留最近一次；用来让模型知道自己往哪边偏 */
export function portionCorrections(records: PortionRecord[]): { examples: PortionCorrection[]; down: number; up: number } {
  const corrected = records.filter((r) => r.weightG > 0 && isCorrected(r)).sort((a, b) => b.date.localeCompare(a.date));
  const seen = new Set<string>();
  const examples: PortionCorrection[] = [];
  for (const r of corrected) {
    const name = portionKey(r.name);
    if (!name || seen.has(name)) continue;
    seen.add(name);
    examples.push({ name, aiWeightG: roundGrams(r.aiWeightG!), weightG: roundGrams(r.weightG) });
    if (examples.length >= CORRECTION_LIMIT) break;
  }
  const down = corrected.filter((r) => r.weightG < r.aiWeightG!).length;
  return { examples, down, up: corrected.length - down };
}

/** 给模型看的一段说明；什么都没有时返回空字符串 */
export function renderUsualPortions(list: UsualPortion[], corrections: ReturnType<typeof portionCorrections> = { examples: [], down: 0, up: 0 }): string {
  const parts: string[] = [];
  if (corrections.examples.length) {
    const total = corrections.down + corrections.up;
    const bias =
      corrections.down >= corrections.up * 2
        ? `最近改过的 ${total} 次里，有 ${corrections.down} 次是改小，说明你看照片估这家人的份量明显偏大（离镜头近的碗盘看起来更大，一个红薯掰成两半也只是一个）。估份量时往小里估。`
        : corrections.up >= corrections.down * 2
          ? `最近改过的 ${total} 次里，有 ${corrections.up} 次是改大，说明你估这家人的份量偏小。`
          : `最近改过的 ${total} 次里，改小 ${corrections.down} 次、改大 ${corrections.up} 次。`;
    parts.push(`【你以前估错的份量】
用户确认时改过你估的克数，下面是最近的例子（你估的 → 用户改成的）。${bias}
${corrections.examples.map((c) => `- ${c.name}：${c.aiWeightG} g → ${c.weightG} g`).join("\n")}`);
  }
  if (list.length) {
    const lines = list.map((p) => {
      const each = p.perUnit ? `每${p.perUnit.unit}` : "";
      const range = p.low === p.high ? `最近 ${p.count} 次${each}都是 ${p.low} g` : `最近 ${p.count} 次${each}在 ${p.low}~${p.high} g`;
      return p.perUnit
        ? `- ${p.name}：每${p.perUnit.unit}约 ${p.perUnit.weightG} g，按${p.perUnit.unit}数算（${range}）`
        : `- ${p.name}：一般 ${p.weightG} g（${range}）`;
    });
    parts.push(`【这位用户常吃的份量】
下面是这位用户最近记录、亲自确认过的常吃食物的份量，是整份的重量，和 weight_g 同一个口径（多人合吃的菜是整盘的重量）。这里的数字比你看照片的判断更准。
- 要估的食物和下面某一样是同一种东西时（叫法可以不同，如“白米饭”就是“米饭”），weight_g 直接用这里的重量，不要按照片里看起来的大小重新估。
- 只在两种情况下偏离：用户说了不一样的份量（如“两碗”“半碗”“一大盘”）；或者照片里的个数、碗数明显不同（如两碗饭、三个包子），这时按个数乘。偏离时在 note 里说明理由。
- 写着“按个数算”的，先数清楚有几个，再乘以每个的重量。
- 同一种食物不同做法的（如炒的和蒸的）、不是同一种的，不要套用；不在下面的食物照常估算，但参考上面改过的例子，别估大了。
- 热量和三大营养素按采用的重量重新算，不要只改重量。
${lines.join("\n")}`);
  }
  return parts.join("\n\n");
}
