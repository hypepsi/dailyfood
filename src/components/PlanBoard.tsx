"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CalendarDays, Check, ChevronRight, RefreshCw, ShoppingBasket, Sparkles, X } from "lucide-react";
import type { MealType } from "@/db/schema";
import { request } from "@/lib/client-api";
import {
  EMPTY_PLAN,
  MAX_PEOPLE,
  PLAN_SLOTS,
  autoFill,
  dayTarget,
  getRecipe,
  planNutrition,
  recipeNutrition,
  recipesForSlot,
  shoppingList,
  slotLabel,
  type DayPlan,
  type Recipe,
} from "@/lib/recipes";
import { addDays } from "@/lib/time";
import { BigStat, Card, ProgressBar } from "./Card";

type Props = {
  today: string;
  days: { date: string; plan: DayPlan }[];
  /** 每天的目标热量（训练日 / 休息日在这个基础上加减） */
  targets: Record<string, number>;
};

const WEEKDAYS = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"];

function dayName(date: string, today: string): string {
  const near: Record<string, string> = {
    [addDays(today, -2)]: "前天",
    [addDays(today, -1)]: "昨天",
    [today]: "今天",
    [addDays(today, 1)]: "明天",
    [addDays(today, 2)]: "后天",
  };
  return near[date] ?? WEEKDAYS[new Date(`${date}T00:00:00Z`).getUTCDay()];
}
const monthDay = (date: string) => `${Number(date.slice(5, 7))}/${Number(date.slice(8))}`;

/** 保存时发给后端的样子：只要套餐和人数 */
const toInput = (plan: DayPlan) => ({
  training: plan.training,
  meals: Object.fromEntries(PLAN_SLOTS.map((s) => [s, plan.meals[s] ? { recipeId: plan.meals[s]!.recipeId, people: plan.meals[s]!.people } : null])),
});

/**
 * 食谱页上半部分：选一天 → 训练日还是休息日 → 四顿各选一个套餐（或者让程序配齐）→ 一键录入；
 * 下面跟着这几天要买的东西。
 */
