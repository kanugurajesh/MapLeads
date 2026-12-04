import { directionsLink, mapsLink } from "../links";
import type { Lead } from "../types";

export interface ExportColumn {
  key: string;
  header: string;
  width: number;
  link?: boolean;
  value: (l: Lead) => string | number | null;
}

export const EXPORT_COLUMNS: ExportColumn[] = [
  { key: "name", header: "Name", width: 32, value: (l) => l.name },
  { key: "category", header: "Category", width: 20, value: (l) => l.category },
  { key: "rating", header: "Rating", width: 8, value: (l) => l.rating },
  { key: "reviews", header: "Reviews", width: 9, value: (l) => l.reviewCount },
  { key: "phone", header: "Phone", width: 16, value: (l) => l.phone },
  { key: "intlPhone", header: "Intl. phone", width: 18, value: (l) => l.intlPhone },
  { key: "website", header: "Website", width: 30, link: true, value: (l) => l.website },
  { key: "emails", header: "Emails", width: 30, value: (l) => l.emails.join(", ") },
  {
    key: "socials",
    header: "Social profiles",
    width: 40,
    value: (l) => Object.values(l.socials).join(" "),
  },
  { key: "address", header: "Address", width: 48, value: (l) => l.address },
  { key: "locality", header: "Locality", width: 18, value: (l) => l.locality },
  { key: "postalCode", header: "Postal code", width: 11, value: (l) => l.postalCode },
  { key: "region", header: "State / region", width: 16, value: (l) => l.region },
  { key: "country", header: "Country", width: 12, value: (l) => l.country },
  { key: "lat", header: "Latitude", width: 11, value: (l) => l.lat },
  { key: "lng", header: "Longitude", width: 11, value: (l) => l.lng },
  { key: "maps", header: "Google Maps", width: 18, link: true, value: (l) => mapsLink(l) },
  { key: "directions", header: "Directions", width: 18, link: true, value: (l) => directionsLink(l) },
  { key: "status", header: "Business status", width: 14, value: (l) => l.businessStatus },
  { key: "hours", header: "Opening hours", width: 40, value: (l) => (l.hours ?? []).join(" | ") },
  { key: "aiScore", header: "AI fit score", width: 10, value: (l) => l.aiScore },
  { key: "aiReason", header: "AI reason", width: 40, value: (l) => l.aiReason },
  { key: "aiPitch", header: "Suggested pitch", width: 50, value: (l) => l.aiPitch },
  { key: "leadStatus", header: "Lead status", width: 12, value: (l) => l.status ?? null },
  { key: "notes", header: "Notes", width: 30, value: (l) => l.notes ?? null },
];

export interface ExportMeta {
  title: string;
  subtitle?: string;
  criteria?: string[];
}

export function safeFilename(s: string): string {
  return s.replace(/[^\w\- ]+/g, "").trim().replace(/\s+/g, "_").slice(0, 60) || "leads";
}
