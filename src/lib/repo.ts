import type Database from "better-sqlite3";
import { getDb } from "./db";
import type { Sku } from "./google/fields";
import type {
  AiInsight,
  Enrichment,
  Lead,
  LeadStatus,
  Place,
  PlaceDetails,
  SearchRow,
  SearchSpec,
  SearchTile,
  SearchStatus,
} from "./types";

type Row = Record<string, unknown>;
const db = (): Database.Database => getDb();

const parse = <T>(s: unknown, fallback: T): T => {
  if (typeof s !== "string" || !s) return fallback;
  try {
    return JSON.parse(s) as T;
  } catch {
    return fallback;
  }
};

/* ------------------------------------------------------------------ settings */

export interface AppSettings {
  productProfile: string;
  defaultCountry: string;
  defaultMaxRequests: number;
  defaultMaxResults: number;
}

const DEFAULT_SETTINGS: AppSettings = {
  productProfile: "",
  defaultCountry: "IN",
  defaultMaxRequests: 30,
  defaultMaxResults: 200,
};

export function getSettings(): AppSettings {
  const rows = db().prepare("SELECT key, value FROM settings").all() as { key: string; value: string }[];
  const out: AppSettings = { ...DEFAULT_SETTINGS };
  for (const r of rows) {
    if (r.key in out) (out as unknown as Record<string, unknown>)[r.key] = parse(r.value, null);
  }
  return out;
}

export function saveSettings(patch: Partial<AppSettings>) {
  const stmt = db().prepare(
    "INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
  );
  const tx = db().transaction(() => {
    for (const [k, v] of Object.entries(patch)) {
      if (k in DEFAULT_SETTINGS && v !== undefined) stmt.run(k, JSON.stringify(v));
    }
  });
  tx();
}

/* ------------------------------------------------------------------ usage */

export function trackUsage(sku: Sku, n = 1) {
  const day = new Date().toISOString().slice(0, 10);
  db()
    .prepare(
      "INSERT INTO api_usage (day, sku, count) VALUES (?, ?, ?) ON CONFLICT(day, sku) DO UPDATE SET count = count + excluded.count",
    )
    .run(day, sku, n);
}

export function usageThisMonth(): Record<string, number> {
  const month = new Date().toISOString().slice(0, 7);
  const rows = db()
    .prepare("SELECT sku, SUM(count) AS n FROM api_usage WHERE day LIKE ? GROUP BY sku")
    .all(`${month}%`) as { sku: string; n: number }[];
  return Object.fromEntries(rows.map((r) => [r.sku, r.n]));
}

/* ------------------------------------------------------------------ searches */

function toSearch(r: Row): SearchRow {
  return {
    id: r.id as number,
    query: r.query as string,
    spec: parse(r.spec, {} as SearchSpec),
    locationLabel: (r.location_label as string) ?? null,
    status: r.status as SearchStatus,
    message: (r.message as string) ?? null,
    requestsUsed: r.requests_used as number,
    tilesDone: r.tiles_done as number,
    tilesQueued: r.tiles_queued as number,
    found: r.found as number,
    createdAt: r.created_at as string,
    finishedAt: (r.finished_at as string) ?? null,
  };
}

export function createSearch(query: string, spec: SearchSpec, locationLabel: string | null): number {
  const info = db()
    .prepare("INSERT INTO searches (query, spec, location_label, status) VALUES (?, ?, ?, 'running')")
    .run(query, JSON.stringify(spec), locationLabel);
  return Number(info.lastInsertRowid);
}

export function updateSearch(
  id: number,
  patch: Partial<{
    tiles: SearchTile[];
    status: SearchStatus;
    message: string | null;
    requestsUsed: number;
    tilesDone: number;
    tilesQueued: number;
    found: number;
    locationLabel: string | null;
    finished: boolean;
  }>,
) {
  const cols: string[] = [];
  const vals: unknown[] = [];
  const map: Record<string, string> = {
    status: "status",
    message: "message",
    requestsUsed: "requests_used",
    tilesDone: "tiles_done",
    tilesQueued: "tiles_queued",
    found: "found",
    locationLabel: "location_label",
  };
  for (const [k, col] of Object.entries(map)) {
    const v = (patch as Record<string, unknown>)[k];
    if (v !== undefined) {
      cols.push(`${col} = ?`);
      vals.push(v);
    }
  }
  if (patch.tiles) {
    cols.push("tiles = ?");
    vals.push(JSON.stringify(patch.tiles));
  }
  if (patch.finished) cols.push("finished_at = datetime('now')");
  if (!cols.length) return;
  db()
    .prepare(`UPDATE searches SET ${cols.join(", ")} WHERE id = ?`)
    .run(...vals, id);
}

