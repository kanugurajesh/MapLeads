import type { TextSearchPage, TextSearchParams } from "../google/places";
import type { Bounds, Place, ResolvedLocation, SearchSpec, SearchTile } from "../types";
import { haversineKm, initialTiles, splitQuad, tileDiagonalKm } from "./tiles";

export const GOOGLE_PAGE_SIZE = 20;
export const GOOGLE_MAX_RESULTS_PER_QUERY = 60;

export interface EngineOptions {
  /** Tiles larger than this are split as soon as their first page is full, saving page 2/3 calls. */
  earlySplitKm?: number;
  /** Tiles smaller than this are never split. */
  minTileKm?: number;
  maxDepth?: number;
}

export interface EngineProgress {
  requestsUsed: number;
  tilesDone: number;
  tilesQueued: number;
  found: number;
}

export interface EngineCallbacks {
  searchPage(params: TextSearchParams): Promise<TextSearchPage>;
  /** New, deduped, filter-matching places. */
  onPlaces(places: Place[]): void;
  onProgress?(p: EngineProgress): void;
  /** Every tile so far with its status, called whenever one starts, finishes or splits. */
  onTiles?(tiles: SearchTile[]): void;
  shouldStop?(): boolean;
}

export type StopReason = "complete" | "budget" | "max_results" | "cancelled";

export function placeMatches(p: Place, spec: SearchSpec, resolved: ResolvedLocation | null): boolean {
  const f = spec.filters ?? {};
  const contactTier = spec.tier === "contact";
  if (f.minRating && (p.rating ?? 0) < f.minRating) return false;
  if (contactTier && f.minReviews && (p.reviewCount ?? 0) < f.minReviews) return false;
  if (contactTier && f.hasPhone && !p.phone && !p.intlPhone) return false;
  if (contactTier && f.hasWebsite && !p.website) return false;
  if (f.operationalOnly && p.businessStatus && p.businessStatus !== "OPERATIONAL") return false;
  if (resolved?.circle && p.lat != null && p.lng != null) {
    if (haversineKm(resolved.circle.center, { lat: p.lat, lng: p.lng }) > resolved.circle.radiusKm) return false;
  }
  return true;
}

interface QueueItem {
  bounds: Bounds | null;
  depth: number;
  /** Index into the tile list (bounded tiles only). */
  tile: number | null;
}

/**
 * Adaptive tiled search. Google returns at most 60 places per query, so large areas are
 * covered by restricting each query to a tile and recursively splitting tiles that saturate.
 */
export async function runTiledSearch(
  spec: SearchSpec,
  resolved: ResolvedLocation | null,
  cb: EngineCallbacks,
  opts: EngineOptions = {},
): Promise<{ reason: StopReason; progress: EngineProgress }> {
  const earlySplitKm = opts.earlySplitKm ?? 8;
  const minTileKm = opts.minTileKm ?? 0.5;
  const maxDepth = opts.maxDepth ?? 8;

  const seen = new Set<string>();
  const progress: EngineProgress = { requestsUsed: 0, tilesDone: 0, tilesQueued: 0, found: 0 };

  const tiles: SearchTile[] = [];
  const addTile = (bounds: Bounds, depth: number): QueueItem => {
    tiles.push({ bounds, depth, status: "queued", found: 0 });
    return { bounds, depth, tile: tiles.length - 1 };
  };
  const emitTiles = () => cb.onTiles?.(tiles.map((t) => ({ ...t })));

  const queue: QueueItem[] = resolved
    ? initialTiles(resolved.bounds, { maxTiles: Math.max(1, Math.floor(spec.maxRequests / 2)) }).map((bounds) =>
        addTile(bounds, 0),
      )
    : [{ bounds: null, depth: 0, tile: null }];
  progress.tilesQueued = queue.length;

  const emit = () => cb.onProgress?.({ ...progress });

  /** Returns how many new leads were accepted. */
  const accept = (places: Place[]): number => {
    const fresh: Place[] = [];
    for (const p of places) {
      if (seen.has(p.id)) continue;
      seen.add(p.id);
      if (!placeMatches(p, spec, resolved)) continue;
      if (progress.found >= spec.maxResults) break;
      fresh.push(p);
      progress.found++;
    }
    if (fresh.length) cb.onPlaces(fresh);
    return fresh.length;
  };

  const stopReason = (): StopReason | null => {
    if (cb.shouldStop?.()) return "cancelled";
    if (progress.found >= spec.maxResults) return "max_results";
    if (progress.requestsUsed >= spec.maxRequests) return "budget";
    return null;
  };

  const baseParams = {
    textQuery: spec.keyword,
    tier: spec.tier,
    includedType: spec.includedType || undefined,
    minRating: spec.filters?.minRating,
    openNow: spec.filters?.openNow,
    regionCode: spec.location.country,
  };

  emit();
  emitTiles();
  while (queue.length) {
    const r = stopReason();
    if (r) return { reason: r, progress };

    const tile = queue.shift()!;
    const state = tile.tile != null ? tiles[tile.tile] : null;
    if (state) {
      state.status = "scanning";
      emitTiles();
    }
    const params: TextSearchParams = { ...baseParams, restriction: tile.bounds ?? undefined };
    let total = 0;
    let token: string | null = null;
    let split = false;

    for (let page = 0; page < GOOGLE_MAX_RESULTS_PER_QUERY / GOOGLE_PAGE_SIZE; page++) {
      if (page > 0 && stopReason()) break;
      const res = await cb.searchPage(page === 0 ? params : { ...params, pageToken: token! });
      progress.requestsUsed++;
      total += res.places.length;
      const added = accept(res.places);
      if (state) state.found += added;
      token = res.nextPageToken;

      const canSplit =
        tile.bounds !== null && tile.depth < maxDepth && tileDiagonalKm(tile.bounds) > minTileKm;
      const full = res.places.length >= GOOGLE_PAGE_SIZE && !!token;

      if (page === 0 && full && canSplit && tileDiagonalKm(tile.bounds!) > earlySplitKm) {
        split = true;
        break;
      }
      if (!token) break;
      if (page === 2 && total >= GOOGLE_MAX_RESULTS_PER_QUERY && canSplit) split = true;
    }
    if (total >= GOOGLE_MAX_RESULTS_PER_QUERY && tile.bounds && !split) {
      const canSplit = tile.depth < maxDepth && tileDiagonalKm(tile.bounds) > minTileKm;
      if (canSplit) split = true;
    }

    if (split && tile.bounds) {
      for (const child of splitQuad(tile.bounds)) queue.push(addTile(child, tile.depth + 1));
      progress.tilesQueued += 4;
    }
    if (state) state.status = split ? "split" : "done";
    progress.tilesDone++;
    emit();
    emitTiles();
  }
  return { reason: "complete", progress };
}
