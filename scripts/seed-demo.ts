/**
 * Seeds clearly-labelled DEMO data so you can explore the dashboard without API keys.
 * Usage: npm run demo:seed
 */
import { addSearchResults, createSearch, updateSearch } from "../src/lib/repo";
import { SearchSpec, type Place } from "../src/lib/types";

const AREAS = ["Madhapur", "Gachibowli", "Kondapur", "Jubilee Hills", "Banjara Hills", "Kukatpally"];
const KINDS = ["Hospital", "Multispeciality Hospital", "Children's Hospital", "Eye Hospital"];

function rand(seed: number) {
  const x = Math.sin(seed) * 10000;
  return x - Math.floor(x);
}

const places: Place[] = Array.from({ length: 48 }, (_, i) => {
  const area = AREAS[i % AREAS.length];
  const hasSite = rand(i + 1) > 0.35;
  return {
    id: `demo_place_${i + 1}`,
    name: `Demo ${KINDS[i % KINDS.length]} ${i + 1}`,
    address: `${10 + i}, Demo Road, ${area}, Hyderabad, Telangana 5000${(i % 90) + 10}, India`,
    lat: 17.38 + rand(i + 7) * 0.12,
    lng: 78.33 + rand(i + 13) * 0.16,
    phone: rand(i + 3) > 0.15 ? `040 ${String(20000000 + i * 1371).slice(0, 8)}` : null,
    intlPhone: rand(i + 3) > 0.15 ? `+91 40 ${String(20000000 + i * 1371).slice(0, 8)}` : null,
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

const spec = SearchSpec.parse({ keyword: "hospitals", location: { text: "Hyderabad", country: "IN" } });
const id = createSearch("DEMO DATA - hospitals in Hyderabad", spec, "Hyderabad, Telangana, India (demo)");
addSearchResults(id, places);
updateSearch(id, {
  status: "done",
  found: places.length,
  requestsUsed: 0,
  tilesDone: 1,
  tilesQueued: 1,
  message: "Demo data (not from Google). Run a real search once your API key is set.",
  finished: true,
});
console.log(`Seeded demo search #${id} with ${places.length} fictional places.`);
