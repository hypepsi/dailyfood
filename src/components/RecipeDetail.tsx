"use client";

import { useState } from "react";
import { ChefHat, ListChecks, UtensilsCrossed } from "lucide-react";
import { componentNutrition, formatAmount, recipeBloatFoods, recipeNutrition, INGREDIENTS, type Recipe } from "@/lib/recipes";
import { Card, StatRow } from "./Card";
import { TipBox } from "./BloatParts";

/** 一个套餐的详情：营养、按人数算好的食材、一步步的做法 */
export function RecipeDetail({ recipe, initialPeople }: { recipe: Recipe; initialPeople: number }) {
  const [people, setPeople] = useState(initialPeople);
  const n = recipeNutrition(recipe);
  const bloat = recipeBloatFoods(recipe);

  return (
    <div className="space-y-3 lg:space-y-4">
      <Card icon={UtensilsCrossed} title="一人份">
        <p className="text-[15px] leading-relaxed">{recipe.why}</p>
        <div className="mt-2 flex flex-wrap gap-1.5">
          <span className="num rounded-full bg-tint px-2.5 py-0.5 text-xs font-bold text-accent">{recipe.minutes} 分钟</span>
          {recipe.tags.map((t) => (
            <span key={t} className="rounded-full bg-track px-2.5 py-0.5 text-xs font-medium text-ink">
              {t}
            </span>
          ))}
        </div>
        <StatRow
          stats={[
            { label: "热量", value: `${n.kcal}` },
            { label: "蛋白质", value: `${Math.round(n.proteinG)} g` },
            { label: "碳水", value: `${Math.round(n.carbsG)} g` },
            { label: "脂肪", value: `${Math.round(n.fatG)} g` },
          ]}
        />
        {bloat.length > 0 && <p className="mt-3 text-[13px] leading-relaxed text-caution">怕胀气留意：{bloat.join("、")}，量大时按 FODMAP 容易胀气。</p>}
      </Card>

      <Card icon={ListChecks} title="食材">
        <div className="flex gap-2">
          {[1, 2, 3].map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => setPeople(k)}
              className={`flex-1 rounded-full py-2 text-sm font-semibold transition active:scale-95 ${people === k ? "bg-tint text-accent ring-1 ring-accent" : "bg-track text-muted"}`}
            >
              {k} 人份
            </button>
          ))}
        </div>
        {recipe.components.map((c) => (
          <div key={c.name} className="mt-3 border-t border-line pt-3">
            <div className="flex items-baseline gap-2">
              <h3 className="flex-1 text-[15px] font-bold">{c.name}</h3>
              <span className="num text-[13px] text-muted">{Math.round(componentNutrition(c).kcal)} 卡 / 人</span>
            </div>
            <ul className="mt-1.5 space-y-1">
              {c.ingredients.map(([key, g, note]) => (
                <li key={key} className="flex items-baseline gap-3 text-sm">
                  <span className="flex-1">
                    {INGREDIENTS[key].name}
                    {note && <span className="text-muted">（{note}）</span>}
                  </span>
                  <span className="num shrink-0 text-muted">{formatAmount(key, g * people)}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
        <p className="mt-3 text-[13px] leading-relaxed text-muted">克数都是生重。“小勺”是 5 毫升的量勺，大约是白瓷汤勺的半勺。</p>
      </Card>

      <Card icon={ChefHat} title="做法">
        <ol className="space-y-3">
          {recipe.steps.map((s, i) => (
            <li key={i} className="flex gap-3">
              <span className="num flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-tint text-[13px] font-bold text-accent">{i + 1}</span>
              <p className="flex-1 text-[15px] leading-relaxed">{s}</p>
            </li>
          ))}
        </ol>
        {people > 1 && <p className="mt-3 text-[13px] text-muted">做 {people} 人份时，调料按上面的量放，煮、炒的时间稍微延长一点。</p>}
        {recipe.tips?.map((t) => (
          <TipBox key={t} label="小窍门">
            {t}
          </TipBox>
        ))}
      </Card>
    </div>
  );
}
