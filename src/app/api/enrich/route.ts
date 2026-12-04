import { profileHash } from "@/lib/ai/gemini";
import { handle, ok } from "@/lib/api";
import { crawlMany } from "@/lib/enrich/crawler";
import { getSettings, leadsByIds, saveEnrichment } from "@/lib/repo";

/** Body: { placeIds, force? }. Crawls websites in the background; poll the search to see results. */
export const POST = handle(async (req: Request) => {
  const body = (await req.json()) as { placeIds: string[]; force?: boolean };
  const leads = leadsByIds(body.placeIds ?? [], profileHash(getSettings().productProfile));
  const targets = leads.filter(
    (l) => l.website && (body.force || !l.enrichStatus || l.enrichStatus === "error"),
  );
  for (const l of leads) {
    if (!l.website && !l.enrichStatus) {
      saveEnrichment(l.id, { status: "skipped", emails: [], socials: {}, phones: [], error: "No website" });
    }
  }
  for (const t of targets) saveEnrichment(t.id, { status: "pending", emails: [], socials: {}, phones: [] });
  void crawlMany(
    targets.map((t) => ({ id: t.id, website: t.website! })),
    (id, e) => saveEnrichment(id, e),
  );
  return ok({ queued: targets.length, skipped: leads.length - targets.length });
});
