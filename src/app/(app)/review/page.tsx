import { AskFoodCard } from "@/components/AskFoodCard";
import { BloatFindingsCard } from "@/components/BloatFindingsCard";
import { FrequentFoodsCard } from "@/components/FrequentFoodsCard";
import { requireUser } from "@/lib/session";
import { localDate } from "@/lib/time";
import { getBloatFindings } from "@/services/bloat";
import { FREQUENT_WINDOW_DAYS, getStoredFoodCheck } from "@/services/food-ai";

/** AI 分析：吃之前问一下 → 找自己的易胀气食物 → 常吃的食物里哪些容易胀气 */
export default async function ReviewPage() {
  const user = await requireUser();
  const today = localDate(Date.now(), user.timezone);

  return (
    <div className="space-y-3 lg:space-y-4">
      <h1 className="page-title flex h-11 items-center justify-center">AI 分析</h1>
      <AskFoodCard />
      <BloatFindingsCard findings={getBloatFindings(user, today)} />
      <FrequentFoodsCard initial={getStoredFoodCheck(user, today)} windowDays={FREQUENT_WINDOW_DAYS} />
    </div>
  );
}
