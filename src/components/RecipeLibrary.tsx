"use client";

import { useState } from "react";
import Link from "next/link";
import { BookOpen, ChevronRight } from "lucide-react";
import { RECIPES, RECIPE_KIND_LABELS, RECIPE_TAGS, recipeNutrition, type RecipeKind, type RecipeTag } from "@/lib/recipes";
import { Card } from "./Card";

const KINDS: RecipeKind[] = ["breakfast", "main", "snack"];

/** 食谱仓库：按早餐 / 正餐 / 加餐翻，可以按口味筛，点进去看做法 */
export function RecipeLibrary() {
  const [kind, setKind] = useState<RecipeKind>("main");
  const [tag, setTag] = useState<RecipeTag | null>(null);
  const list = RECIPES.filter((r) => r.kind === kind && (!tag || r.tags.includes(tag)));

  return (
    <Card icon={BookOpen} title="食谱仓库">
      <div className="flex gap-2">
        {KINDS.map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => setKind(k)}
            className={`flex-1 rounded-full py-2 text-sm font-semibold transition active:scale-95 ${kind === k ? "bg-accent text-white" : "bg-track text-muted"}`}
          >
            {RECIPE_KIND_LABELS[k]} {RECIPES.filter((r) => r.kind === k).length}
          </button>
        ))}
      </div>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {RECIPE_TAGS.map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTag(tag === t ? null : t)}
            className={`rounded-full px-2.5 py-1 text-xs font-semibold transition active:scale-95 ${tag === t ? "bg-tint text-accent ring-1 ring-accent" : "bg-track text-muted"}`}
          >
            {t}
          </button>
        ))}
      </div>

      {list.length === 0 ? (
        <p className="mt-3 text-sm text-muted">这一类里没有「{tag}」的，换一个看看。</p>
      ) : (
        <ul className="mt-2 divide-y divide-line">
          {list.map((r) => {
            const n = recipeNutrition(r);
            return (
              <li key={r.id}>
                <Link href={`/recipes/${r.id}`} className="flex items-center gap-3 py-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline gap-2">
                      <span className="flex-1 truncate text-[15px] font-bold">{r.name}</span>
                      <span className="num shrink-0 text-sm font-bold text-accent-deep">{n.kcal} 卡</span>
                    </div>
                    <p className="truncate text-[13px] text-muted">{r.why}</p>
                    <p className="num mt-0.5 text-xs text-faint">
                      蛋白质 {Math.round(n.proteinG)} g · {r.minutes} 分钟{r.tags.length ? ` · ${r.tags.join(" · ")}` : ""}
                    </p>
                  </div>
                  <ChevronRight size={18} className="shrink-0 text-faint" />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}
