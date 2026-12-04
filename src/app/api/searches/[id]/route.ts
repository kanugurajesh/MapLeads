import { profileHash } from "@/lib/ai/gemini";
import { fail, handle, intParam, ok } from "@/lib/api";
import { deleteSearch, getSearch, getSettings, leadsForSearch } from "@/lib/repo";
import { activeJobIds, cancelSearch } from "@/lib/search/jobs";

type Ctx = { params: Promise<{ id: string }> };

export const GET = handle(async (_req: Request, ctx: Ctx) => {
  const id = intParam((await ctx.params).id);
  const search = getSearch(id);
  if (!search) return fail("Search not found", 404);
  const leads = leadsForSearch(id, profileHash(getSettings().productProfile));
  return ok({ search, leads, active: activeJobIds().includes(id) });
});

/** { action: "stop" } */
export const PATCH = handle(async (req: Request, ctx: Ctx) => {
  const id = intParam((await ctx.params).id);
  const body = (await req.json()) as { action?: string };
  if (body.action === "stop") return ok({ stopped: cancelSearch(id) });
  return fail("Unknown action");
});

export const DELETE = handle(async (_req: Request, ctx: Ctx) => {
  const id = intParam((await ctx.params).id);
  cancelSearch(id);
  deleteSearch(id);
  return ok({ deleted: true });
});
