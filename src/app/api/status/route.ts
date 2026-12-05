import { hasGeminiKey } from "@/lib/ai/gemini";
import { handle, ok } from "@/lib/api";
import { isDemoDeployment } from "@/lib/demo";
import { SKU_INFO } from "@/lib/google/fields";
import { getSettings, usageThisMonth } from "@/lib/repo";
import { cleanupOrphans, hasGoogleKey } from "@/lib/search/jobs";

export const GET = handle(async () => {
  cleanupOrphans();
  const usage = usageThisMonth();
  return ok({
    demo: isDemoDeployment(),
    google: hasGoogleKey(),
    gemini: hasGeminiKey(),
    geminiModel: process.env.GEMINI_MODEL || null,
    settings: getSettings(),
    usage: Object.entries(SKU_INFO).map(([sku, info]) => ({
      sku,
      label: info.label,
      used: usage[sku] ?? 0,
      free: info.freePerMonth,
      usdPer1000: info.usdPer1000,
    })),
  });
});
