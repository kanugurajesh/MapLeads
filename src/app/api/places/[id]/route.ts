import { handle, ok } from "@/lib/api";
import { getPlaceDetails, savePlaceDetails } from "@/lib/repo";
import { googleClient } from "@/lib/search/jobs";

type Ctx = { params: Promise<{ id: string }> };

/** Cached details (no API call). */
export const GET = handle(async (_req: Request, ctx: Ctx) => {
  const { id } = await ctx.params;
  return ok({ details: getPlaceDetails(id) });
});

/** Fetch fresh details from Google (1 Place Details call). */
export const POST = handle(async (_req: Request, ctx: Ctx) => {
  const { id } = await ctx.params;
  const { place, details } = await googleClient().getDetails(id);
  savePlaceDetails(place, details);
  return ok({ place, details });
});
