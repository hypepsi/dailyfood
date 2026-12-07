import { api } from "@/lib/http";
import { BLOAT_ENABLED } from "@/lib/features";
import { log } from "@/lib/logger";
import { bloatFeelInput, getBloatRatings, setBloatFeel } from "@/services/bloat";

/** 记下（或取消）某一天实际胀不胀 */
export const PUT = api({ body: bloatFeelInput }, ({ user, body }) => {
  setBloatFeel(user, body);
  // 补记过去某天时，那天的饭可能还没估过分；在后台补上，找元凶时才对得上
  if (BLOAT_ENABLED && body.level !== null) void getBloatRatings(user, body.date).catch((err) => log.error("bloat backfill failed", err));
});
