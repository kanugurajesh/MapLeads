import { describe, expect, it } from "vitest";
import ExcelJS from "exceljs";
import { parseQuery, scoreLeads } from "@/lib/ai/gemini";
import { leadsToCsv } from "@/lib/export/csv";
import { leadsToPdf } from "@/lib/export/pdf";
import { leadsToXlsx } from "@/lib/export/xlsx";
import { SearchSpec, type Lead } from "@/lib/types";

const lead = (id: string, extra: Partial<Lead> = {}): Lead => ({
  id, name: `Clinic ${id}`, address: "1 Road, Hyderabad", lat: 17.4, lng: 78.4, phone: "040 1", intlPhone: "+91 40 1",
  website: "https://clinic.example.in", mapsUri: null, types: ["dentist"], primaryType: "dentist", category: "Dentist",
  rating: 4.5, reviewCount: 120, priceLevel: null, businessStatus: "OPERATIONAL", hours: ["Mon: 9-5"],
  locality: "Madhapur", postalCode: "500081", region: "Telangana", country: "India", emails: ["a@clinic.in"],
  socials: { facebook: "https://facebook.com/c" }, enrichStatus: "done", aiScore: 80, aiReason: "Good", aiPitch: "Hi",
  ...extra,
});

describe("Gemini query parsing (mocked)", () => {
  it("turns a parsed response into a valid SearchSpec", async () => {
    let prompt = "";
    const spec = await parseQuery("dental clinics in 500081 rating above 4 with website", { country: "IN" }, async (p) => {
      prompt = p;
      return {
        keyword: "dental clinic", includedType: "dentist", locationText: "", pincode: "500081", country: "",
        radiusKm: 0, minRating: 4, minReviews: 0, hasPhone: false, hasWebsite: true, openNow: false, maxResults: 0,
      };
    });
    expect(prompt).toContain("500081");
    const parsed = SearchSpec.parse(spec);
    expect(parsed.location).toEqual({ pincode: "500081", country: "IN" });
    expect(parsed.filters).toEqual({ minRating: 4, hasWebsite: true });
    expect(parsed.includedType).toBe("dentist");
  });

  it("scoreLeads clamps scores and ignores unknown ids", async () => {
    const res = await scoreLeads([lead("a")], "Dental CRM software", async () => ({
      leads: [{ id: "a", score: 140, reason: "r", pitch: "p" }, { id: "zzz", score: 50, reason: "", pitch: "" }],
    }));
    expect(res.size).toBe(1);
    expect(res.get("a")!.score).toBe(100);
  });
});

describe("exports", () => {
  const leads = [lead("1"), lead("2", { name: "=HYPERLINK(\"x\")", website: null, emails: [] })];

  it("csv has header, rows and escapes formulas", () => {
    const csv = leadsToCsv(leads);
    const lines = csv.split("\r\n");
    expect(lines).toHaveLength(3);
    expect(lines[0]).toContain("Name");
    expect(lines[2].startsWith(`"'=HYPERLINK`)).toBe(true);
  });

  it("xlsx contains leads and summary sheets", async () => {
    const buf = await leadsToXlsx(leads, { title: "Dentists" });
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buf as unknown as ArrayBuffer);
    const ws = wb.getWorksheet("Leads")!;
    expect(ws.rowCount).toBe(3);
    expect(ws.getRow(2).getCell(1).value).toBe("Clinic 1");
    expect(wb.getWorksheet("Summary")).toBeTruthy();
  });

  it("pdf renders", () => {
    const pdf = leadsToPdf(leads, { title: "Dentists", criteria: ["Keyword: dentist"] });
    expect(pdf.subarray(0, 4).toString()).toBe("%PDF");
    expect(pdf.length).toBeGreaterThan(2000);
  });
});
