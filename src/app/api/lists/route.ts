import { z } from "zod";
import { handle, ok } from "@/lib/api";
import { addToList, createList, getLists } from "@/lib/repo";

export const GET = handle(async () => ok({ lists: getLists() }));

const Create = z.object({ name: z.string().trim().min(1).max(120), placeIds: z.array(z.string()).optional() });

export const POST = handle(async (req: Request) => {
  const body = Create.parse(await req.json());
  const id = createList(body.name);
  const added = body.placeIds?.length ? addToList(id, body.placeIds) : 0;
  return ok({ id, added });
});
