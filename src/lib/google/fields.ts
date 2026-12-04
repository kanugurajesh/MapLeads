import type { FieldTier } from "../types";

/**
 * Field masks for Places API (New) Text Search.
 * Billing uses the highest SKU among requested fields:
 *  - basic   -> "Text Search Pro"
 *  - contact -> "Text Search Enterprise" (phone, website, rating, hours)
 */
const BASIC_FIELDS = [
  "id",
  "displayName",
  "formattedAddress",
  "location",
  "types",
  "primaryType",
  "primaryTypeDisplayName",
  "googleMapsUri",
  "businessStatus",
  "addressComponents",
];

const CONTACT_FIELDS = [
  ...BASIC_FIELDS,
  "nationalPhoneNumber",
  "internationalPhoneNumber",
  "websiteUri",
  "rating",
  "userRatingCount",
  "priceLevel",
  "regularOpeningHours",
];

export function searchFieldMask(tier: FieldTier): string {
  const fields = tier === "basic" ? BASIC_FIELDS : CONTACT_FIELDS;
  return [...fields.map((f) => `places.${f}`), "nextPageToken"].join(",");
}

/** Place Details: refreshes contact info and adds "what they offer" (Enterprise + Atmosphere). */
export const DETAILS_FIELDS_CORE = [
  ...CONTACT_FIELDS,
  "editorialSummary",
  "reviews",
  "delivery",
  "dineIn",
  "takeout",
  "curbsidePickup",
  "reservable",
  "servesVegetarianFood",
  "outdoorSeating",
  "goodForChildren",
  "allowsDogs",
  "restroom",
  "accessibilityOptions",
  "parkingOptions",
  "paymentOptions",
];

/** AI summary fields are only available in some regions; requested opportunistically. */
export const DETAILS_FIELDS_OPTIONAL = ["generativeSummary", "reviewSummary"];

export type Sku =
  | "text_search_pro"
  | "text_search_enterprise"
  | "place_details_enterprise_atmosphere"
  | "geocoding";

/**
 * Approximate list prices (USD per 1,000 calls) and monthly free calls per SKU.
 * Check https://developers.google.com/maps/billing-and-pricing/pricing for current values.
 */
export const SKU_INFO: Record<Sku, { label: string; usdPer1000: number; freePerMonth: number }> = {
  text_search_pro: { label: "Text Search Pro", usdPer1000: 32, freePerMonth: 5000 },
  text_search_enterprise: { label: "Text Search Enterprise", usdPer1000: 35, freePerMonth: 1000 },
  place_details_enterprise_atmosphere: {
    label: "Place Details Enterprise + Atmosphere",
    usdPer1000: 25,
    freePerMonth: 1000,
  },
  geocoding: { label: "Geocoding", usdPer1000: 5, freePerMonth: 10000 },
};

export function searchSku(tier: FieldTier): Sku {
  return tier === "basic" ? "text_search_pro" : "text_search_enterprise";
}

export function estimateCostUsd(sku: Sku, calls: number): number {
  return (SKU_INFO[sku].usdPer1000 * calls) / 1000;
}
