import ExcelJS from "exceljs";
import { leadStats } from "../filter";
import type { Lead } from "../types";
import { EXPORT_COLUMNS, type ExportMeta } from "./rows";

const ACCENT = "FF1F4E79";

export async function leadsToXlsx(leads: Lead[], meta: ExportMeta): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = "MapLeads";
  wb.created = new Date();

  /* Leads sheet */
  const ws = wb.addWorksheet("Leads", { views: [{ state: "frozen", xSplit: 1, ySplit: 1 }] });
  ws.columns = EXPORT_COLUMNS.map((c) => ({ header: c.header, key: c.key, width: c.width }));
  const header = ws.getRow(1);
  header.font = { bold: true, color: { argb: "FFFFFFFF" } };
  header.fill = { type: "pattern", pattern: "solid", fgColor: { argb: ACCENT } };
  header.alignment = { vertical: "middle" };
  header.height = 22;

  for (const l of leads) {
    const values: Record<string, unknown> = {};
    for (const c of EXPORT_COLUMNS) {
      const v = c.value(l);
      if (c.link && typeof v === "string" && /^https?:\/\//.test(v)) {
        values[c.key] = { text: c.key === "website" ? v.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "") : "Open", hyperlink: v };
      } else {
        values[c.key] = v ?? "";
      }
    }
    const row = ws.addRow(values);
    EXPORT_COLUMNS.forEach((c, i) => {
      if (c.link) row.getCell(i + 1).font = { color: { argb: "FF0563C1" }, underline: true };
    });
  }
  ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: EXPORT_COLUMNS.length } };
  ws.getColumn("rating").numFmt = "0.0";

  /* Summary sheet */
  const s = leadStats(leads);
  const sum = wb.addWorksheet("Summary");
  sum.columns = [
    { key: "a", width: 28 },
    { key: "b", width: 50 },
  ];
  sum.addRow([meta.title]).font = { bold: true, size: 14 };
  if (meta.subtitle) sum.addRow([meta.subtitle]);
  sum.addRow([`Exported ${new Date().toLocaleString()}`]);
  sum.addRow([]);
  for (const c of meta.criteria ?? []) sum.addRow(["Criteria", c]);
  sum.addRow([]);
  const pct = (n: number) => (s.total ? `${n} (${Math.round((n / s.total) * 100)}%)` : "0");
  sum.addRow(["Total leads", s.total]);
  sum.addRow(["With phone", pct(s.withPhone)]);
  sum.addRow(["With website", pct(s.withWebsite)]);
  sum.addRow(["With email", pct(s.withEmail)]);
  sum.addRow(["Average rating", s.avgRating ? s.avgRating.toFixed(2) : "-"]);
  sum.addRow([]);
  sum.addRow(["Top categories"]).font = { bold: true };
  s.byCategory.forEach((c) => sum.addRow([c.name, c.count]));
  sum.addRow([]);
  sum.addRow(["Top localities"]).font = { bold: true };
  s.byLocality.forEach((c) => sum.addRow([c.name, c.count]));

  const buf = await wb.xlsx.writeBuffer();
  return Buffer.from(buf as ArrayBuffer);
}