export function getSearch(id: number): SearchRow | null {
  const r = db().prepare("SELECT * FROM searches WHERE id = ?").get(id) as Row | undefined;
  return r ? { ...toSearch(r), tiles: parse(r.tiles, [] as SearchTile[]) } : null;
}

export function listSearches(limit = 50): SearchRow[] {
  return (db().prepare("SELECT * FROM searches ORDER BY id DESC LIMIT ?").all(limit) as Row[]).map(toSearch);
}

export function deleteSearch(id: number) {
  db().prepare("DELETE FROM searches WHERE id = ?").run(id);
}

/** Mark searches left "running" by a previous server process as stopped. */
export function markOrphanedSearches(activeIds: number[]) {
  const rows = db().prepare("SELECT id FROM searches WHERE status = 'running'").all() as { id: number }[];
  for (const r of rows) {
    if (!activeIds.includes(r.id)) {
      updateSearch(r.id, { status: "stopped", message: "Interrupted (server restarted)", finished: true });
    }
  }
}

/* ------------------------------------------------------------------ places */

const UPSERT_PLACE = `
INSERT INTO places (id, name, address, lat, lng, phone, intl_phone, website, maps_uri, types, primary_type,
  category, rating, review_count, price_level, business_status, hours, locality, postal_code, region, country, fetched_at)
VALUES (@id, @name, @address, @lat, @lng, @phone, @intlPhone, @website, @mapsUri, @types, @primaryType,
  @category, @rating, @reviewCount, @priceLevel, @businessStatus, @hours, @locality, @postalCode, @region, @country, datetime('now'))
ON CONFLICT(id) DO UPDATE SET
  name = excluded.name,
  address = COALESCE(excluded.address, places.address),
  lat = COALESCE(excluded.lat, places.lat),
  lng = COALESCE(excluded.lng, places.lng),
  phone = COALESCE(excluded.phone, places.phone),
  intl_phone = COALESCE(excluded.intl_phone, places.intl_phone),
  website = COALESCE(excluded.website, places.website),
  maps_uri = COALESCE(excluded.maps_uri, places.maps_uri),
  types = excluded.types,
  primary_type = COALESCE(excluded.primary_type, places.primary_type),
  category = COALESCE(excluded.category, places.category),
  rating = COALESCE(excluded.rating, places.rating),
  review_count = COALESCE(excluded.review_count, places.review_count),
  price_level = COALESCE(excluded.price_level, places.price_level),
  business_status = COALESCE(excluded.business_status, places.business_status),
  hours = COALESCE(excluded.hours, places.hours),
  locality = COALESCE(excluded.locality, places.locality),
  postal_code = COALESCE(excluded.postal_code, places.postal_code),
  region = COALESCE(excluded.region, places.region),
  country = COALESCE(excluded.country, places.country),
  fetched_at = excluded.fetched_at
`;

function placeParams(p: Place) {
  return {
    ...p,
    types: JSON.stringify(p.types),
    hours: p.hours ? JSON.stringify(p.hours) : null,
  };
}

export function upsertPlaces(places: Place[]) {
  const stmt = db().prepare(UPSERT_PLACE);
  db().transaction(() => places.forEach((p) => stmt.run(placeParams(p))))();
}

export function addSearchResults(searchId: number, places: Place[]) {
  upsertPlaces(places);
  const start =
    (db().prepare("SELECT COUNT(*) AS n FROM search_results WHERE search_id = ?").get(searchId) as { n: number })
      .n;
  const stmt = db().prepare(
    "INSERT OR IGNORE INTO search_results (search_id, place_id, position) VALUES (?, ?, ?)",
  );
  db().transaction(() => places.forEach((p, i) => stmt.run(searchId, p.id, start + i)))();
}

