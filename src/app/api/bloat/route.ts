import { api } from "@/lib/http";
import { localParts } from "@/lib/time";
import { getBloatRatings } from "@/services/bloat";

export const maxDuration = 90;

/** 今天每顿饭的胀气估算；还没估过的这时候估 */
export const GET = api({}, async ({ user }) => {
  const entries = await getBloatRatings(user, localParts(Date.now(), user.timezone).date);
  return { entries };
});
