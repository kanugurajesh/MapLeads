import { jsPDF } from "jspdf";
import { autoTable } from "jspdf-autotable";
import { leadStats } from "../filter";
import type { Lead } from "../types";
import type { ExportMeta } from "./rows";

/** Standard PDF fonts only cover Latin-1; replace anything else so text never renders as garbage. */
function latin(s: string | null | undefined): string {
  if (!s) return "";
  return s
    .normalize("NFKD")
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—]/g, "-")
    .replace(/[^\x20-\xFF]/g, "");
}

export function leadsToPdf(leads: Lead[], meta: ExportMeta): Buffer {
  const doc = new jsPDF({ orientation: "landscape", unit: "pt", format: "a4" });
  const s = leadStats(leads);
  const pageW = doc.internal.pageSize.getWidth();

  doc.setFont("helvetica", "bold").setFontSize(18).text(latin(meta.title), 36, 44);
  doc.setFont("helvetica", "normal").setFontSize(10).setTextColor(90);
  let y = 62;
  if (meta.subtitle) {
    doc.text(latin(meta.subtitle), 36, y);
    y += 14;
  }
  const critLine = (meta.criteria ?? []).map(latin).join("  |  ");
  if (critLine) {
    doc.text(doc.splitTextToSize(critLine, pageW - 72), 36, y);
    y += 14;
  }
  const pct = (n: number) => (s.total ? `${Math.round((n / s.total) * 100)}%` : "0%");
  doc.text(
    `Leads: ${s.total}   Phone: ${pct(s.withPhone)}   Website: ${pct(s.withWebsite)}   Email: ${pct(s.withEmail)}   Avg rating: ${
      s.avgRating ? s.avgRating.toFixed(1) : "-"
    }   Exported: ${new Date().toLocaleDateString()}`,
    36,
    y,
  );
  doc.setTextColor(0);

  autoTable(doc, {
    startY: y + 12,
    head: [["#", "Name", "Category", "Rating", "Phone", "Website / Email", "Address", "AI"]],
    body: leads.map((l, i) => [
      String(i + 1),
      latin(l.name),
      latin(l.category),
      l.rating != null ? `${l.rating.toFixed(1)} (${l.reviewCount ?? 0})` : "",
      latin(l.intlPhone || l.phone),
      latin([l.website?.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, ""), ...l.emails].filter(Boolean).join("\n")),
      latin(l.address),
      l.aiScore != null ? String(l.aiScore) : "",
    ]),
    styles: { fontSize: 8, cellPadding: 4, overflow: "linebreak", valign: "top" },
    headStyles: { fillColor: [31, 78, 121], textColor: 255 },
    alternateRowStyles: { fillColor: [245, 247, 250] },
    columnStyles: {
      0: { cellWidth: 22 },
      1: { cellWidth: 130, fontStyle: "bold" },
      2: { cellWidth: 80 },
      3: { cellWidth: 50 },
      4: { cellWidth: 85 },
      5: { cellWidth: 140 },
      6: { cellWidth: "auto" },
      7: { cellWidth: 26, halign: "center" },
    },
    margin: { left: 36, right: 36 },
    didDrawPage: () => {
      const n = doc.getNumberOfPages();
      doc.setFontSize(8).setTextColor(130);
      doc.text(`MapLeads - page ${n}`, pageW - 36, doc.internal.pageSize.getHeight() - 18, { align: "right" });
      doc.setTextColor(0);
    },
  });

  return Buffer.from(doc.output("arraybuffer"));
}
