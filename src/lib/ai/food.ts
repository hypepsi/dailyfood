import { z } from "zod";
import type { User } from "@/db/schema";
import { BLOAT_KINDS } from "@/lib/bloat";
import { AppError, badRequest } from "@/lib/errors";
import { log } from "@/lib/logger";
import { callModel, type AiContent } from "./client";
import { FOOD_ASK, FOOD_CHECK } from "./prompts";

const TRIGGERS_SCHEMA = {
  type: "array",
  items: {
    type: "object",
    additionalProperties: false,
    required: ["food", "kind"],
    properties: { food: { type: "string" }, kind: { type: "string", enum: BLOAT_KINDS } },
  },
};

/* ---------- 吃之前问一下 ---------- */

const ASK_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["food", "portion", "kcal", "score", "triggers", "note", "tip"],
  properties: {
    food: { type: "string" },
    portion: { type: "string" },
    kcal: { type: "integer" },
    score: { type: "integer" },
    triggers: TRIGGERS_SCHEMA,
    note: { type: "string" },
    tip: { type: "string" },
  },
};

const askOutput = z.object({
  food: z.string(),
  portion: z.string(),
  kcal: z.number(),
  score: z.number(),
  triggers: z.array(z.object({ food: z.string(), kind: z.enum(BLOAT_KINDS) })),
  note: z.string(),
  tip: z.string(),
});

export type FoodAnswer = z.infer<typeof askOutput>;

/** 校验模型输出；food 为空表示用户问的不是吃的，返回 null */
export function normalizeFoodAnswer(raw: unknown): FoodAnswer | null {
  const p = askOutput.parse(raw);
  const food = p.food.trim().slice(0, 20);
  if (!food) return null;
  if (!Number.isFinite(p.kcal) || !Number.isFinite(p.score)) throw new Error("food answer has a non-numeric field");
  const note = p.note.trim().slice(0, 70);
  if (!note) throw new Error("food answer is missing a note");
  return {
    food,
    portion: p.portion.trim().slice(0, 30),
    kcal: Math.min(5000, Math.max(0, Math.round(p.kcal))),
    score: Math.min(10, Math.max(0, Math.round(p.score))),
    triggers: p.triggers
      .map((t) => ({ food: t.food.trim().slice(0, 12), kind: t.kind }))
      // 同一样东西属于两类时只留第一类，不重复列
      .filter((t, i, all) => t.food && all.findIndex((x) => x.food === t.food) === i)
      .slice(0, 3),
    note,
    tip: p.tip.trim().replace(/^下次[，,：:]?/, "").trim().slice(0, 70),
  };
}

/** 文字、照片至少给一样；照片只发给模型，不保存 */
export async function askAboutFood(user: User, question: { text?: string; image?: Buffer }): Promise<FoodAnswer> {
  const content: AiContent[] = [{ type: "input_text", text: question.text || "照片里的这个能吃吗？" }];
  if (question.image) content.push({ type: "input_image", image_url: `data:image/webp;base64,${question.image.toString("base64")}`, detail: "high" });
  const output = await callModel({
    user,
    kind: "ask",
    instructions: FOOD_ASK,
    input: [{ role: "user", content }],
    jsonSchema: { name: "food_answer", schema: ASK_SCHEMA },
    maxOutputTokens: 1500,
  });
  let answer: FoodAnswer | null;
  try {
    answer = normalizeFoodAnswer(JSON.parse(output));
  } catch (err) {
    log.error("food answer did not match schema", err);
    throw new AppError(502, "ai_failed", "AI 没答出来，请稍后再试");
  }
  if (!answer) throw badRequest("没看出来这是什么吃的，换个说法试试");
  return answer;
}

/* ---------- 常吃食物体检 ---------- */

export const FOOD_LEVELS = ["low", "medium", "high"] as const;
export type FoodLevel = (typeof FOOD_LEVELS)[number];

const CHECK_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["items"],
  properties: {
    items: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["name", "food", "level", "kind", "swap"],
        properties: {
          name: { type: "string" },
          food: { type: "string" },
          level: { type: "string", enum: FOOD_LEVELS },
          kind: { type: "string", enum: BLOAT_KINDS },
          swap: { type: "string" },
        },
      },
    },
  },
};

const checkOutput = z.object({
  items: z.array(z.object({ name: z.string(), food: z.string(), level: z.enum(FOOD_LEVELS), kind: z.enum(BLOAT_KINDS), swap: z.string() })),
});

/** 记录里的叫法 → AI 的判断 */
export type FoodVerdict = { food: string; level: FoodLevel; kind: (typeof BLOAT_KINDS)[number]; swap: string };
export type FoodVerdicts = Record<string, FoodVerdict>;

/** 校验模型输出：只留清单里确实有的叫法，长度截断 */
export function normalizeFoodCheck(raw: unknown, names: string[]): FoodVerdicts {
  const p = checkOutput.parse(raw);
  const known = new Set(names);
  const result: FoodVerdicts = {};
  for (const item of p.items) {
    const food = item.food.trim().slice(0, 12);
    if (!known.has(item.name) || !food) continue;
    result[item.name] = { food, level: item.level, kind: item.kind, swap: item.level === "low" ? "" : item.swap.trim().slice(0, 40) };
  }
  if (Object.keys(result).length === 0) throw new Error("food check returned nothing usable");
  return result;
}

export async function checkFrequentFoods(user: User, foods: { name: string; quantity: string }[]): Promise<FoodVerdicts> {
  const list = foods.map((f) => `- ${f.name}${f.quantity ? `（${f.quantity}）` : ""}`).join("\n");
  const output = await callModel({
    user,
    kind: "foodcheck",
    instructions: `${FOOD_CHECK}\n\n【常吃的食物】\n${list}`,
    input: [{ role: "user", content: "看看我常吃的这些食物容不容易胀气。" }],
    jsonSchema: { name: "food_check", schema: CHECK_SCHEMA },
    maxOutputTokens: 4000,
  });
  try {
    return normalizeFoodCheck(JSON.parse(output), foods.map((f) => f.name));
  } catch (err) {
    log.error("food check did not match schema", err);
    throw new AppError(502, "ai_failed", "AI 返回的结果不完整，请稍后再试");
  }
}
