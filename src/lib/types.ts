import { z } from "zod";

export const FieldTier = z.enum(["basic", "contact"]);
export type FieldTier = z.infer<typeof FieldTier>;

export const SearchFilters = z.object({
  minRating: z.number().min(0).max(5).optional(),
  minReviews: z.number().int().min(0).optional(),
  hasPhone: z.boolean().optional(),
  hasWebsite: z.boolean().optional(),
  openNow: z.boolean().optional(),
  operationalOnly: z.boolean().optional(),
});
export type SearchFilters = z.infer<typeof SearchFilters>;

export const SearchLocation = z.object({
  /** Free text: "Hyderabad", "Telangana", "India", "Koramangala, Bangalore" */
  text: z.string().optional(),
  /** Postal / PIN / ZIP code */
  pincode: z.string().optional(),
  /** ISO 3166-1 alpha-2 country code, e.g. "IN", "US" */
  country: z.string().length(2).optional(),
  /** Search around a point */
  point: z.object({ lat: z.number(), lng: z.number() }).optional(),
  radiusKm: z.number().positive().max(300).optional(),
});
export type SearchLocation = z.infer<typeof SearchLocation>;

export const SearchSpec = z.object({
  /** What to look for: "hospitals", "real estate agents", "dental clinic" */
  keyword: z.string().min(1),
  /** Optional Google place type (e.g. "hospital", "real_estate_agency") for strict filtering */
  includedType: z.string().optional(),
  location: SearchLocation,
  filters: SearchFilters.default({}),
  tier: FieldTier.default("contact"),
  maxResults: z.number().int().min(1).max(5000).default(200),
  maxRequests: z.number().int().min(1).max(2000).default(30),
});
export type SearchSpec = z.infer<typeof SearchSpec>;
export type SearchSpecInput = z.input<typeof SearchSpec>;

export interface LatLng {
  lat: number;
  lng: number;
}

export interface Bounds {
  south: number;
  west: number;
  north: number;
  east: number;
}

export interface ResolvedLocation {
  label: string;
  bounds: Bounds;
  center: LatLng;
  /** Circle constraint (for point + radius searches) */
  circle?: { center: LatLng; radiusKm: number };
  types: string[];
}

/** Normalized place record, independent of data provider. */
export interface Place {
  id: string;
  name: string;
  address: string | null;
  lat: number | null;
  lng: number | null;
  phone: string | null;
  intlPhone: string | null;
  website: string | null;
  mapsUri: string | null;
  types: string[];
  primaryType: string | null;
  category: string | null;
  rating: number | null;
  reviewCount: number | null;
  priceLevel: string | null;
  businessStatus: string | null;
  hours: string[] | null;
  locality: string | null;
  postalCode: string | null;
  region: string | null;
  country: string | null;
}

export interface PlaceReview {
  author: string | null;
  rating: number | null;
  text: string | null;
  relativeTime: string | null;
}

export interface PlaceDetails {
  summary: string | null;
  reviewSummary: string | null;
  reviews: PlaceReview[];
  attributes: Record<string, boolean>;
  fetchedAt: string;
}

export interface Enrichment {
  status: "pending" | "done" | "error" | "skipped";
  emails: string[];
  socials: Record<string, string>;
  phones: string[];
  error?: string | null;
  crawledAt?: string | null;
}

export interface AiInsight {
  score: number;
  reason: string;
  pitch: string;
}

export const LEAD_STATUSES = ["new", "contacted", "interested", "won", "lost"] as const;
export type LeadStatus = (typeof LEAD_STATUSES)[number];

/** A place as shown in the dashboard: place + enrichment + AI + list status. */
export interface Lead extends Place {
  emails: string[];
  socials: Record<string, string>;
  enrichStatus: Enrichment["status"] | null;
  aiScore: number | null;
  aiReason: string | null;
  aiPitch: string | null;
  status?: LeadStatus | null;
  notes?: string | null;
}

export type SearchStatus = "running" | "done" | "stopped" | "error";

/** One area the search engine queried. Large or busy areas are split into four children. */
export type TileStatus = "queued" | "scanning" | "done" | "split";
export interface SearchTile {
  bounds: Bounds;
  depth: number;
  status: TileStatus;
  /** New leads this tile contributed. */
  found: number;
}

export interface SearchRow {
  id: number;
  query: string;
  spec: SearchSpec;
  locationLabel: string | null;
  status: SearchStatus;
  message: string | null;
  requestsUsed: number;
  tilesDone: number;
  tilesQueued: number;
  found: number;
  createdAt: string;
  finishedAt: string | null;
  /** Coverage map; only loaded for a single search (not in lists). */
  tiles?: SearchTile[];
}
