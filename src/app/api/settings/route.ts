import { z } from "zod";
import { handle, ok } from "@/lib/api";
import { getSettings, saveSettings } from "@/lib/repo";

const Patch = z.object({
  productProfile: z.string().max(4000).optional(),
  defaultCountry: z.string().length(2).toUpperCase().optional(),
  defaultMaxRequests: z.number().int().min(1).max(2000).optional(),
  defaultMaxResults: z.number().int().min(1).max(5000).optional(),
});

export const GET = handle(async () => ok(getSettings()));

export const PUT = handle(async (req: Request) => {
  saveSettings(Patch.parse(await req.json()));
  return ok(getSettings());
});
