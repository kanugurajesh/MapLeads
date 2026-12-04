import pLimit from "p-limit";
import { geminiJson, profileHash, scoreLeads } from "@/lib/ai/gemini";
import { fail, handle, ok } from "@/lib/api";
import { getSettings, leadsByIds, saveInsight } from "@/lib/repo";

const BATCH = 15;
const MAX_LEADS = 300;

/** Body: { placeIds }. Scores leads against the product profile with Gemini. */
export const POST = handle(async (req: Request) => {
  const body = (await req.json()) as { placeIds: string[] };
  const settings = getSettings();
  if (!settings.productProfile.trim()) {
    return fail("Describe what you sell in Settings first, so the AI can score leads for your offering.");
  }
  const hash = profileHash(settings.productProfile);
  const leads = leadsByIds((body.placeIds ?? []).slice(0, MAX_LEADS), hash).filter((l) => l.aiScore == null);
  const gen = geminiJson();
  const limit = pLimit(3);
  let scored = 0;
  const batches: (typeof leads)[] = [];
  for (let i = 0; i < leads.length; i += BATCH) batches.push(leads.slice(i, i + BATCH));
  await Promise.all(
    batches.map((b) =>
      limit(async () => {
        const res = await scoreLeads(b, settings.productProfile, gen);
        for (const [id, ins] of res) {
          saveInsight(id, hash, ins);
          scored++;
        }
      }),
    ),
  );
  return ok({ scored, requested: leads.length, capped: (body.placeIds ?? []).length > MAX_LEADS });
});
