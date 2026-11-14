"use client";

import { useEffect, useState } from "react";
import { Wind } from "lucide-react";
import { FINDINGS_MIN_DAYS } from "@/lib/bloat";
import type { BloatOverview, SuspectFood } from "@/services/bloat";
import { BLOAT_STYLE } from "./BloatParts";
import { BigStat, Card, ProgressBar } from "./Card";

/** 右边的结论：有实际对照结果就用实际的，没有就用 AI 按 FODMAP 的估计 */
function verdictOf(f: SuspectFood): { label: string; tone: string } {
  const v = f.finding?.verdict;
  if (v === "suspect") return { label: "嫌疑大", tone: "text-danger" };
  if (v === "fine") return { label: "不像是它", tone: "text-accent" };
  if (v === "daily") return { label: "天天吃，没法比", tone: "text-caution" };
  return { label: `估计${BLOAT_STYLE[f.level].label}`, tone: BLOAT_STYLE[f.level].text };
}

function FoodRow({ f }: { f: SuspectFood }) {
  const verdict = verdictOf(f);
  const x = f.finding;
  return (
    <li className="py-2.5 last:pb-0">
      <div className="flex items-baseline gap-3">
        <span className="min-w-0 flex-1 truncate font-semibold">{f.food}</span>
        <span className={`shrink-0 text-[13px] font-bold ${verdict.tone}`}>{verdict.label}</span>
      </div>
      <p className="num text-[13px] text-muted">
        {x
          ? `吃了 ${x.eaten} 天，胀 ${x.eatenBloated} 天${x.notEaten > 0 ? ` · 没吃 ${x.notEaten} 天，胀 ${x.notEatenBloated} 天` : ""}`
          : `吃了 ${f.days} 天${f.level === "low" ? "" : ` · ${f.kind}`}`}
      </p>
      {f.swap && x?.verdict !== "fine" && <p className="mt-1 text-sm leading-relaxed text-accent-deep">可以：{f.swap}</p>}
    </li>
  );
}

/**
 * 胀气元凶：一份清单说清楚哪些常吃的食物让你胀气。
 * 没满 7 天时只有 AI 按 FODMAP 的估计；满了以后，每样食物换成你实际对照出来的结果。
 */
export function BloatFindingsCard({ initial }: { initial: BloatOverview }) {
  const [data, setData] = useState(initial);
  const [loading, setLoading] = useState(initial.stale);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!initial.stale) return;
    let cancelled = false;
    fetch("/api/bloat/overview")
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d: BloatOverview) => !cancelled && setData(d))
      .catch(() => !cancelled && setFailed(true))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [initial.stale]);

  const { findings, foods } = data;
  // 要留意的：AI 估计容易胀的，加上实际对照出嫌疑的；其余的收进“放心吃”
  const watch = foods.filter((f) => f.level !== "low" || f.finding?.verdict === "suspect");
  const fine = foods.filter((f) => !watch.includes(f));

  return (
    <Card icon={Wind} title="胀气元凶">
      {findings.ready ? (
        <>
          <BigStat label="胀气的日子" value={`${findings.bloatedDays}`} unit={`/ ${findings.days} 天`} tone={findings.bloatedDays === 0 ? "accent" : "caution"} />
          {findings.suggestion && <p className="mt-3 rounded-2xl bg-tint px-4 py-3 text-sm font-medium leading-relaxed text-accent-deep">{findings.suggestion}</p>}
        </>
      ) : (
        <>
          <BigStat label="已对照" value={`${findings.days}`} unit={`/ ${FINDINGS_MIN_DAYS} 天`} />
          <ProgressBar value={findings.days} max={FINDINGS_MIN_DAYS} />
          <p className="mt-3 text-[13px] leading-relaxed text-muted">
            下面先按 FODMAP 估一下你最近 {data.windowDays} 天常吃的东西。每天在首页「胀气」卡片上点一下胀不胀，满 {FINDINGS_MIN_DAYS} 天后，这里会换成你实际吃了胀不胀的结果。
          </p>
        </>
      )}

      {foods.length === 0 ? (
        <p className={`mt-3 text-sm ${loading ? "animate-pulse font-medium" : "text-muted"}`}>
          {loading ? "正在看你常吃的食物…" : failed ? "这次没看出来，过一会儿再打开试试。" : "记录还不够多，多记几天再来看。"}
        </p>
      ) : (
        <>
          {watch.length > 0 && (
            <ul className="mt-3 divide-y divide-line border-t border-line">
              {watch.map((f) => (
                <FoodRow key={f.food} f={f} />
              ))}
            </ul>
          )}
          {fine.length > 0 && (
            <div className="mt-4">
              <h3 className="text-[13px] font-bold text-muted">放心吃</h3>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {fine.map((f) => (
                  <span key={f.food} className="rounded-full bg-track px-2.5 py-0.5 text-xs font-medium text-ink">
                    {f.food}
                    <span className="num text-muted"> · {f.days} 天</span>
                  </span>
                ))}
              </div>
            </div>
          )}
          {findings.ready && <p className="mt-3 text-[13px] leading-relaxed text-muted">天数越多越准。现在的结论只是线索，停几天再吃回来试一次，最能确认。</p>}
          {loading && <p className="mt-3 animate-pulse text-[13px] font-medium">正在更新…</p>}
        </>
      )}
    </Card>
  );
}
