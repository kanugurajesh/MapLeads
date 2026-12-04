import type { Bounds, FieldTier, LatLng, Place, PlaceDetails, ResolvedLocation } from "../types";
import {
  DETAILS_FIELDS_CORE,
  DETAILS_FIELDS_OPTIONAL,
  searchFieldMask,
  searchSku,
  type Sku,
} from "./fields";

const PLACES_BASE = "https://places.googleapis.com/v1";
const GEOCODE_URL = "https://maps.googleapis.com/maps/api/geocode/json";

export class GoogleApiError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

export interface GoogleClientOptions {
  apiKey: string;
  /** Called once per billable request. */
  onCall?: (sku: Sku) => void;
  fetchImpl?: typeof fetch;
}

/* ---------------------------------------------------------------- geocoding */

export interface GeocodeQuery {
  text?: string;
  pincode?: string;
  country?: string;
}

export function buildGeocodeParams(q: GeocodeQuery, apiKey: string): URLSearchParams {
  const params = new URLSearchParams({ key: apiKey });
  const components: string[] = [];
  if (q.pincode) components.push(`postal_code:${q.pincode.replace(/\s+/g, "")}`);
  if (q.country) components.push(`country:${q.country.toUpperCase()}`);
  if (components.length) params.set("components", components.join("|"));
  if (q.text) params.set("address", q.text);
  else if (!q.pincode && q.country) params.set("address", q.country);
  return params;
}

/* ---------------------------------------------------------------- normalize */

interface RawAddressComponent {
  longText?: string;
  shortText?: string;
  types?: string[];
}

interface RawPlace {
  id: string;
  displayName?: { text?: string };
  formattedAddress?: string;
  location?: { latitude?: number; longitude?: number };
  types?: string[];
  primaryType?: string;
  primaryTypeDisplayName?: { text?: string };
  googleMapsUri?: string;
  businessStatus?: string;
  addressComponents?: RawAddressComponent[];
  nationalPhoneNumber?: string;
  internationalPhoneNumber?: string;
  websiteUri?: string;
  rating?: number;
  userRatingCount?: number;
  priceLevel?: string;
  regularOpeningHours?: { weekdayDescriptions?: string[] };
  editorialSummary?: { text?: string };
  generativeSummary?: { overview?: { text?: string } };
  reviewSummary?: { text?: { text?: string } };
  reviews?: {
    rating?: number;
    text?: { text?: string };
    originalText?: { text?: string };
    relativePublishTimeDescription?: string;
    authorAttribution?: { displayName?: string };
  }[];
  [key: string]: unknown;
}

function component(raw: RawPlace, type: string): string | null {
  const c = raw.addressComponents?.find((a) => a.types?.includes(type));
  return c?.longText ?? null;
}

function humanizeType(t: string | undefined | null): string | null {
  if (!t) return null;
  return t.replace(/_/g, " ").replace(/\b\w/g, (m) => m.toUpperCase());
}

export function normalizePlace(raw: RawPlace): Place {
  return {
    id: raw.id,
    name: raw.displayName?.text ?? "(unnamed)",
    address: raw.formattedAddress ?? null,
    lat: raw.location?.latitude ?? null,
    lng: raw.location?.longitude ?? null,
    phone: raw.nationalPhoneNumber ?? null,
    intlPhone: raw.internationalPhoneNumber ?? null,
    website: raw.websiteUri ?? null,
    mapsUri: raw.googleMapsUri ?? null,
    types: raw.types ?? [],
    primaryType: raw.primaryType ?? null,
    category: raw.primaryTypeDisplayName?.text ?? humanizeType(raw.primaryType),
    rating: raw.rating ?? null,
    reviewCount: raw.userRatingCount ?? null,
    priceLevel: raw.priceLevel ?? null,
    businessStatus: raw.businessStatus ?? null,
    hours: raw.regularOpeningHours?.weekdayDescriptions ?? null,
    locality:
      component(raw, "sublocality_level_1") ??
      component(raw, "sublocality") ??
      component(raw, "locality") ??
      component(raw, "administrative_area_level_3"),
    postalCode: component(raw, "postal_code"),
    region: component(raw, "administrative_area_level_1"),
    country: component(raw, "country"),
  };
}

const ATTRIBUTE_KEYS = [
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
];

function flattenAttributes(raw: RawPlace): Record<string, boolean> {
  const out: Record<string, boolean> = {};
  for (const k of ATTRIBUTE_KEYS) if (typeof raw[k] === "boolean") out[k] = raw[k] as boolean;
  for (const group of ["accessibilityOptions", "parkingOptions", "paymentOptions"]) {
    const g = raw[group];
    if (g && typeof g === "object") {
      for (const [k, v] of Object.entries(g as Record<string, unknown>)) {
        if (typeof v === "boolean") out[k] = v;
      }
    }
  }
  return out;
}

