import { estimateCostUsd, SKU_INFO, searchSku } from "../google/fields";
import { GoogleClient } from "../google/places";
import { isDemoDeployment } from "../demo";
import * as repo from "../repo";
import type { ResolvedLocation, SearchSpec, SearchTile } from "../types";
import { runTiledSearch } from "./engine";
import { boundsSizeKm, circleToBounds, initialTiles } from "./tiles";

export function hasGoogleKey(): boolean {
  return !!process.env.GOOGLE_MAPS_API_KEY;
}

export function googleClient(): GoogleClient {
  const apiKey = process.env.GOOGLE_MAPS_API_KEY;
  if (!apiKey) {
    throw new Error(
      isDemoDeployment()
        ? "Live Google searches are turned off in this demo. Open the demo search to explore the dashboard."
        : "GOOGLE_MAPS_API_KEY is not set. Add it to .env.local and restart the app.",
    );
  }
  return new GoogleClient({ apiKey, onCall: (sku) => repo.trackUsage(sku) });
}

export async function resolveLocation(spec: SearchSpec, client = googleClient()): Promise<ResolvedLocation | null> {
  const loc = spec.location;
  if (loc.point) {
    const radiusKm = loc.radiusKm ?? 5;
    return {
      label: `${radiusKm} km around ${loc.point.lat.toFixed(4)}, ${loc.point.lng.toFixed(4)}`,
      center: loc.point,
      bounds: circleToBounds(loc.point, radiusKm),
      circle: { center: loc.point, radiusKm },
      types: ["point"],
    };
  }
  if (!loc.text && !loc.pincode && !loc.country) return null;
  const resolved = await client.geocode({ text: loc.text, pincode: loc.pincode, country: loc.country });
  if (!resolved) {
    const what = [loc.pincode, loc.text, loc.country].filter(Boolean).join(", ");
    throw new Error(`Could not find the location "${what}". Try a different spelling or add the country.`);
  }
  if (loc.radiusKm && !loc.pincode) {
    // "within N km of <place>"
    return {
      ...resolved,
      label: `${loc.radiusKm} km around ${resolved.label}`,
      bounds: circleToBounds(resolved.center, loc.radiusKm),
      circle: { center: resolved.center, radiusKm: loc.radiusKm },
    };
  }
  return resolved;
}

export interface SearchPlan {
  location: ResolvedLocation | null;
  areaKm: { widthKm: number; heightKm: number } | null;
  initialTiles: number;
  sku: string;
  skuLabel: string;
  estimatedRequests: { min: number; max: number };
  estimatedCostUsd: { min: number; max: number };
  freeCallsPerMonth: number;
  usedThisMonth: number;
  warnings: string[];
}

export async function planSearch(spec: SearchSpec): Promise<SearchPlan> {
  const location = await resolveLocation(spec);
  const tiles = location
    ? initialTiles(location.bounds, { maxTiles: Math.max(1, Math.floor(spec.maxRequests / 2)) }).length
    : 1;
  const sku = searchSku(spec.tier);
  const min = Math.min(tiles, spec.maxRequests);
  const max = spec.maxRequests;
  const warnings: string[] = [];
  const area = location ? boundsSizeKm(location.bounds) : null;
  if (!location) warnings.push("No location given: Google will choose the area (max 60 results).");
  if (area && area.widthKm * area.heightKm > 20000 && spec.maxRequests < 100) {
    warnings.push(
      "Large area: the request budget may run out before the whole area is covered. Results come from across the area, but some businesses may be missed. Raise the budget or narrow the location for full coverage.",
    );
  }
  if (spec.tier === "basic" && (spec.filters.hasPhone || spec.filters.hasWebsite)) {
    warnings.push("Basic data tier does not include phone/website, so those filters are ignored.");
  }
  return {
    location,
    areaKm: area,
    initialTiles: tiles,
    sku,
    skuLabel: SKU_INFO[sku].label,
    estimatedRequests: { min, max },
    estimatedCostUsd: { min: estimateCostUsd(sku, min), max: estimateCostUsd(sku, max) },
    freeCallsPerMonth: SKU_INFO[sku].freePerMonth,
    usedThisMonth: repo.usageThisMonth()[sku] ?? 0,
    warnings,
  };
}

/* ------------------------------------------------------------------ background jobs */

const g = globalThis as unknown as { __mapleadsJobs?: Map<number, { cancel: boolean }> };
const jobs = (g.__mapleadsJobs ??= new Map());
let orphansChecked = false;

export function activeJobIds(): number[] {
  return [...jobs.keys()];
}

export function cleanupOrphans() {
  if (orphansChecked) return;
  orphansChecked = true;
  repo.markOrphanedSearches(activeJobIds());
}

export function cancelSearch(id: number): boolean {
  const job = jobs.get(id);
  if (!job) return false;
  job.cancel = true;
  return true;
}

const REASON_MESSAGES = {
  complete: "Search complete: the whole area was covered.",
  budget: "Stopped at the request budget. Run again with a higher budget for more coverage.",
  max_results: "Reached the maximum number of results.",
  cancelled: "Stopped by you.",
} as const;

export async function startSearch(query: string, spec: SearchSpec): Promise<number> {
  cleanupOrphans();
  const client = googleClient();
  const location = await resolveLocation(spec, client);
  const id = repo.createSearch(query, spec, location?.label ?? null);
  const job = { cancel: false };
  jobs.set(id, job);

  // Progress and the tile map are written at most every 400 ms; the final state is always written.
  let lastWrite = 0;
  let latest = {};
  let tiles: SearchTile[] = [];
  const flush = (force = false) => {
    const now = Date.now();
    if (!force && now - lastWrite <= 400) return;
    lastWrite = now;
    repo.updateSearch(id, { ...latest, tiles });
  };
  void runTiledSearch(spec, location, {
    searchPage: (params) => client.searchText(params),
    onPlaces: (places) => repo.addSearchResults(id, places),
    onProgress: (p) => {
      latest = p;
      flush();
    },
    onTiles: (t) => {
      tiles = t;
      flush();
    },
    shouldStop: () => job.cancel,
  })
    .then(({ reason, progress }) => {
      repo.updateSearch(id, {
        ...progress,
        tiles,
        status: reason === "cancelled" ? "stopped" : "done",
        message: REASON_MESSAGES[reason],
        finished: true,
      });
    })
    .catch((err: unknown) => {
      repo.updateSearch(id, {
        ...latest,
        tiles,
        status: "error",
        message: err instanceof Error ? err.message : String(err),
        finished: true,
      });
    })
    .finally(() => jobs.delete(id));

  return id;
}
