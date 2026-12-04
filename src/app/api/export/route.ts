import { profileHash } from "@/lib/ai/gemini";
import { fail, handle } from "@/lib/api";
import { leadsToCsv } from "@/lib/export/csv";
import { leadsToPdf } from "@/lib/export/pdf";
import { safeFilename, type ExportMeta } from "@/lib/export/rows";
import { leadsToXlsx } from "@/lib/export/xlsx";
import { filterFromParams, filterLeads } from "@/lib/filter";
import { getList, getSearch, getSettings, leadsForList, leadsForSearch } from "@/lib/repo";
import type { Lead } from "@/lib/types";

/**
 * GET /api/export?source=search|list&id=1&format=xlsx|pdf|csv[&ids=a,b][&q=..&hasPhone=1..]
 */
export const GET = handle(async (req: Request) => {
  const sp = new URL(req.url).searchParams;
  const source = sp.get("source");
  const id = Number(sp.get("id"));
  const format = sp.get("format") ?? "xlsx";
  const hash = profileHash(getSettings().productProfile);

  let leads: Lead[];
  let meta: ExportMeta;
  if (source === "search") {
    const s = getSearch(id);
    if (!s) return fail("Search not found", 404);
    leads = leadsForSearch(id, hash);
    meta = {
      title: s.query,
      subtitle: s.locationLabel ? `Area: ${s.locationLabel}` : undefined,
      criteria: criteria(s.spec),
    };
  } else if (source === "list") {
    const l = getList(id);
    if (!l) return fail("List not found", 404);
    leads = leadsForList(id, hash);
    meta = { title: `Lead list: ${l.name}` };
  } else {
    return fail("source must be 'search' or 'list'");
  }

  const ids = sp.get("ids");
  if (ids) {
    const set = new Set(ids.split(","));
    leads = leads.filter((l) => set.has(l.id));
  }
  leads = filterLeads(leads, filterFromParams(sp));

  const name = `${safeFilename(meta.title)}_${new Date().toISOString().slice(0, 10)}`;
  if (format === "csv") return file(leadsToCsv(leads), `${name}.csv`, "text/csv; charset=utf-8");
  if (format === "pdf") return file(leadsToPdf(leads, meta), `${name}.pdf`, "application/pdf");
  if (format === "xlsx")
    return file(
      await leadsToXlsx(leads, meta),
      `${name}.xlsx`,
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    );
  return fail("format must be xlsx, pdf or csv");
});

function file(body: string | Buffer, filename: string, type: string) {
  return new Response(typeof body === "string" ? body : new Uint8Array(body), {
    headers: {
      "Content-Type": type,
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}

function criteria(spec: { keyword: string; filters?: Record<string, unknown>; tier?: string }): string[] {
  const out = [`Keyword: ${spec.keyword}`];
  for (const [k, v] of Object.entries(spec.filters ?? {})) if (v) out.push(`${k}: ${v}`);
  return out;
}
