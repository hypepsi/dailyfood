import { api } from "@/lib/http";
import { localDate } from "@/lib/time";
import { getFoodCheck } from "@/services/food-ai";

export const maxDuration = 90;

/** 常吃食物体检；判断过期了这时候更新 */
export const GET = api({}, ({ user }) => getFoodCheck(user, localDate(Date.now(), user.timezone)));
