import { z } from "zod";
import type { User } from "@/db/schema";
import { BLOAT_KINDS } from "@/lib/bloat";
import { AppError } from "@/lib/errors";
import { log } from "@/lib/logger";
import { callModel } from "./client";
import { BLOAT_RATING } from "./prompts";

const JSON_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["score", "triggers", "note", "tip"],
  properties: {
    score: { type: "integer" },
    triggers: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["food", "kind"],
        properties: { food: { type: "string" }, kind: { type: "string", enum: BLOAT_KINDS } },
      },
    },
    note: { type: "string" },
    tip: { type: "string" },
  },
};

const modelOutput = z.object({
  score: z.number(),
  triggers: z.array(z.object({ food: z.string(), kind: z.enum(BLOAT_KINDS) })),
  note: z.string(),
  tip: z.string(),
});

export type BloatRating = z.infer<typeof modelOutput>;

/** 校验模型输出：分数夹在 0~10 的整数，说明必须有，长度截断防止撑破卡片 */
export function normalizeBloat(raw: unknown): BloatRating {
  const p = modelOutput.parse(raw);
  if (!Number.isFinite(p.score)) throw new Error("bloat score is not a number");
  const score = Math.min(10, Math.max(0, Math.round(p.score)));
  const note = p.note.trim().slice(0, 60);
  // 卡片上已经写了“下次：”，去掉模型自己加的同样开头
  const tip = p.tip.trim().replace(/^下次[，,：:]?/, "").trim().slice(0, 70);
  const triggers = p.triggers
    .map((t) => ({ food: t.food.trim().slice(0, 12), kind: t.kind }))
    .filter((t) => t.food)
    .slice(0, 3);
  if (!note) throw new Error("bloat rating is missing a note");
  return { score, triggers, note, tip };
}

export async function writeBloatRating(user: User, data: string): Promise<BloatRating> {
  const output = await callModel({
    user,
    kind: "bloat",
    instructions: `${BLOAT_RATING}\n\n【这一顿】\n${data}`,
    input: [{ role: "user", content: "这一顿吃完容易胀气吗？" }],
    jsonSchema: { name: "bloat_rating", schema: JSON_SCHEMA },
    maxOutputTokens: 1500,
  });
  try {
    return normalizeBloat(JSON.parse(output));
  } catch (err) {
    log.error("bloat rating did not match schema", err);
    throw new AppError(502, "ai_failed", "AI 返回的胀气估算不完整，请稍后再试");
  }
}
