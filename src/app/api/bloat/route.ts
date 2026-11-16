import { api } from "@/lib/http";
import { isDateString, localParts } from "@/lib/time";
import { getBloatRatings } from "@/services/bloat";

export const maxDuration = 90;

/**
 * 每顿饭的胀气估算。
 * 今天：还没估过的、改过的，这时候估。
 * 过去某天（?date=）：只重估以前估过、后来又改了的饭，不把老记录全估一遍。
 */
export const GET = api({}, async ({ user, req }) => {
  const today = localParts(Date.now(), user.timezone).date;
  const asked = req.nextUrl.searchParams.get("date");
  const date = asked && isDateString(asked) && asked < today ? asked : today;
  const entries = await getBloatRatings(user, date, { onlyRated: date !== today });
  return { entries };
});
