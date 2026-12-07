import { AskFoodCard } from "@/components/AskFoodCard";
import { BloatFindingsCard } from "@/components/BloatFindingsCard";
import { PlanBoard } from "@/components/PlanBoard";
import { RecipeLibrary } from "@/components/RecipeLibrary";
import { BLOAT_ENABLED } from "@/lib/features";
import { requireUser } from "@/lib/session";
import { getStoredBloatOverview } from "@/services/bloat";
import { goalsForDate } from "@/services/profile";
import { getPlans } from "@/services/recipes";

/** 食谱：安排一天吃什么 → 购物清单 → 食谱仓库；下面是原来 AI 分析页的两个小工具 */
export default async function RecipesPage() {
  const user = await requireUser();
  const { today, days } = getPlans(user);
  const targets = Object.fromEntries(days.map((d) => [d.date, goalsForDate(user, d.date).calorieTarget]));

  return (
    <div className="space-y-3 lg:space-y-4">
      <h1 className="page-title flex h-11 items-center justify-center">食谱</h1>
      <PlanBoard today={today} days={days} targets={targets} />
      <RecipeLibrary />
      <h2 className="px-1 pt-3 text-[13px] font-bold text-muted">AI 小帮手</h2>
      <AskFoodCard />
      {BLOAT_ENABLED && (
        <div id="bloat" className="scroll-mt-4">
          <BloatFindingsCard initial={getStoredBloatOverview(user, today)} />
        </div>
      )}
    </div>
  );
}
