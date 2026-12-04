import { parseQuery } from "@/lib/ai/gemini";
import { fail, handle, ok } from "@/lib/api";
import { getSettings } from "@/lib/repo";
import { planSearch } from "@/lib/search/jobs";
import { SearchSpec } from "@/lib/types";

/**
 * Body: { text } (plain English, parsed with Gemini) or { spec } (structured form).
 * Returns the resolved spec plus a cost/coverage plan. Costs 1 geocoding call.
 */
export const POST = handle(async (req: Request) => {
  const body = (await req.json()) as { text?: string; spec?: unknown };
  const settings = getSettings();
  let input: unknown = body.spec;
  if (!input && body.text) input = await parseQuery(body.text, { country: settings.defaultCountry });
  if (!input) return fail("Provide a search description or a search form.");
  const raw = Object.fromEntries(
    Object.entries(input as Record<string, unknown>).filter(([, v]) => v !== undefined && v !== null),
  );
  const spec = SearchSpec.parse({
    maxRequests: settings.defaultMaxRequests,
    maxResults: settings.defaultMaxResults,
    ...raw,
  });
  const plan = await planSearch(spec);
  return ok({ spec, plan });
});
