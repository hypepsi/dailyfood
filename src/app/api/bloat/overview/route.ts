import { api } from "@/lib/http";
import { localDate } from "@/lib/time";
import { getBloatOverview } from "@/services/bloat";

export const maxDuration = 90;

/** 胀气元凶：常吃的食物 + AI 的估计 + 实际对照；AI 的估计过期了这时候更新 */
export const GET = api({}, ({ user }) => getBloatOverview(user, localDate(Date.now(), user.timezone)));
