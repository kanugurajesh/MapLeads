import { handle, ok } from "@/lib/api";
import { listSearches } from "@/lib/repo";
import { startSearch } from "@/lib/search/jobs";
import { SearchSpec } from "@/lib/types";

export const GET = handle(async () => ok({ searches: listSearches(100) }));

export const POST = handle(async (req: Request) => {
  const body = (await req.json()) as { query?: string; spec: unknown };
  const spec = SearchSpec.parse(body.spec);
  const query = body.query?.trim() || describeSpec(spec);
  const id = await startSearch(query, spec);
  return ok({ id });
});

function describeSpec(s: SearchSpec): string {
  const where = [s.location.text, s.location.pincode, s.location.country].filter(Boolean).join(", ");
  return where ? `${s.keyword} in ${where}` : s.keyword;
}
