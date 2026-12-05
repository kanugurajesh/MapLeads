// Takes README screenshots from the running app (http://localhost:3000).
// Usage: node screenshots.mjs <searchId> <listId>   → writes ../docs/media/*.png
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const [searchId = "1", listId = "1"] = process.argv.slice(2);
const OUT = path.resolve("../docs/media");
fs.mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
await page.addInitScript(() => {
  const s = document.createElement("style");
  s.textContent = "nextjs-portal{display:none!important}";
  document.addEventListener("DOMContentLoaded", () => document.head.appendChild(s));
});
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const shot = async (name) => {
  await sleep(900); // let count-up and map tiles settle
  await page.screenshot({ path: path.join(OUT, `${name}.png`) });
  console.log("saved", name);
};
const scrollTo = (locator, top = 16) =>
  locator.evaluate((el, top) => window.scrollTo(0, el.getBoundingClientRect().top + scrollY - top), top);

// 1. Landing page
await page.goto(BASE + "/", { waitUntil: "networkidle" });
await sleep(1800);
await shot("landing");

// 2. Plain-English search with the cost preview (1 Gemini + 1 geocoding call; retried on 503/429)
await page.goto(BASE + "/search", { waitUntil: "networkidle" });
await page.getByRole("button", { name: "Ask in plain English" }).and(page.locator(":not([disabled])")).waitFor();
await page.locator("textarea").fill("Dental clinics in Bangalore rated above 4 with a website");
for (let i = 0; i < 5; i++) {
  await page.getByRole("button", { name: "Understand & preview" }).click();
  const ok = await Promise.race([
    page.getByText("Search preview").waitFor({ timeout: 60_000 }).then(() => true),
    page.locator("div.bg-red-50").waitFor({ timeout: 60_000 }).then(() => false),
  ]);
  if (ok) break;
  await sleep(15_000 * (i + 1));
}
await scrollTo(page.getByText("Find businesses to sell to"), 24);
await shot("search-preview");

// 3. Dashboard (KPIs + charts)
await page.goto(`${BASE}/searches/${searchId}`, { waitUntil: "networkidle" });
await page.getByText("Actions on").waitFor();
await shot("dashboard");

// 4. Table + map, sorted by AI score
await page.getByRole("button", { name: "AI", exact: true }).click();
await scrollTo(page.getByText("Actions on"), 16);
await sleep(1500);
await shot("table-map");

// 5. Lead panel with AI score and opening line
await page.locator("tbody tr").first().click();
await page.locator("aside").getByText(/Score \d+\/100/).waitFor();
await sleep(600);
await shot("lead-panel");
await page.locator("aside").getByRole("button", { name: "Close" }).click();
await sleep(500);

// 6. Coverage map (map-only view): the grid shows how the area was split into tiles
await page.getByTitle("Map", { exact: true }).click();
await scrollTo(page.getByText("Actions on"), 16);
await sleep(2500);
await shot("coverage-map");

// 7. Lead list with pipeline stage and notes
await page.goto(`${BASE}/lists/${listId}`, { waitUntil: "networkidle" });
await page.getByText("Actions on").waitFor();
const contacted = page.locator("tbody tr", { hasText: "contacted" }).first();
await scrollTo(page.getByText("Actions on"), 16);
await ((await contacted.count()) ? contacted : page.locator("tbody tr").first()).click();
const stage = page.locator("aside select");
await stage.waitFor();
await stage.evaluate((el) => el.scrollIntoView({ block: "center" }));
await shot("lead-list");

await browser.close();
