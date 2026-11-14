"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronRight, Wind } from "lucide-react";
import { BLOAT_FEELS, bloatLevel, type BloatLevel } from "@/lib/bloat";
import { request } from "@/lib/client-api";
import type { BloatEntry } from "@/services/bloat";
import { Card } from "./Card";

const LEVEL: Record<BloatLevel, { label: string; text: string; pill: string }> = {
  low: { label: "不易胀", text: "text-accent", pill: "bg-tint text-accent" },
  medium: { label: "可能胀", text: "text-caution", pill: "bg-caution/15 text-caution" },
  high: { label: "容易胀", text: "text-danger", pill: "bg-danger/15 text-danger" },
};

type Props = {
  /** 今天：先显示已经估过的，再去接口补上新记的；过去某天：只显示保存过的 */
  isToday: boolean;
  /** 当天确认过的饭有几顿，用来判断还有没有在估的 */
  mealCount: number;
  stored: BloatEntry[];
  refreshKey: string;
  date: string;
  /** 用户点过的这一天实际胀不胀（0 没胀 / 1 有点胀 / 2 很胀），没点过是 null */
  feel: number | null;
  /** 找元凶的进度或目前的结论，一句话，点了去 AI 分析页 */
  hint: string;
};

/** 选中的感受按钮的颜色，和估分的三档用同一套 */
const FEEL_ON = ["bg-tint text-accent ring-1 ring-accent", "bg-caution/15 text-caution ring-1 ring-caution", "bg-danger/15 text-danger ring-1 ring-danger"];

/** 胀气卡片：每记一顿饭，AI 按 FODMAP 估一个 0~10 的胀气值 */
export function BloatCard({ isToday, mealCount, stored, refreshKey, date, feel, hint }: Props) {
  const router = useRouter();
  const [entries, setEntries] = useState<BloatEntry[]>(stored);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const [mine, setMine] = useState(feel);
  const [feelError, setFeelError] = useState("");

  /** 点一下记下来，再点一下同一个就取消 */
  async function tap(level: number) {
    const next = mine === level ? null : level;
    const before = mine;
    setMine(next);
    setFeelError("");
    try {
      await request("PUT", "/api/bloat/feel", { date, level: next });
      router.refresh();
    } catch (err) {
      setMine(before);
      setFeelError((err as Error).message);
    }
  }

  useEffect(() => {
    if (!isToday || mealCount === 0) return;
    let cancelled = false;
    setLoading(true);
    setFailed(false);
    fetch("/api/bloat")
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => !cancelled && setEntries(d.entries ?? []))
      .catch(() => !cancelled && setFailed(true))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [isToday, mealCount, refreshKey]);

  if (!isToday && mealCount === 0) return null;

  const rated = entries.filter((e) => e.rating);
  const worst = rated.length ? Math.max(...rated.map((e) => e.rating!.score)) : null;
  const dayLevel = worst === null ? null : LEVEL[bloatLevel(worst)];
  // 只有新记的那一顿还没估出来时才提示，已经估过的不闪
  const pending = isToday && entries.length < mealCount;

  return (
    <Card
      icon={Wind}
      title="胀气"
      aside={dayLevel && <span className={`rounded-full px-2.5 py-1 text-[13px] font-bold ${dayLevel.pill}`}>{dayLevel.label}</span>}
    >
      {mealCount === 0 && isToday ? (
        <p className="text-sm leading-relaxed text-muted">每记一顿饭，会按 FODMAP 估一下这顿吃完容不容易胀气。</p>
      ) : (
        <>
          {(isToday || entries.length > 0) && <p className="text-[13px] text-muted">按 FODMAP 估算，0~10 分，越高越容易胀气</p>}
          {entries.length > 0 && (
            <ul className="mt-2 divide-y divide-line">
              {entries.map((e) => (
                <BloatRow key={e.mealId} entry={e} />
              ))}
            </ul>
          )}
          {pending &&
            (loading ? (
              <p className="mt-2 animate-pulse text-sm font-medium">正在估算新记的一顿…</p>
            ) : failed ? (
              <p className="mt-2 text-sm text-muted">这次没估出来，过一会儿再打开首页试试。</p>
            ) : null)}

          {/* 估分只是估计，每个人耐受不一样：让用户点一下实际感受，攒起来对照出自己的易胀气食物 */}
          <div className={entries.length > 0 || isToday ? "mt-3 border-t border-line pt-3" : ""}>
            <p className="text-sm font-semibold">{isToday ? "今天" : "这天"}实际胀气了吗？</p>
            <div className="mt-2 flex gap-2">
              {BLOAT_FEELS.map((f) => (
                <button
                  key={f.level}
                  type="button"
                  aria-pressed={mine === f.level}
                  onClick={() => tap(f.level)}
                  className={`flex-1 rounded-full py-2.5 text-sm font-semibold transition active:scale-95 ${mine === f.level ? FEEL_ON[f.level] : "bg-track text-muted"}`}
                >
                  {f.label}
                </button>
              ))}
            </div>
            {feelError && <p className="mt-2 text-sm text-warn">{feelError}</p>}
            <Link href="/review" className="mt-3 flex items-center text-[13px] font-medium text-muted transition-colors hover:text-accent active:text-ink">
              <span className="flex-1">{hint}</span>
              <ChevronRight size={16} />
            </Link>
          </div>
        </>
      )}
    </Card>
  );
}

function BloatRow({ entry }: { entry: BloatEntry }) {
  const r = entry.rating;
  const level = r ? LEVEL[bloatLevel(r.score)] : null;
  return (
    <li className="py-3 last:pb-0">
      <div className="flex items-center gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline gap-2">
            <h3 className="text-[15px] font-bold">{entry.label}</h3>
            <span className="num text-[13px] text-faint">{entry.time}</span>
          </div>
          <p className="truncate text-[13px] text-faint">{entry.title}</p>
        </div>
        {r && level && (
          <div className={`flex shrink-0 items-baseline gap-1.5 ${level.text}`}>
            <span className="num text-2xl font-extrabold leading-none">{r.score}</span>
            <span className="text-[13px] font-bold">{level.label}</span>
          </div>
        )}
      </div>
      {!r ? (
        <p className="mt-1.5 text-sm text-muted">这顿没估出来，过一会儿再打开首页试试。</p>
      ) : (
        <>
          <p className="mt-1.5 text-sm leading-relaxed text-muted">{r.note}</p>
          {r.triggers.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {r.triggers.map((t, i) => (
                <span key={i} className="rounded-full bg-track px-2.5 py-0.5 text-xs font-medium text-ink">
                  {t.food}
                  <span className="text-muted"> · {t.kind}</span>
                </span>
              ))}
            </div>
          )}
          {r.tip && <p className="mt-2 rounded-xl bg-tint px-3 py-2 text-sm leading-relaxed text-accent-deep">下次：{r.tip}</p>}
        </>
      )}
    </li>
  );
}
