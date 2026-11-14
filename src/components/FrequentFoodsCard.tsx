"use client";

import { useEffect, useState } from "react";
import { Apple } from "lucide-react";
import type { FoodCheck } from "@/services/food-ai";
import { BLOAT_STYLE } from "./BloatParts";
import { Card } from "./Card";

/** 常吃的食物：最近 30 天常吃的东西里，哪些容易胀气、可以换成什么。天数由程序数，判断由 AI 给 */
export function FrequentFoodsCard({ initial, windowDays }: { initial: FoodCheck; windowDays: number }) {
  const [check, setCheck] = useState(initial);
  const [loading, setLoading] = useState(initial.stale);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!initial.stale) return;
    let cancelled = false;
    fetch("/api/food/check")
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d: FoodCheck) => !cancelled && setCheck(d))
      .catch(() => !cancelled && setFailed(true))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [initial.stale]);

  const risky = check.foods.filter((f) => f.level !== "low");
  const fine = check.foods.filter((f) => f.level === "low");

  return (
    <Card icon={Apple} title="常吃的食物">
      <p className="text-[13px] leading-relaxed text-muted">最近 {windowDays} 天你常吃的东西，按 FODMAP 看哪些容易胀气</p>
      {check.foods.length === 0 ? (
        <p className={`mt-2 text-sm ${loading ? "animate-pulse font-medium" : "text-muted"}`}>
          {loading ? "正在看你常吃的食物…" : failed ? "这次没看出来，过一会儿再打开试试。" : "记录还不够多，多记几天再来看。"}
        </p>
      ) : (
        <>
          {risky.length === 0 ? (
            <p className="mt-2 text-sm font-medium">常吃的这些都问题不大。</p>
          ) : (
            <ul className="mt-1 divide-y divide-line">
              {risky.map((f) => {
                const style = BLOAT_STYLE[f.level];
                return (
                  <li key={f.food} className="py-2.5 last:pb-0">
                    <div className="flex items-baseline gap-3">
                      <span className="min-w-0 flex-1 truncate font-semibold">{f.food}</span>
                      <span className={`shrink-0 text-[13px] font-bold ${style.text}`}>{style.label}</span>
                    </div>
                    <p className="num text-[13px] text-muted">
                      吃了 {f.days} 天 · {f.kind}
                    </p>
                    {f.swap && <p className="mt-1 text-sm leading-relaxed text-accent-deep">可以：{f.swap}</p>}
                  </li>
                );
              })}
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
          {loading && <p className="mt-3 animate-pulse text-[13px] font-medium">正在更新…</p>}
        </>
      )}
    </Card>
  );
}
