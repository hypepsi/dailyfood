import { AskFoodCard } from "@/components/AskFoodCard";
import { BloatFindingsCard } from "@/components/BloatFindingsCard";
import { requireUser } from "@/lib/session";
import { localDate } from "@/lib/time";
import { getStoredBloatOverview } from "@/services/bloat";

/** AI 分析：吃之前问一下 → 哪些常吃的食物让我胀气 */
export default async function ReviewPage() {
  const user = await requireUser();

  return (
    <div className="space-y-3 lg:space-y-4">
      <h1 className="page-title flex h-11 items-center justify-center">AI 分析</h1>
      <AskFoodCard />
      <BloatFindingsCard initial={getStoredBloatOverview(user, localDate(Date.now(), user.timezone))} />
    </div>
  );
}
