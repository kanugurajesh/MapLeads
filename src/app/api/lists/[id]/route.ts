import { z } from "zod";
import { profileHash } from "@/lib/ai/gemini";
import { fail, handle, intParam, ok } from "@/lib/api";
import { deleteList, getList, getSettings, leadsForList, renameList } from "@/lib/repo";

type Ctx = { params: Promise<{ id: string }> };

export const GET = handle(async (_req: Request, ctx: Ctx) => {
  const id = intParam((await ctx.params).id);
  const list = getList(id);
  if (!list) return fail("List not found", 404);
  return ok({ list, leads: leadsForList(id, profileHash(getSettings().productProfile)) });
});

export const PATCH = handle(async (req: Request, ctx: Ctx) => {
  const id = intParam((await ctx.params).id);
  const { name } = z.object({ name: z.string().trim().min(1).max(120) }).parse(await req.json());
  renameList(id, name);
  return ok({ ok: true });
});

export const DELETE = handle(async (_req: Request, ctx: Ctx) => {
  deleteList(intParam((await ctx.params).id));
  return ok({ deleted: true });
});
