import type { Lead } from "../types";
import { EXPORT_COLUMNS } from "./rows";

function cell(v: string | number | null): string {
  if (v === null || v === undefined) return "";
  const s = String(v);
  // Guard against spreadsheet formula injection
  const safe = /^[=+\-@]/.test(s) && typeof v === "string" ? `'${s}` : s;
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

export function leadsToCsv(leads: Lead[]): string {
  const lines = [EXPORT_COLUMNS.map((c) => cell(c.header)).join(",")];
  for (const l of leads) lines.push(EXPORT_COLUMNS.map((c) => cell(c.value(l))).join(","));
  return "﻿" + lines.join("\r\n");
}
