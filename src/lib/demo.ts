/**
 * Fictional, clearly-labelled demo data, so the app can be explored without API keys.
 * Used by `npm run demo:seed` and, automatically, by keyless demo deployments (see isDemoDeployment).
 */
import { profileHash } from "./ai/gemini";
import {
  addSearchResults,
  addToList,
  createList,
  createSearch,
  saveEnrichment,
  saveInsight,
  saveSettings,
  updateListItem,
  updateSearch,
} from "./repo";
import { SearchSpec, type Bounds, type LeadStatus, type Place, type SearchTile } from "./types";

/** A hosted deployment (Vercel) without a Google key, or MAPLEADS_DEMO=1: seed demo data, explain that search is off. */
export function isDemoDeployment(): boolean {
  if (process.env.MAPLEADS_DEMO === "1") return true;
  if (process.env.MAPLEADS_DEMO === "0") return false;
  return !!process.env.VERCEL && !process.env.GOOGLE_MAPS_API_KEY;
}

const AREAS = ["Madhapur", "Gachibowli", "Kondapur", "Jubilee Hills", "Banjara Hills", "Kukatpally"];
const KINDS = ["Hospital", "Multispeciality Hospital", "Children's Hospital", "Eye Hospital"];
const PROFILE = "We sell a cloud hospital management system (appointments, billing, pharmacy) to mid-sized hospitals.";
const AREA_BOUNDS: Bounds = { south: 17.38, west: 78.33, north: 17.5, east: 78.49 };

function rand(seed: number) {
  const x = Math.sin(seed) * 10000;
  return x - Math.floor(x);
}

function demoPlaces(): Place[] {
  return Array.from({ length: 48 }, (_, i) => {
    const area = AREAS[i % AREAS.length];
    const hasSite = rand(i + 1) > 0.35;
    const hasPhone = rand(i + 3) > 0.15;
    const number = String(20000000 + i * 1371).slice(0, 8);
    return {
      id: `demo_place_${i + 1}`,
      name: `Demo ${KINDS[i % KINDS.length]} ${i + 1}`,
      address: `${10 + i}, Demo Road, ${area}, Hyderabad, Telangana 5000${(i % 90) + 10}, India`,
      lat: AREA_BOUNDS.south + rand(i + 7) * (AREA_BOUNDS.north - AREA_BOUNDS.south),
      lng: AREA_BOUNDS.west + rand(i + 13) * (AREA_BOUNDS.east - AREA_BOUNDS.west),
      phone: hasPhone ? `040 ${number}` : null,
      intlPhone: hasPhone ? `+91 40 ${number}` : null,
      website: hasSite ? `https://demo-hospital-${i + 1}.example` : null,
      mapsUri: null,
      types: ["hospital", "health", "point_of_interest"],
      primaryType: "hospital",
      category: KINDS[i % KINDS.length],
      rating: Math.round((3.2 + rand(i + 21) * 1.8) * 10) / 10,
      reviewCount: Math.round(rand(i + 31) * 2400),
      priceLevel: null,
      businessStatus: "OPERATIONAL",
      hours: ["Monday: Open 24 hours", "Tuesday: Open 24 hours", "Wednesday: Open 24 hours"],
      locality: area,
      postalCode: `5000${(i % 90) + 10}`,
      region: "Telangana",
      country: "India",
    };
  });
}

