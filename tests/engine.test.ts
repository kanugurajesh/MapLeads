import { describe, expect, it } from "vitest";
import { runTiledSearch } from "@/lib/search/engine";
import { initialTiles, splitQuad, boundsSizeKm } from "@/lib/search/tiles";
import type { TextSearchParams } from "@/lib/google/places";
import type { Bounds, Place, ResolvedLocation, SearchTile } from "@/lib/types";
import { SearchSpec } from "@/lib/types";

function place(id: string, lat: number, lng: number, extra: Partial<Place> = {}): Place {
  return {
    id, name: id, address: null, lat, lng, phone: "123", intlPhone: "+91 123", website: "https://x.com",
    mapsUri: null, types: [], primaryType: null, category: "Hospital", rating: 4.2, reviewCount: 10,
    priceLevel: null, businessStatus: "OPERATIONAL", hours: null, locality: null, postalCode: null,
    region: null, country: null, ...extra,
  };
}

/** Fake Google: a dense grid of N x N places in [0,1]x[0,1]; returns up to 60 per rectangle, 20 per page. */
function fakeGoogle(n: number) {
  const all: Place[] = [];
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) all.push(place(`p${i}_${j}`, (i + 0.5) / n, (j + 0.5) / n));
  let calls = 0;
  const searchPage = async (p: TextSearchParams) => {
    calls++;
    const b = p.restriction!;
    const inside = all.filter((x) => x.lat! >= b.south && x.lat! < b.north && x.lng! >= b.west && x.lng! < b.east).slice(0, 60);
    const page = p.pageToken ? Number(p.pageToken) : 0;
    const slice = inside.slice(page * 20, page * 20 + 20);
    return { places: slice, nextPageToken: (page + 1) * 20 < inside.length ? String(page + 1) : null };
  };
  return { all, searchPage, calls: () => calls };
}

const unit: Bounds = { south: 0, west: 0, north: 1, east: 1 };
const resolved: ResolvedLocation = { label: "test", bounds: unit, center: { lat: 0.5, lng: 0.5 }, types: [] };

describe("tiles", () => {
  it("splits into four covering quadrants", () => {
    const q = splitQuad(unit);
    expect(q).toHaveLength(4);
    expect(q.every((b) => b.north - b.south === 0.5)).toBe(true);
  });

  it("uses one tile for small areas and a grid for large ones", () => {
    expect(initialTiles({ south: 17.4, west: 78.3, north: 17.45, east: 78.35 })).toHaveLength(1);
    const big = initialTiles({ south: 15.8, west: 77.2, north: 19.9, east: 81.3 }, { maxTiles: 20 });
    expect(big.length).toBeGreaterThan(1);
    expect(big.length).toBeLessThanOrEqual(20);
    expect(boundsSizeKm(big[0]).heightKm).toBeGreaterThan(40);
  });
});

describe("runTiledSearch", () => {
  it("finds every place by splitting saturated tiles, without duplicates", async () => {
    const g = fakeGoogle(15); // 225 places, cap 60 per query
    const found: Place[] = [];
    const spec = SearchSpec.parse({ keyword: "x", location: {}, maxRequests: 500, maxResults: 5000 });
    const res = await runTiledSearch(spec, resolved, { searchPage: g.searchPage, onPlaces: (p) => found.push(...p) }, { earlySplitKm: 1e9, minTileKm: 0.001 });
    expect(res.reason).toBe("complete");
    expect(new Set(found.map((p) => p.id)).size).toBe(found.length);
    expect(found.length).toBe(225);
  });

  it("reports a coverage map of every tile it scanned or split", async () => {
    const g = fakeGoogle(30); // dense enough that the first tiles hit the 60-result cap
    const snapshots: SearchTile[][] = [];
    const spec = SearchSpec.parse({ keyword: "x", location: {}, maxRequests: 500, maxResults: 5000 });
    const res = await runTiledSearch(
      spec,
      resolved,
      { searchPage: g.searchPage, onPlaces: () => {}, onTiles: (t) => snapshots.push(t) },
      { earlySplitKm: 1e9, minTileKm: 0.001 },
    );
    const final = snapshots.at(-1)!;
    expect(final).toHaveLength(res.progress.tilesQueued);
    expect(final.every((t) => t.status === "done" || t.status === "split")).toBe(true);
    expect(final.some((t) => t.status === "split")).toBe(true);
    // Children of a split tile are one level deeper and sit inside it.
    const child = final.find((t) => t.depth === 1)!;
    const parent = final.find(
      (t) =>
        t.status === "split" &&
        t.depth === 0 &&
        child.bounds.south >= t.bounds.south &&
        child.bounds.north <= t.bounds.north &&
        child.bounds.west >= t.bounds.west &&
        child.bounds.east <= t.bounds.east,
    )!;
    expect(parent).toBeDefined();
    expect(child.bounds.north - child.bounds.south).toBeCloseTo((parent.bounds.north - parent.bounds.south) / 2);
    // Every lead is credited to exactly one tile.
    expect(final.reduce((n, t) => n + t.found, 0)).toBe(res.progress.found);
    // A tile is reported as "scanning" before it finishes.
    expect(snapshots.some((s) => s.some((t) => t.status === "scanning"))).toBe(true);
  });

  it("stops at the request budget", async () => {
    const g = fakeGoogle(30);
    const found: Place[] = [];
    const spec = SearchSpec.parse({ keyword: "x", location: {}, maxRequests: 7, maxResults: 5000 });
    const res = await runTiledSearch(spec, resolved, { searchPage: g.searchPage, onPlaces: (p) => found.push(...p) });
    expect(res.reason).toBe("budget");
    expect(g.calls()).toBe(7);
    expect(res.progress.requestsUsed).toBe(7);
  });

  it("stops at max results and applies filters", async () => {
    const g = fakeGoogle(10);
    const found: Place[] = [];
    const spec = SearchSpec.parse({ keyword: "x", location: {}, maxRequests: 100, maxResults: 25 });
    const res = await runTiledSearch(spec, resolved, { searchPage: g.searchPage, onPlaces: (p) => found.push(...p) });
    expect(res.reason).toBe("max_results");
    expect(found).toHaveLength(25);

    const g2 = fakeGoogle(4);
    g2.all.forEach((p, i) => { if (i % 2) p.website = null; });
    const found2: Place[] = [];
    const spec2 = SearchSpec.parse({ keyword: "x", location: {}, filters: { hasWebsite: true } });
    await runTiledSearch(spec2, resolved, { searchPage: g2.searchPage, onPlaces: (p) => found2.push(...p) });
    expect(found2).toHaveLength(8);
  });

  it("can be cancelled", async () => {
    const g = fakeGoogle(30);
    let stop = false;
    const spec = SearchSpec.parse({ keyword: "x", location: {}, maxRequests: 500 });
    const res = await runTiledSearch(spec, resolved, {
      searchPage: async (p) => { stop = true; return g.searchPage(p); },
      onPlaces: () => {},
      shouldStop: () => stop,
    });
    expect(res.reason).toBe("cancelled");
    expect(g.calls()).toBe(1);
  });
});
