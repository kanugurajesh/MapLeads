import type { Lead } from "./types";

/** Client + server side filters for the leads table and exports. */
export interface LeadFilter {
  q?: string;
  minRating?: number;
  hasPhone?: boolean;
  hasWebsite?: boolean;
  hasEmail?: boolean;
  noWebsite?: boolean;
  category?: string;
  locality?: string;
  status?: string;
  minScore?: number;
}

export type SortKey = "default" | "name" | "rating" | "reviews" | "score";

export function filterLeads(leads: Lead[], f: LeadFilter): Lead[] {
  const q = f.q?.trim().toLowerCase();
  return leads.filter((l) => {
    if (q) {
      const hay = [l.name, l.address, l.category, l.phone, l.website, ...l.emails].join(" ").toLowerCase();
      if (!hay.includes(q)) return false;
    }
    if (f.minRating && (l.rating ?? 0) < f.minRating) return false;
    if (f.hasPhone && !l.phone && !l.intlPhone) return false;
    if (f.hasWebsite && !l.website) return false;
    if (f.noWebsite && l.website) return false;
    if (f.hasEmail && !l.emails.length) return false;
    if (f.category && l.category !== f.category) return false;
    if (f.locality && l.locality !== f.locality) return false;
    if (f.status && (l.status ?? "new") !== f.status) return false;
    if (f.minScore && (l.aiScore ?? -1) < f.minScore) return false;
    return true;
  });
}

export function sortLeads(leads: Lead[], key: SortKey, dir: "asc" | "desc" = "desc"): Lead[] {
  if (key === "default") return leads;
  const sign = dir === "asc" ? 1 : -1;
  const val = (l: Lead): number | string => {
    switch (key) {
      case "name":
        return l.name.toLowerCase();
      case "rating":
        return l.rating ?? -1;
      case "reviews":
        return l.reviewCount ?? -1;
      case "score":
        return l.aiScore ?? -1;
    }
  };
  return [...leads].sort((a, b) => {
    const va = val(a);
    const vb = val(b);
    return va < vb ? -sign : va > vb ? sign : 0;
  });
}

export function filterFromParams(sp: URLSearchParams): LeadFilter {
  const num = (k: string) => (sp.get(k) ? Number(sp.get(k)) : undefined);
  const bool = (k: string) => sp.get(k) === "1" || undefined;
  return {
    q: sp.get("q") ?? undefined,
    minRating: num("minRating"),
    hasPhone: bool("hasPhone"),
    hasWebsite: bool("hasWebsite"),
    hasEmail: bool("hasEmail"),
    noWebsite: bool("noWebsite"),
    category: sp.get("category") ?? undefined,
    locality: sp.get("locality") ?? undefined,
    status: sp.get("status") ?? undefined,
    minScore: num("minScore"),
  };
}

export function filterToParams(f: LeadFilter): URLSearchParams {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(f)) {
    if (v === undefined || v === "" || v === false) continue;
    sp.set(k, v === true ? "1" : String(v));
  }
  return sp;
}

export interface LeadStats {
  total: number;
  withPhone: number;
  withWebsite: number;
  withEmail: number;
  avgRating: number | null;
  byCategory: { name: string; count: number }[];
  byLocality: { name: string; count: number }[];
}

function topCounts(values: (string | null)[], n = 8) {
  const m = new Map<string, number>();
  for (const v of values) if (v) m.set(v, (m.get(v) ?? 0) + 1);
  return [...m.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, n)
    .map(([name, count]) => ({ name, count }));
}

export function leadStats(leads: Lead[]): LeadStats {
  const rated = leads.filter((l) => l.rating != null);
  return {
    total: leads.length,
    withPhone: leads.filter((l) => l.phone || l.intlPhone).length,
    withWebsite: leads.filter((l) => l.website).length,
    withEmail: leads.filter((l) => l.emails.length).length,
    avgRating: rated.length ? rated.reduce((s, l) => s + (l.rating ?? 0), 0) / rated.length : null,
    byCategory: topCounts(leads.map((l) => l.category)),
    byLocality: topCounts(leads.map((l) => l.locality)),
  };
}
