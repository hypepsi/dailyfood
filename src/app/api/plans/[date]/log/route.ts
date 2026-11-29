import { api } from "@/lib/http";
import { logInput, logPlannedMeal } from "@/services/recipes";

/** 一键录入：把安排好的这一顿记成一顿已确认的饭 */
export const POST = api({ body: logInput }, ({ user, body, params }) => logPlannedMeal(user, params.date, body.slot));