export function savePlaceDetails(place: Place, details: PlaceDetails) {
  upsertPlaces([place]);
  db().prepare("UPDATE places SET details = ? WHERE id = ?").run(JSON.stringify(details), place.id);
}

export function getPlaceDetails(id: string): PlaceDetails | null {
  const r = db().prepare("SELECT details FROM places WHERE id = ?").get(id) as { details: string | null } | undefined;
  return r?.details ? parse<PlaceDetails | null>(r.details, null) : null;
}

/* ------------------------------------------------------------------ leads */

const LEAD_SELECT = `
SELECT p.*, e.status AS enrich_status, e.emails, e.socials,
  ai.score AS ai_score, ai.reason AS ai_reason, ai.pitch AS ai_pitch
FROM places p
LEFT JOIN enrichment e ON e.place_id = p.id
LEFT JOIN ai_insights ai ON ai.place_id = p.id AND ai.profile_hash = @profileHash
`;

function toLead(r: Row): Lead {
  return {
    id: r.id as string,
    name: r.name as string,
    address: (r.address as string) ?? null,
    lat: (r.lat as number) ?? null,
    lng: (r.lng as number) ?? null,
    phone: (r.phone as string) ?? null,
    intlPhone: (r.intl_phone as string) ?? null,
    website: (r.website as string) ?? null,
    mapsUri: (r.maps_uri as string) ?? null,
    types: parse(r.types, [] as string[]),
    primaryType: (r.primary_type as string) ?? null,
    category: (r.category as string) ?? null,
    rating: (r.rating as number) ?? null,
    reviewCount: (r.review_count as number) ?? null,
    priceLevel: (r.price_level as string) ?? null,
    businessStatus: (r.business_status as string) ?? null,
    hours: parse(r.hours, null as string[] | null),
    locality: (r.locality as string) ?? null,
    postalCode: (r.postal_code as string) ?? null,
    region: (r.region as string) ?? null,
    country: (r.country as string) ?? null,
    emails: parse(r.emails, [] as string[]),
    socials: parse(r.socials, {} as Record<string, string>),
    enrichStatus: (r.enrich_status as Lead["enrichStatus"]) ?? null,
    aiScore: (r.ai_score as number) ?? null,
    aiReason: (r.ai_reason as string) ?? null,
    aiPitch: (r.ai_pitch as string) ?? null,
    status: (r.list_status as LeadStatus) ?? null,
    notes: (r.list_notes as string) ?? null,
  };
}

export function leadsForSearch(searchId: number, profileHash: string): Lead[] {
  const rows = db()
    .prepare(
      `${LEAD_SELECT} JOIN search_results sr ON sr.place_id = p.id WHERE sr.search_id = @searchId ORDER BY sr.position`,
    )
    .all({ searchId, profileHash }) as Row[];
  return rows.map(toLead);
}

export function leadsByIds(ids: string[], profileHash: string): Lead[] {
  if (!ids.length) return [];
  const placeholders = ids.map((_, i) => `@id${i}`).join(",");
  const params: Record<string, string> = { profileHash };
  ids.forEach((id, i) => (params[`id${i}`] = id));
  return (db().prepare(`${LEAD_SELECT} WHERE p.id IN (${placeholders})`).all(params) as Row[]).map(toLead);
}

/* ------------------------------------------------------------------ enrichment */

export function getEnrichment(placeId: string): Enrichment | null {
  const r = db().prepare("SELECT * FROM enrichment WHERE place_id = ?").get(placeId) as Row | undefined;
  if (!r) return null;
  return {
    status: r.status as Enrichment["status"],
    emails: parse(r.emails, []),
    socials: parse(r.socials, {}),
    phones: parse(r.phones, []),
    error: (r.error as string) ?? null,
    crawledAt: (r.crawled_at as string) ?? null,
  };
}

