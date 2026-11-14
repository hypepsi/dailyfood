"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Camera, Images, MessageCircleQuestion, Mic, Sparkles } from "lucide-react";
import { request } from "@/lib/client-api";
import { compressImage } from "@/lib/compress-image";
import type { FoodAskResult } from "@/services/food-ai";
import { BloatScore, TipBox, TriggerChips } from "./BloatParts";
import { Card } from "./Card";
import { VoiceOverlay } from "./VoiceOverlay";

/**
 * 吃之前问一下：打字、说一句、或者拍一张，AI 估热量和胀气值，程序算吃完今天还剩多少。
 * 只回答，不记录；照片也不保存。
 */
export function AskFoodCard() {
  const cameraInput = useRef<HTMLInputElement>(null);
  const albumInput = useRef<HTMLInputElement>(null);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<FoodAskResult | null>(null);
  /** 这次问的照片，显示在结果旁边 */
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [voice, setVoice] = useState(false);
  const closeVoice = useCallback(() => setVoice(false), []);

  useEffect(() => () => void (photoUrl && URL.revokeObjectURL(photoUrl)), [photoUrl]);

  /** 三种问法最后都走这里 */
  const send = useCallback(async (form: FormData, preview: string | null) => {
    const answer = await request<FoodAskResult>("POST", "/api/food/ask", form, 125_000);
    setResult(answer);
    setPhotoUrl(preview);
    if (answer.heard) setText(answer.heard);
  }, []);

  async function run(build: () => Promise<{ form: FormData; preview: string | null }>) {
    setBusy(true);
    setError("");
    try {
      const { form, preview } = await build();
      await send(form, preview);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const askText = () =>
    run(async () => {
      const form = new FormData();
      form.append("text", text);
      return { form, preview: null };
    });

  /** 拍完或选完就直接问；输入框里写了字的话一起带上（比如“只吃一半”） */
  function askPhoto(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    void run(async () => {
      const form = new FormData();
      form.append("image", await compressImage(file), "food.jpg");
      if (text.trim()) form.append("text", text);
      return { form, preview: URL.createObjectURL(file) };
    });
  }

  /** 说完直接问；失败时错误显示在录音浮层里，可以再说一次 */
  const askVoice = useCallback(
    async (audio: Blob) => {
      const form = new FormData();
      form.append("audio", audio, "speech");
      await send(form, null);
      setError("");
      setVoice(false);
    },
    [send],
  );

  const a = result?.answer;
  return (
    <Card icon={MessageCircleQuestion} title="吃之前问一下">
      <p className="text-[13px] leading-relaxed text-muted">想吃什么先问一声，看看热量多少、会不会胀气。打字、说一句、拍一张都行。只是问问，不会记到今天的饮食里。</p>
      <input
        className="field mt-3"
        maxLength={200}
        placeholder="比如：一杯珍珠奶茶"
        enterKeyHint="send"
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => e.key === "Enter" && !busy && text.trim() && askText()}
      />
      <div className="mt-2.5 grid grid-cols-3 gap-2.5">
        <button className="btn-secondary" onClick={() => setVoice(true)} disabled={busy}>
          <Mic size={16} className="text-accent" />
          语音
        </button>
        <button className="btn-secondary" onClick={() => cameraInput.current?.click()} disabled={busy}>
          <Camera size={16} className="text-accent" />
          拍照
        </button>
        <button className="btn-secondary" onClick={() => albumInput.current?.click()} disabled={busy}>
          <Images size={16} className="text-accent" />
          相册
        </button>
      </div>
      <input ref={cameraInput} type="file" accept="image/*" capture="environment" hidden onChange={askPhoto} />
      <input ref={albumInput} type="file" accept="image/*" hidden onChange={askPhoto} />
      {error && <p className="mt-2 text-sm text-warn">{error}</p>}
      <button className="btn-primary mt-2.5 w-full" onClick={askText} disabled={busy || !text.trim()}>
        <Sparkles size={18} className={busy ? "animate-pulse" : ""} />
        {busy ? "正在估算…" : "问问 AI"}
      </button>

      {a && result && (
        <div className="mt-4 border-t border-line pt-4">
          <div className="flex items-center gap-3">
            {photoUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={photoUrl} alt="" className="h-12 w-12 shrink-0 rounded-xl object-cover" />
            )}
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

      {voice && <VoiceOverlay title="说一下想吃什么" onRecorded={askVoice} onClose={closeVoice} />}
    </Card>
  );
}
