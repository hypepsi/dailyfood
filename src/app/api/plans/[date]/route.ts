import { api } from "@/lib/http";
import { planInput, savePlan } from "@/services/recipes";

/** 保存某天的食谱安排：训练日还是休息日、每顿选了哪个套餐、几个人吃 */
export const PUT = api({ body: planInput }, ({ user, body, params }) => ({ plan: savePlan(user, params.date, body) }));