export function PlanBoard({ today, days, targets }: Props) {
  const router = useRouter();
  const [plans, setPlans] = useState<Record<string, DayPlan>>(() => Object.fromEntries(days.map((d) => [d.date, d.plan])));
  const [date, setDate] = useState(today);
  const [picking, setPicking] = useState<MealType | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [shopRange, setShopRange] = useState<"day" | "ahead">("day");

  const plan = plans[date] ?? EMPTY_PLAN;
  const target = dayTarget(targets[date], plan.training);
  const total = planNutrition(plan);
  const filled = PLAN_SLOTS.filter((s) => plan.meals[s]);
  const canLog = date <= today;

  async function save(next: DayPlan) {
    const before = plan;
    setPlans((p) => ({ ...p, [date]: next }));
    setError("");
    try {
      const res = await request<{ plan: DayPlan }>("PUT", `/api/plans/${date}`, toInput(next));
      setPlans((p) => ({ ...p, [date]: res.plan }));
    } catch (err) {
      setPlans((p) => ({ ...p, [date]: before }));
      setError((err as Error).message);
    }
  }

  const setPick = (slot: MealType, recipeId: string | null) => {
    const meals = { ...plan.meals };
    if (recipeId)
      meals[slot] = {
        recipeId,
        people: plan.meals[slot]?.people ?? lastPeople(plan),
      };
    else delete meals[slot];
    setPicking(null);
    void save({ ...plan, meals });
  };

  const setPeople = (slot: MealType, people: number) =>
    void save({
      ...plan,
      meals: { ...plan.meals, [slot]: { ...plan.meals[slot]!, people } },
    });

  async function logMeal(slot: MealType) {
    setBusy(slot);
    setError("");
    try {
      const res = await request<{ plan: DayPlan }>("POST", `/api/plans/${date}/log`, { slot });
      setPlans((p) => ({ ...p, [date]: res.plan }));
      router.refresh();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(null);
    }
  }

  // 购物清单：已经录入（吃过）的不用再买
  const shopDates =
    shopRange === "day"
      ? [date]
      : Object.keys(plans)
          .filter((d) => d >= date)
          .sort();
  const shopPicks = shopDates.flatMap((d) => Object.values(plans[d]?.meals ?? {}).filter((p) => p && !p.mealId)) as { recipeId: string; people: number }[];
  const shop = shoppingList(shopPicks);
  const shopDays = shopDates.filter((d) => Object.values(plans[d]?.meals ?? {}).some((p) => p && !p.mealId));

  const diff = total.kcal - target;

  return (
    <>
      <Card icon={CalendarDays} title="安排一天">
        {/* 选哪一天 */}
        <div data-no-pull className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 lg:-mx-6 lg:px-6">
          {Object.keys(plans)
            .sort()
            .map((d) => {
              const on = d === date;
              const has = Object.keys(plans[d].meals).length > 0;
              return (
                <button
                  key={d}
                  type="button"
                  onClick={() => setDate(d)}
                  className={`relative flex shrink-0 flex-col items-center rounded-2xl px-3.5 py-1.5 transition active:scale-95 ${on ? "bg-accent text-white" : "bg-track text-muted"}`}
                >
                  <span className="text-sm font-bold">{dayName(d, today)}</span>
                  <span className={`num text-[11px] ${on ? "text-white/80" : "text-faint"}`}>{monthDay(d)}</span>
                  {has && !on && <span className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-accent" />}
                </button>
              );
            })}
        </div>

        {/* 训练日多吃一点，休息日少吃一点 */}
        <div className="mt-3 flex gap-2">
          {[
            { on: true, label: "训练日" },
            { on: false, label: "休息日" },
          ].map((o) => (
            <button
              key={o.label}
              type="button"
              aria-pressed={plan.training === o.on}
              onClick={() => plan.training !== o.on && save({ ...plan, training: o.on })}
              className={`flex-1 rounded-full py-2.5 text-sm font-semibold transition active:scale-95 ${plan.training === o.on ? "bg-tint text-accent ring-1 ring-accent" : "bg-track text-muted"}`}
            >
              {o.label} · {dayTarget(targets[date], o.on)} 卡
            </button>
          ))}
        </div>

        <div className="mt-4">
          <BigStat
            label="这一天一人份合计"
            value={total.kcal.toLocaleString("en-US")}
            unit={`/ ${target} kcal`}
            tone={filled.length === PLAN_SLOTS.length && diff > 100 ? "caution" : "accent"}
            sub={`蛋白质 ${Math.round(total.proteinG)} g`}
          />
          <ProgressBar value={total.kcal} max={target} tone={total.kcal > target + 100 ? "caution" : "accent"} />
          {filled.length === PLAN_SLOTS.length && Math.abs(diff) > 80 && (
            <p className="mt-2 text-[13px] text-muted">
              {diff < 0 ? `还差 ${-diff} 卡，可以加一小碗米饭（约 175 卡）或者换个大一点的套餐。` : `多了 ${diff} 卡，主食少吃几口，或者换个小一点的套餐。`}
            </p>
          )}
        </div>

        <ul className="mt-3 divide-y divide-line border-t border-line">
          {PLAN_SLOTS.map((slot) => {
            const pick = plan.meals[slot];
            const r = pick ? getRecipe(pick.recipeId) : null;
            const n = r ? recipeNutrition(r) : null;
            return (
              <li key={slot} className="py-3">
                <div className="flex items-center gap-3">
                  <span className="w-9 shrink-0 text-[13px] font-bold text-accent">{slotLabel(slot)}</span>
                  {r && n ? (
                    <Link href={`/recipes/${r.id}?people=${pick!.people}`} className="min-w-0 flex-1">
                      <span className="block truncate text-[15px] font-bold">{r.name}</span>
                      <span className="num text-[13px] text-muted">
                        {n.kcal} 卡 · 蛋白质 {Math.round(n.proteinG)} g · {r.minutes} 分钟
                      </span>
                    </Link>
                  ) : (
                    <button type="button" onClick={() => setPicking(slot)} className="flex-1 text-left text-sm text-faint">
                      还没选，点这里挑一个
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setPicking(slot)}
                    aria-label={`换${slotLabel(slot)}`}
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-track text-muted transition active:scale-90"
                  >
                    <RefreshCw size={16} />
                  </button>
                </div>
                {pick && (
                  <div className="mt-2 flex items-center gap-2 pl-12">
                    {pick.mealId ? (
                      <span className="text-[13px] text-muted">{pick.people === 1 ? "一个人吃" : `${pick.people} 个人吃`}</span>
                    ) : (
                      <div className="flex gap-1">
                        {[1, 2].map((n) => (
                          <button
                            key={n}
                            type="button"
                            onClick={() => pick.people !== n && setPeople(slot, n)}
                            className={`rounded-full px-3 py-1 text-[13px] font-semibold transition active:scale-95 ${pick.people === n ? "bg-tint text-accent ring-1 ring-accent" : "bg-track text-muted"}`}
                          >
                            {n === 1 ? "一个人吃" : "两个人吃"}
                          </button>
                        ))}
                      </div>
                    )}
                    <span className="flex-1" />
                    {pick.mealId ? (
                      <Link href={`/meal/${pick.mealId}`} className="flex items-center gap-1 text-[13px] font-semibold text-accent">
                        <Check size={15} /> 已录入
                      </Link>
                    ) : canLog ? (
                      <button
                        type="button"
                        disabled={busy !== null}
                        onClick={() => logMeal(slot)}
                        className="rounded-full bg-accent px-3.5 py-1.5 text-[13px] font-bold text-white transition active:scale-95 disabled:opacity-50"
                      >
                        {busy === slot ? "录入中…" : "吃了，一键录入"}
                      </button>
                    ) : null}
                  </div>
                )}
              </li>
            );
          })}
        </ul>

        {error && <p className="mt-2 text-sm text-warn">{error}</p>}

        <div className="mt-3 flex gap-2">
          {filled.length < PLAN_SLOTS.length && (
            <button type="button" className="btn-primary flex-1 py-3 text-[15px]" onClick={() => save(autoFill(plan, target))}>
              <Sparkles size={17} /> 帮我配齐{filled.length ? "剩下的" : "一天"}
            </button>
          )}
          {filled.length > 0 && !Object.values(plan.meals).some((p) => p?.mealId) && (
            <button type="button" className="btn-secondary" onClick={() => save({ ...plan, meals: {} })}>
              清空
            </button>
          )}
        </div>
        <p className="mt-3 text-[13px] leading-relaxed text-muted">
          两个人吃时，做菜和买菜都按两人份算，录入后统计里还是一人份。录入的份量和实际吃的不一样，点「已录入」进去改。
        </p>
      </Card>

      <Card icon={ShoppingBasket} title="购物清单">
        <div className="flex gap-2">
          {[
            { key: "day" as const, label: `${dayName(date, today)}一天` },
            {
              key: "ahead" as const,
              label: `${dayName(date, today)}起已安排的`,
            },
          ].map((o) => (
            <button
              key={o.key}
              type="button"
              onClick={() => setShopRange(o.key)}
              className={`flex-1 rounded-full py-2 text-sm font-semibold transition active:scale-95 ${shopRange === o.key ? "bg-tint text-accent ring-1 ring-accent" : "bg-track text-muted"}`}
            >
              {o.label}
            </button>
          ))}
        </div>
        {shop.length === 0 ? (
          <p className="mt-3 text-sm text-muted">{shopRange === "day" ? "这一天还没安排，或者都已经录入了。" : "这几天还没安排要做的饭。"}</p>
        ) : (
          <>
            <p className="mt-3 text-[13px] text-muted">{shopDays.map((d) => dayName(d, today)).join("、")}，按人数算好了</p>
            {shop.map((sec) =>
              sec.group === "调料干货" ? (
                <details key={sec.group} className="mt-3 border-t border-line pt-3">
                  <summary className="cursor-pointer text-[13px] font-bold text-muted">调料干货（家里一般有，缺什么补什么）</summary>
                  <ShopItems items={sec.items} />
                </details>
              ) : (
                <div key={sec.group} className="mt-3 border-t border-line pt-3">
                  <h3 className="text-[13px] font-bold text-muted">{sec.group}</h3>
                  <ShopItems items={sec.items} />
                </div>
              ),
            )}
          </>
        )}
      </Card>

      {picking && (
        <RecipePicker
          slot={picking}
          current={plan.meals[picking]?.recipeId ?? null}
          budget={target - total.kcal + (plan.meals[picking] ? recipeNutrition(getRecipe(plan.meals[picking]!.recipeId)!).kcal : 0)}
          emptyLeft={PLAN_SLOTS.filter((s) => s !== picking && !plan.meals[s]).length}
          onPick={(id) => setPick(picking, id)}
          onClose={() => setPicking(null)}
        />
      )}
    </>
  );
}

/** 新选的一顿默认和这天其他几顿同样的人数 */
const lastPeople = (plan: DayPlan) => Math.min(MAX_PEOPLE, Object.values(plan.meals)[0]?.people ?? 1);

function ShopItems({ items }: { items: { key: string; name: string; text: string }[] }) {
  return (
    <ul className="mt-1.5 space-y-1">
      {items.map((i) => (
        <li key={i.key} className="flex items-baseline gap-3 text-sm">
          <span className="flex-1">{i.name}</span>
          <span className="num shrink-0 text-muted">{i.text}</span>
        </li>
      ))}
    </ul>
  );
}

/** 从底部弹出的选择列表：这一顿能选的套餐，标出热量刚好的 */
function RecipePicker({
  slot,
  current,
  budget,
  emptyLeft,
  onPick,
  onClose,
}: {
  slot: MealType;
  current: string | null;
  /** 这一顿还能吃多少卡（目标减去其他几顿已选的） */
  budget: number;
  /** 除了这一顿，还有几顿没选 */
  emptyLeft: number;
  onPick: (id: string | null) => void;
  onClose: () => void;
}) {
  // 其他几顿都选好了，才能说这一顿“刚好”是多少；这时按离刚好的远近排
  const fit = emptyLeft === 0 ? budget : null;
  const options: { r: Recipe; kcal: number; protein: number }[] = recipesForSlot(slot).map((r) => {
    const n = recipeNutrition(r);
    return { r, kcal: n.kcal, protein: Math.round(n.proteinG) };
  });
  if (fit !== null) options.sort((a, b) => Math.abs(a.kcal - fit) - Math.abs(b.kcal - fit));

  return (
    <div data-no-pull className="fixed inset-0 z-50 flex items-end justify-center bg-black/40" onClick={onClose}>
      <div
        className="flex max-h-[85vh] w-full max-w-md flex-col rounded-t-3xl bg-card pb-[env(safe-area-inset-bottom)] lg:max-w-lg"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="flex items-center gap-2 border-b border-line px-4 py-3">
          <div className="flex-1">
            <h2 className="text-[17px] font-bold">选{slotLabel(slot)}</h2>
            {fit !== null && <p className="num text-[13px] text-muted">这一顿 {Math.max(0, fit)} 卡左右，一天刚好</p>}
          </div>
          <button type="button" onClick={onClose} aria-label="关闭" className="flex h-9 w-9 items-center justify-center rounded-full bg-track text-muted">
            <X size={18} />
          </button>
        </header>
        <ul className="divide-y divide-line overflow-y-auto px-4">
          {options.map(({ r, kcal, protein }) => {
            const good = fit !== null && Math.abs(kcal - fit) <= 60;
            return (
              <li key={r.id} className="py-3">
                <button type="button" onClick={() => onPick(r.id)} className="w-full text-left">
                  <div className="flex items-baseline gap-2">
                    <span className={`flex-1 text-[15px] font-bold ${r.id === current ? "text-accent" : ""}`}>
                      {r.name}
                      {r.id === current && " ✓"}
                    </span>
                    <span className={`num shrink-0 text-sm font-bold ${good ? "text-accent" : "text-muted"}`}>{kcal} 卡</span>
                  </div>
                  <p className="mt-0.5 text-[13px] leading-relaxed text-muted">{r.why}</p>
                  <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                    {good && <span className="rounded-full bg-tint px-2 py-0.5 text-xs font-bold text-accent">热量刚好</span>}
                    {r.tags.map((t) => (
                      <span key={t} className="rounded-full bg-track px-2 py-0.5 text-xs font-medium text-ink">
                        {t}
                      </span>
                    ))}
                    <span className="num text-xs text-faint">
                      蛋白质 {protein} g · {r.minutes} 分钟
                    </span>
                  </div>
                </button>
                <Link href={`/recipes/${r.id}`} className="mt-1 inline-flex items-center text-[13px] font-medium text-muted hover:text-accent">
                  看做法 <ChevronRight size={14} />
                </Link>
              </li>
            );
          })}
        </ul>
        {current && (
          <div className="border-t border-line p-3">
            <button type="button" className="btn-secondary w-full" onClick={() => onPick(null)}>
              这一顿不吃 / 自己安排
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
