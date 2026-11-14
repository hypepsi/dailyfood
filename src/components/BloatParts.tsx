import { bloatLevel, type BloatLevel } from "@/lib/bloat";

/** 胀气三档的颜色和说法；胀气卡片、吃之前问一下、常吃的食物共用 */
export const BLOAT_STYLE: Record<BloatLevel, { label: string; text: string; pill: string }> = {
  low: { label: "不易胀", text: "text-accent", pill: "bg-tint text-accent" },
  medium: { label: "可能胀", text: "text-caution", pill: "bg-caution/15 text-caution" },
  high: { label: "容易胀", text: "text-danger", pill: "bg-danger/15 text-danger" },
};

/** 大号分数 + 档位 */
export function BloatScore({ score }: { score: number }) {
  const level = BLOAT_STYLE[bloatLevel(score)];
  return (
    <div className={`flex shrink-0 items-baseline gap-1.5 ${level.text}`}>
      <span className="num text-2xl font-extrabold leading-none">{score}</span>
      <span className="text-[13px] font-bold">{level.label}</span>
    </div>
  );
}

/** 易胀气食物的小标签：苹果 · 果糖 */
export function TriggerChips({ triggers }: { triggers: { food: string; kind: string }[] }) {
  if (triggers.length === 0) return null;
  return (
    <div className="mt-2 flex flex-wrap gap-1.5">
      {triggers.map((t, i) => (
        <span key={i} className="rounded-full bg-track px-2.5 py-0.5 text-xs font-medium text-ink">
          {t.food}
          <span className="text-muted"> · {t.kind}</span>
        </span>
      ))}
    </div>
  );
}

/** 浅绿底的一条建议 */
export function TipBox({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <p className="mt-2 rounded-xl bg-tint px-3 py-2 text-sm leading-relaxed text-accent-deep">
      {label}：{children}
    </p>
  );
}
