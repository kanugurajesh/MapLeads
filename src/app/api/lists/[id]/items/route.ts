import { z } from "zod";
import { handle, intParam, ok } from "@/lib/api";
import { addToList, removeFromList, updateListItem } from "@/lib/repo";
import { LEAD_STATUSES } from "@/lib/types";

type Ctx = { params: Promise<{ id: string }> };
const Ids = z.object({ placeIds: z.array(z.string()).min(1) });

export const POST = handle(async (req: Request, ctx: Ctx) => {
  const id = intParam((await ctx.params).id);
  const { placeIds } = Ids.parse(await req.json());
  return ok({ added: addToList(id, placeIds) });
});

export const PATCH = handle(async (req: Request, ctx: Ctx) => {
  const id = intParam((await ctx.params).id);
  const body = z
    .object({ placeId: z.string(), status: z.enum(LEAD_STATUSES).optional(), notes: z.string().max(5000).optional() })
    .parse(await req.json());
  updateListItem(id, body.placeId, body);
  return ok({ ok: true });
});

export const DELETE = handle(async (req: Request, ctx: Ctx) => {
  const id = intParam((await ctx.params).id);
  const { placeIds } = Ids.parse(await req.json());
  removeFromList(id, placeIds);
  return ok({ ok: true });
});