/** A coverage grid like a real search leaves: the area split into four, two busy quarters split again. */
function demoTiles(places: Place[]): SearchTile[] {
  const quarters = (b: Bounds): Bounds[] => {
    const midLat = (b.south + b.north) / 2;
    const midLng = (b.west + b.east) / 2;
    return [
      { south: b.south, west: b.west, north: midLat, east: midLng },
      { south: b.south, west: midLng, north: midLat, east: b.east },
      { south: midLat, west: b.west, north: b.north, east: midLng },
      { south: midLat, west: midLng, north: b.north, east: b.east },
    ];
  };
  const count = (b: Bounds) =>
    places.filter((p) => p.lat != null && p.lng != null && p.lat >= b.south && p.lat < b.north && p.lng >= b.west && p.lng < b.east)
      .length;

  const tiles: SearchTile[] = [{ bounds: AREA_BOUNDS, depth: 0, status: "split", found: 0 }];
  quarters(AREA_BOUNDS).forEach((q, i) => {
    if (i < 2) {
      tiles.push({ bounds: q, depth: 1, status: "split", found: 0 });
      for (const c of quarters(q)) tiles.push({ bounds: c, depth: 2, status: "done", found: count(c) });
    } else {
      tiles.push({ bounds: q, depth: 1, status: "done", found: count(q) });
    }
  });
  return tiles;
}

/** Adds the demo search, website enrichment, AI scores and a lead list. Returns the search id. */
export function seedDemo(): number {
  const places = demoPlaces();
  saveSettings({ productProfile: PROFILE });
  const hash = profileHash(PROFILE);

  const spec = SearchSpec.parse({ keyword: "hospitals", location: { text: "Hyderabad", country: "IN" } });
  const id = createSearch("DEMO DATA - hospitals in Hyderabad", spec, "Hyderabad, Telangana, India (demo)");
  addSearchResults(id, places);

  places.forEach((p, i) => {
    if (p.website) {
      const domain = new URL(p.website).hostname;
      const socials: Record<string, string> = {};
      if (rand(i + 41) > 0.4) socials.facebook = `https://facebook.com/demohospital${i + 1}`;
      if (rand(i + 43) > 0.6) socials.instagram = `https://instagram.com/demohospital${i + 1}`;
      if (rand(i + 47) > 0.7) socials.linkedin = `https://linkedin.com/company/demo-hospital-${i + 1}`;
      saveEnrichment(p.id, {
        status: "done",
        emails: rand(i + 51) > 0.3 ? [`info@${domain}`, ...(rand(i + 53) > 0.6 ? [`admin@${domain}`] : [])] : [],
        socials,
        phones: p.phone ? [p.phone] : [],
      });
    } else {
      saveEnrichment(p.id, { status: "skipped", emails: [], socials: {}, phones: [] });
    }

    const big = (p.reviewCount ?? 0) > 800;
    const score = Math.round(
      30 + rand(i + 61) * 40 + (big ? 15 : 0) + ((p.rating ?? 0) > 4.2 ? 8 : 0) - (p.website ? 0 : 12),
    );
    saveInsight(p.id, hash, {
      score: Math.max(5, Math.min(score, 98)),
      reason: big
        ? `A busy ${p.category?.toLowerCase()} (${p.reviewCount} reviews), likely outgrowing manual billing.`
        : `A smaller ${p.category?.toLowerCase()} in ${p.locality}; a fit, but a smaller deal.`,
      pitch: `Hi, I noticed ${p.name} in ${p.locality} handles a lot of patients. We help hospitals your size cut front-desk wait times with one system for appointments, billing and pharmacy. Open to a 15-minute call?`,
    });
  });

  updateSearch(id, {
    status: "done",
    found: places.length,
    requestsUsed: 0,
    tilesDone: 10,
    tilesQueued: 10,
    tiles: demoTiles(places),
    message: "Demo data (not from Google). Run a real search once your API key is set.",
    finished: true,
  });

  const listId = createList("Demo: Hyderabad hospitals to call");
  const picks = places.filter((p) => p.phone).slice(0, 8);
  addToList(listId, picks.map((p) => p.id));
  const statuses: [LeadStatus, string][] = [
    ["contacted", "Called the front desk, asked for the admin manager."],
    ["interested", "Wants a demo next week."],
    ["won", "Signed a 1-year plan."],
    ["lost", "Already using another system."],
  ];
  statuses.forEach(([status, notes], i) => updateListItem(listId, picks[i].id, { status, notes }));

  return id;
}