export function normalizeDetails(raw: RawPlace): PlaceDetails {
  return {
    summary: raw.editorialSummary?.text ?? raw.generativeSummary?.overview?.text ?? null,
    reviewSummary: raw.reviewSummary?.text?.text ?? null,
    reviews: (raw.reviews ?? []).map((r) => ({
      author: r.authorAttribution?.displayName ?? null,
      rating: r.rating ?? null,
      text: r.text?.text ?? r.originalText?.text ?? null,
      relativeTime: r.relativePublishTimeDescription ?? null,
    })),
    attributes: flattenAttributes(raw),
    fetchedAt: new Date().toISOString(),
  };
}

/* ---------------------------------------------------------------- client */

export interface TextSearchParams {
  textQuery: string;
  tier: FieldTier;
  restriction?: Bounds;
  bias?: { center: LatLng; radiusKm: number };
  includedType?: string;
  minRating?: number;
  openNow?: boolean;
  regionCode?: string;
  pageToken?: string;
}

export interface TextSearchPage {
  places: Place[];
  nextPageToken: string | null;
}

export class GoogleClient {
  private fetch: typeof fetch;
  constructor(private opts: GoogleClientOptions) {
    this.fetch = opts.fetchImpl ?? fetch;
  }

  private async parseError(res: Response): Promise<GoogleApiError> {
    let msg = `${res.status} ${res.statusText}`;
    try {
      const body = (await res.json()) as { error?: { message?: string } };
      if (body.error?.message) msg = body.error.message;
    } catch {
      /* ignore */
    }
    return new GoogleApiError(`Google API error: ${msg}`, res.status);
  }

  async geocode(q: GeocodeQuery): Promise<ResolvedLocation | null> {
    const params = buildGeocodeParams(q, this.opts.apiKey);
    const res = await this.fetch(`${GEOCODE_URL}?${params}`);
    if (!res.ok) throw await this.parseError(res);
    this.opts.onCall?.("geocoding");
    const body = (await res.json()) as {
      status: string;
      error_message?: string;
      results: {
        formatted_address: string;
        types: string[];
        geometry: {
          location: { lat: number; lng: number };
          viewport: { northeast: LatLng; southwest: LatLng };
          bounds?: { northeast: LatLng; southwest: LatLng };
        };
      }[];
    };
    if (body.status === "ZERO_RESULTS") return null;
    if (body.status !== "OK") {
      throw new GoogleApiError(
        `Geocoding failed: ${body.status}${body.error_message ? ` - ${body.error_message}` : ""}`,
        400,
      );
    }
    const r = body.results[0];
    const box = r.geometry.bounds ?? r.geometry.viewport;
    return {
      label: r.formatted_address,
      types: r.types,
      center: r.geometry.location,
      bounds: {
        south: box.southwest.lat,
        west: box.southwest.lng,
        north: box.northeast.lat,
        east: box.northeast.lng,
      },
    };
  }

  async searchText(p: TextSearchParams): Promise<TextSearchPage> {
    const body: Record<string, unknown> = { textQuery: p.textQuery, pageSize: 20 };
    if (p.pageToken) body.pageToken = p.pageToken;
    if (p.restriction) {
      body.locationRestriction = {
        rectangle: {
          low: { latitude: p.restriction.south, longitude: p.restriction.west },
          high: { latitude: p.restriction.north, longitude: p.restriction.east },
        },
      };
    } else if (p.bias) {
      body.locationBias = {
        circle: {
          center: { latitude: p.bias.center.lat, longitude: p.bias.center.lng },
          radius: Math.min(50000, p.bias.radiusKm * 1000),
        },
      };
    }
    if (p.includedType) {
      body.includedType = p.includedType;
      body.strictTypeFiltering = true;
    }
    if (p.minRating) body.minRating = Math.min(5, Math.round(p.minRating * 2) / 2);
    if (p.openNow) body.openNow = true;
    if (p.regionCode) body.regionCode = p.regionCode.toLowerCase();

    const res = await this.fetch(`${PLACES_BASE}/places:searchText`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Goog-Api-Key": this.opts.apiKey,
        "X-Goog-FieldMask": searchFieldMask(p.tier),
      },
      body: JSON.stringify(body),
    });
    if (!res.ok) throw await this.parseError(res);
    this.opts.onCall?.(searchSku(p.tier));
    const json = (await res.json()) as { places?: RawPlace[]; nextPageToken?: string };
    return {
      places: (json.places ?? []).map(normalizePlace),
      nextPageToken: json.nextPageToken ?? null,
    };
  }

  async getDetails(placeId: string): Promise<{ place: Place; details: PlaceDetails }> {
    const attempt = async (fields: string[]) =>
      this.fetch(`${PLACES_BASE}/places/${encodeURIComponent(placeId)}`, {
        headers: {
          "X-Goog-Api-Key": this.opts.apiKey,
          "X-Goog-FieldMask": fields.join(","),
        },
      });
    let res = await attempt([...DETAILS_FIELDS_CORE, ...DETAILS_FIELDS_OPTIONAL]);
    if (res.status === 400) {
      // Optional AI summary fields may be unsupported; retry without them.
      res = await attempt(DETAILS_FIELDS_CORE);
    }
    if (!res.ok) throw await this.parseError(res);
    this.opts.onCall?.("place_details_enterprise_atmosphere");
    const raw = (await res.json()) as RawPlace;
    return { place: normalizePlace(raw), details: normalizeDetails(raw) };
  }
}