export function saveEnrichment(placeId: string, e: Enrichment) {
  db()
    .prepare(
      `INSERT INTO enrichment (place_id, status, emails, socials, phones, error, crawled_at)
       VALUES (?, ?, ?, ?, ?, ?, datetime('now'))
       ON CONFLICT(place_id) DO UPDATE SET status = excluded.status, emails = excluded.emails,
         socials = excluded.socials, phones = excluded.phones, error = excluded.error, crawled_at = excluded.crawled_at`,
    )
    .run(placeId, e.status, JSON.stringify(e.emails), JSON.stringify(e.socials), JSON.stringify(e.phones), e.error ?? null);
}

/* ------------------------------------------------------------------ AI insights */

export function saveInsight(placeId: string, profileHash: string, ins: AiInsight) {
  db()
    .prepare(
      `INSERT INTO ai_insights (place_id, profile_hash, score, reason, pitch) VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(place_id, profile_hash) DO UPDATE SET score = excluded.score, reason = excluded.reason,
         pitch = excluded.pitch, created_at = datetime('now')`,
    )
    .run(placeId, profileHash, Math.round(ins.score), ins.reason, ins.pitch);
}

/* ------------------------------------------------------------------ lists */

export interface ListRow {
  id: number;
  name: string;
  createdAt: string;
  count: number;
  byStatus: Record<string, number>;
}

export function getLists(): ListRow[] {
  const lists = db()
    .prepare("SELECT l.*, COUNT(li.place_id) AS n FROM lists l LEFT JOIN list_items li ON li.list_id = l.id GROUP BY l.id ORDER BY l.id DESC")
    .all() as Row[];
  const statusRows = db()
    .prepare("SELECT list_id, status, COUNT(*) AS n FROM list_items GROUP BY list_id, status")
    .all() as { list_id: number; status: string; n: number }[];
  return lists.map((l) => ({
    id: l.id as number,
    name: l.name as string,
    createdAt: l.created_at as string,
    count: l.n as number,
    byStatus: Object.fromEntries(statusRows.filter((s) => s.list_id === l.id).map((s) => [s.status, s.n])),
  }));
}

export function getList(id: number): ListRow | null {
  return getLists().find((l) => l.id === id) ?? null;
}

export function createList(name: string): number {
  return Number(db().prepare("INSERT INTO lists (name) VALUES (?)").run(name).lastInsertRowid);
}

export function renameList(id: number, name: string) {
  db().prepare("UPDATE lists SET name = ? WHERE id = ?").run(name, id);
}

export function deleteList(id: number) {
  db().prepare("DELETE FROM lists WHERE id = ?").run(id);
}

export function addToList(listId: number, placeIds: string[]): number {
  const stmt = db().prepare("INSERT OR IGNORE INTO list_items (list_id, place_id) VALUES (?, ?)");
  let added = 0;
  db().transaction(() => placeIds.forEach((pid) => (added += stmt.run(listId, pid).changes)))();
  return added;
}

export function removeFromList(listId: number, placeIds: string[]) {
  const stmt = db().prepare("DELETE FROM list_items WHERE list_id = ? AND place_id = ?");
  db().transaction(() => placeIds.forEach((pid) => stmt.run(listId, pid)))();
}

export function updateListItem(listId: number, placeId: string, patch: { status?: LeadStatus; notes?: string }) {
  if (patch.status !== undefined)
    db()
      .prepare("UPDATE list_items SET status = ?, updated_at = datetime('now') WHERE list_id = ? AND place_id = ?")
      .run(patch.status, listId, placeId);
  if (patch.notes !== undefined)
    db()
      .prepare("UPDATE list_items SET notes = ?, updated_at = datetime('now') WHERE list_id = ? AND place_id = ?")
      .run(patch.notes, listId, placeId);
}

export function leadsForList(listId: number, profileHash: string): Lead[] {
  const rows = db()
    .prepare(
      `SELECT * FROM (${LEAD_SELECT}) x JOIN (SELECT place_id, status AS list_status, notes AS list_notes, added_at
        FROM list_items WHERE list_id = @listId) li ON li.place_id = x.id ORDER BY li.added_at DESC`,
    )
    .all({ listId, profileHash }) as Row[];
  return rows.map(toLead);
}
