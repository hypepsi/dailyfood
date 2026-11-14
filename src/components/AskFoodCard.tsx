"use client";

import { useState } from "react";
import { MessageCircleQuestion, Sparkles } from "lucide-react";
import { request } from "@/lib/client-api";
import type { FoodAskResult } from "@/services/food-ai";
import { BloatScore, TipBox, TriggerChips } from "./BloatParts";
import { Card } from "./Card";

/** 吃之前问一下：说一样想吃的东西，AI 估热量和胀气值，程序算吃完今天还剩多少。只回答，不记录 */
export function AskFoodCard() {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<FoodAskResult | null>(null);

  async function ask() {
    setBusy(true);
    setError("");
    try {
      setResult(await request<FoodAskResult>("POST", "/api/food/ask", { text }, 95_000));
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const a = result?.answer;
  return (
    <Card icon={MessageCircleQuestion} title="吃之前问一下">
      <p className="text-[13px] leading-relaxed text-muted">想吃什么先说一声，看看热量多少、会不会胀气。只是问问，不会记到今天的饮食里。</p>
      <input
        className="field mt-3"
        maxLength={200}
        placeholder="比如：一杯珍珠奶茶"
        enterKeyHint="send"
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => e.key === "Enter" && !busy && text.trim() && ask()}
      />
      {error && <p className="mt-2 text-sm text-warn">{error}</p>}
      <button className="btn-primary mt-3 w-full" onClick={ask} disabled={busy || !text.trim()}>
        <Sparkles size={18} className={busy ? "animate-pulse" : ""} />
        {busy ? "正在估算…" : "问问 AI"}
      </button>

      {a && result && (
        <div className="mt-4 border-t border-line pt-4">
          <div className="flex items-center gap-3">
            <div className="min-w-0 flex-1">
              <h3 className="truncate text-[15px] font-bold">{a.food}</h3>
              <p className="truncate text-[13px] text-faint">{a.portion}</p>
            </div>
            <BloatScore score={a.score} />
          </div>
          <p className="mt-1.5 text-sm leading-relaxed text-muted">{a.note}</p>
          <TriggerChips triggers={a.triggers} />
          {a.tip && <TipBox label="更好的选择">{a.tip}</TipBox>}
          <dl className="mt-3 flex border-t border-line pt-3">
            <div className="flex-1">
              <dt className="text-xs font-medium text-muted">热量</dt>
              <dd className="num mt-0.5 text-base font-bold">约 {a.kcal} kcal</dd>
            </div>
            <div className="flex-1">
              <dt className="text-xs font-medium text-muted">{result.kcalLeft >= 0 ? "吃完今天还剩" : "吃完今天会超"}</dt>
              <dd className={`num mt-0.5 text-base font-bold ${result.kcalLeft >= 0 ? "" : "text-danger"}`}>{Math.abs(result.kcalLeft)} kcal</dd>
            </div>
          </dl>
        </div>
      )}
    </Card>
  );
}
