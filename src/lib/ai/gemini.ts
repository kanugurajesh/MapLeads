import { GoogleGenAI } from "@google/genai";
import crypto from "node:crypto";
import type { AiInsight, Lead, SearchSpecInput } from "../types";

export const DEFAULT_GEMINI_MODEL = "gemini-3.8-flash";

export function hasGeminiKey(): boolean {
  return !!process.env.GEMINI_API_KEY;
}

export interface GenerateJson {
  (prompt: string, schema: Record<string, unknown>): Promise<unknown>;
}

/** Default JSON generator backed by Gemini structured output. Injectable for tests. */
export function geminiJson(): GenerateJson {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error("GEMINI_API_KEY is not set. Add it to .env.local to use AI features.");
  const ai = new GoogleGenAI({ apiKey });
  const model = process.env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL;
  return async (prompt, schema) => {
    const res = await ai.models.generateContent({
      model,
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseJsonSchema: schema,
        temperature: 0.2,
      },
    });
    const text = res.text;
    if (!text) throw new Error("Gemini returned an empty response");
    return JSON.parse(text);
  };
}

export function profileHash(profile: string): string {
  return crypto.createHash("sha1").update(profile.trim().toLowerCase()).digest("hex").slice(0, 12);
}

/* ------------------------------------------------------------------ query parsing */

const QUERY_SCHEMA = {
  type: "object",
  properties: {
    keyword: {
      type: "string",
      description: "What kind of business/place to search for, in plain words, WITHOUT the location. e.g. 'multispeciality hospital', 'real estate agent', 'dental clinic'.",
    },
    includedType: {
      type: "string",
      description:
        "Optional Google Places (New) primary type when the request maps cleanly to one, e.g. hospital, dentist, doctor, pharmacy, real_estate_agency, restaurant, cafe, gym, school, university, lawyer, accounting, car_dealer, hotel, lodging, beauty_salon, store, supermarket, insurance_agency, bank. Empty string if unsure.",
    },
    locationText: {
      type: "string",
      description: "City / area / district / state / country name as written, e.g. 'Koramangala, Bangalore', 'Telangana', 'India'. Empty if only a pincode or no location.",
    },
    pincode: { type: "string", description: "Postal/PIN/ZIP code if given, else empty." },
    country: {
      type: "string",
      description: "ISO 3166-1 alpha-2 country code of the location if known (e.g. IN, US, GB), else empty.",
    },
    radiusKm: { type: "number", description: "Radius in km if the user says 'within N km', else 0." },
    minRating: { type: "number", description: "Minimum star rating if requested, else 0." },
    minReviews: { type: "integer", description: "Minimum number of reviews if requested, else 0." },
    hasPhone: { type: "boolean", description: "True if user wants only places with a phone number." },
    hasWebsite: { type: "boolean", description: "True if user wants only places with a website." },
    openNow: { type: "boolean", description: "True if user wants places open right now." },
    maxResults: { type: "integer", description: "Number of results requested, else 0." },
  },
  required: [
    "keyword",
    "includedType",
    "locationText",
    "pincode",
    "country",
    "radiusKm",
    "minRating",
    "minReviews",
    "hasPhone",
    "hasWebsite",
    "openNow",
    "maxResults",
  ],
} as const;

interface ParsedQuery {
  keyword: string;
  includedType: string;
  locationText: string;
  pincode: string;
  country: string;
  radiusKm: number;
  minRating: number;
  minReviews: number;
  hasPhone: boolean;
  hasWebsite: boolean;
  openNow: boolean;
  maxResults: number;
}

export function parsedToSpec(p: ParsedQuery, defaults: { country: string }): SearchSpecInput {
  const country = (p.country || "").toUpperCase();
  return {
    keyword: p.keyword.trim(),
    includedType: p.includedType?.trim() || undefined,
    location: {
      text: p.locationText?.trim() || undefined,
      pincode: p.pincode?.trim() || undefined,
      country: /^[A-Z]{2}$/.test(country)
        ? country
        : p.pincode && !p.locationText
          ? defaults.country
          : undefined,
      radiusKm: p.radiusKm > 0 ? p.radiusKm : undefined,
    },
    filters: {
      minRating: p.minRating > 0 ? p.minRating : undefined,
      minReviews: p.minReviews > 0 ? p.minReviews : undefined,
      hasPhone: p.hasPhone || undefined,
      hasWebsite: p.hasWebsite || undefined,
      openNow: p.openNow || undefined,
    },
    maxResults: p.maxResults > 0 ? Math.min(5000, p.maxResults) : undefined,
  };
}

export async function parseQuery(
  text: string,
  defaults: { country: string },
  gen: GenerateJson = geminiJson(),
): Promise<SearchSpecInput> {
  const prompt = `You convert a sales prospecting request into a Google Maps search.
The user's default country is ${defaults.country} (use it only when the location is ambiguous, e.g. a bare PIN code).
Split the request into WHAT to find (keyword, optional place type) and WHERE (location text, pincode, country, radius), plus filters.
Keep keyword short and generic enough to match business names and categories.

Request: """${text}"""`;
  const out = (await gen(prompt, QUERY_SCHEMA as unknown as Record<string, unknown>)) as ParsedQuery;
  if (!out?.keyword) throw new Error("Could not understand the search. Try naming the type of business and a place.");
  return parsedToSpec(out, defaults);
}

/* ------------------------------------------------------------------ lead scoring */

const SCORE_SCHEMA = {
  type: "object",
  properties: {
    leads: {
      type: "array",
      items: {
        type: "object",
        properties: {
          id: { type: "string" },
          score: { type: "integer", description: "0-100 fit score for the seller's offering" },
          reason: { type: "string", description: "One sentence: why this is or isn't a good prospect" },
          pitch: { type: "string", description: "A short, personalised opening line for a call/email/WhatsApp (max 40 words)" },
        },
        required: ["id", "score", "reason", "pitch"],
      },
    },
  },
  required: ["leads"],
} as const;

export async function scoreLeads(
  leads: Lead[],
  productProfile: string,
  gen: GenerateJson = geminiJson(),
): Promise<Map<string, AiInsight>> {
  const compact = leads.map((l) => ({
    id: l.id,
    name: l.name,
    category: l.category,
    types: l.types.slice(0, 5),
    rating: l.rating,
    reviews: l.reviewCount,
    hasWebsite: !!l.website,
    hasPhone: !!(l.phone || l.intlPhone),
    hasEmail: l.emails.length > 0,
    socials: Object.keys(l.socials),
    locality: l.locality,
    status: l.businessStatus,
  }));
  const prompt = `You are a B2B sales assistant. The seller offers:
"""${productProfile || "(not specified - score on general business size, activity and reachability)"}"""

Score each business below 0-100 for how promising it is as a prospect for this offering.
Consider: relevance of the business type, signals of size/activity (rating, review count), digital presence gaps
the offering might fill (e.g. no website), and how reachable it is (phone/email/socials).
Return one entry per id, and keep the pitch specific to that business.

Businesses (JSON):
${JSON.stringify(compact)}`;
  const out = (await gen(prompt, SCORE_SCHEMA as unknown as Record<string, unknown>)) as {
    leads: (AiInsight & { id: string })[];
  };
  const map = new Map<string, AiInsight>();
  for (const r of out?.leads ?? []) {
    if (!leads.some((l) => l.id === r.id)) continue;
    map.set(r.id, {
      score: Math.max(0, Math.min(100, Math.round(r.score))),
      reason: r.reason,
      pitch: r.pitch,
    });
  }
  return map;
}
