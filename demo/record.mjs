// Records the MapLeads demo against the running app (http://localhost:3000).
// Output: out/frames/*.jpg + out/timeline.json. Then run render.mjs to build the MP4.
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const OUT = path.resolve(process.env.OUT_DIR ?? "out");
// LANDING_ONLY=1 records just the home page scenes; OUTRO_ONLY=1 just the end card (for re-splicing a take).
const FRAMES = path.join(OUT, "frames");
const W = 1440;
const H = 810;
const DSF = 1920 / W; // frames come out at 1920x1080

const QUERY = "Dental clinics in Bangalore rated above 4 with a website";
const PROFILE =
  "WhatsApp appointment reminders and patient-recall software for dental clinics in India. " +
  "Cuts no-shows and brings back patients who are due for a check-up or cleaning.";
const LIST_NAME = "Bangalore dentists – outreach";
const NOTE = "Spoke to the front desk. Demo booked with the doctor for Tuesday, 11 am.";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const now = () => Date.now() / 1000;
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

// ------------------------------------------------------------------ overlay (runs in the page)
const OVERLAY = String.raw`(() => {
  if (window.__demo) return;
  const css = ${"`"}
    nextjs-portal, [data-nextjs-toast], #__next-build-watcher { display: none !important; }
    #__demo { position: fixed; inset: 0; pointer-events: none; z-index: 2147483647; font-family: "Geist", "Segoe UI", system-ui, sans-serif; }
    #__cap { position: absolute; left: 0; right: 0; margin: 0 auto; width: fit-content; bottom: 26px; transform: translateY(8px); opacity: 0;
      display: flex; align-items: center; gap: 14px; max-width: 1240px; padding: 13px 22px 13px 14px;
      background: rgba(15, 26, 48, 0.94); color: #fff; border-radius: 14px; box-shadow: 0 18px 40px -12px rgba(0,0,0,.45);
      transition: opacity .28s ease, transform .28s ease; font-size: 20px; line-height: 1.35; font-weight: 500; letter-spacing: -0.005em; }
    #__cap.on { opacity: 1; transform: none; }
    #__cap.nostep { padding-left: 22px; }
    #__capstep { flex: none; padding: 5px 10px; border-radius: 8px; background: #2563eb; font-size: 13px; font-weight: 700;
      letter-spacing: .06em; text-transform: uppercase; white-space: nowrap; }
    #__cap.nostep #__capstep { display: none; }
    #__cur { position: absolute; left: 0; top: 0; width: 26px; height: 26px; transform: translate(-100px, -100px); will-change: transform;
      filter: drop-shadow(0 2px 3px rgba(0,0,0,.35)); }
    .__ripple { position: absolute; width: 44px; height: 44px; margin: -22px 0 0 -22px; border-radius: 50%;
      border: 3px solid rgba(37, 99, 235, .85); background: rgba(37, 99, 235, .18); animation: __rip .55s ease-out forwards; }
    @keyframes __rip { from { transform: scale(.3); opacity: 1; } to { transform: scale(1.35); opacity: 0; } }
    #__ff { position: absolute; top: 18px; right: 18px; padding: 7px 13px; border-radius: 999px; background: rgba(15,26,48,.9);
      color: #fff; font-size: 14px; font-weight: 600; opacity: 0; transition: opacity .2s; }
    #__ff.on { opacity: 1; }
    #__toast { position: absolute; top: 18px; left: 50%; transform: translate(-50%, -8px); opacity: 0; padding: 11px 18px;
      border-radius: 12px; background: #065f46; color: #fff; font-size: 16px; font-weight: 600; transition: all .25s;
      box-shadow: 0 12px 30px -10px rgba(0,0,0,.4); }
    #__toast.on { opacity: 1; transform: translate(-50%, 0); }
  ${"`"};
  const cursor = '<svg viewBox="0 0 24 24" width="26" height="26"><path d="M4 2.5 L4 19.5 L8.6 15.4 L11.6 22 L14.6 20.7 L11.7 14.2 L18 14.2 Z" fill="#111827" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/></svg>';
  const state = { x: -100, y: -100 };
  function mount() {
    if (document.getElementById("__demo")) return;
    const root = document.createElement("div");
    root.id = "__demo";
    root.innerHTML = "<style>" + css + "</style>" +
      '<div id="__cap" class="nostep"><span id="__capstep"></span><span id="__captext"></span></div>' +
      '<div id="__ff">⏩ Sped up</div><div id="__toast"></div><div id="__cur">' + cursor + "</div>";
    document.documentElement.appendChild(root);
    place();
  }
  function place() {
    const c = document.getElementById("__cur");
    if (c) c.style.transform = "translate(" + (state.x - 4) + "px," + (state.y - 2) + "px)";
  }
  document.addEventListener("mousemove", (e) => { state.x = e.clientX; state.y = e.clientY; place(); }, true);
  document.addEventListener("mousedown", (e) => {
    const root = document.getElementById("__demo"); if (!root) return;
    const r = document.createElement("div"); r.className = "__ripple";
    r.style.left = e.clientX + "px"; r.style.top = e.clientY + "px";
    root.appendChild(r); setTimeout(() => r.remove(), 600);
  }, true);
  let capTimer;
  window.__demo = {
    mount,
    cursor(x, y) { state.x = x; state.y = y; place(); },
    caption(step, text) {
      mount();
      const cap = document.getElementById("__cap");
      clearTimeout(capTimer);
      cap.classList.remove("on");
      capTimer = setTimeout(() => {
        if (!text) return;
        document.getElementById("__capstep").textContent = step || "";
        document.getElementById("__captext").textContent = text;
        cap.classList.toggle("nostep", !step);
        cap.classList.add("on");
      }, cap.textContent.trim() ? 260 : 0);
    },
    ff(on) { mount(); document.getElementById("__ff").classList.toggle("on", on); },
    toast(text) {
      mount();
      const t = document.getElementById("__toast"); t.textContent = text; t.classList.add("on");
      setTimeout(() => t.classList.remove("on"), 2600);
    },
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mount); else mount();
})();`;

// ------------------------------------------------------------------ recorder
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(FRAMES, { recursive: true });

const timeline = { frames: [], markers: [], segments: [] };
const mark = (name) => timeline.markers.push({ name, t: now() });
let segStart = null;

const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({
  viewport: { width: W, height: H },
  deviceScaleFactor: DSF,
  acceptDownloads: true,
  userAgent:
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36",
  locale: "en-IN",
  timezoneId: "Asia/Kolkata",
});
await context.addInitScript(OVERLAY);
const page = await context.newPage();
page.setDefaultTimeout(30_000);

// Warm up every route so Next dev compiles them before the camera rolls.
console.log("warming up routes…");
for (const p of ["/", "/search", "/searches", "/searches/1", "/lists", "/lists/999999", "/settings", "/"]) {
  await page.goto(BASE + p, { waitUntil: "networkidle" }).catch(() => {});
}

const cdp = await context.newCDPSession(page);
let writing = Promise.resolve();
cdp.on("Page.screencastFrame", ({ data, metadata, sessionId }) => {
  const file = `f${String(timeline.frames.length).padStart(6, "0")}.jpg`;
  timeline.frames.push({ file, t: metadata.timestamp });
  const buf = Buffer.from(data, "base64");
  writing = writing.then(() => fs.promises.writeFile(path.join(FRAMES, file), buf));
  cdp.send("Page.screencastFrameAck", { sessionId }).catch(() => {});
});

// ---------------------------------------------------------------- helpers
let mouse = { x: W * 0.62, y: H * 0.55 };

async function caption(step, text) {
  await page.evaluate(([s, t]) => window.__demo?.caption(s, t), [step, text]).catch(() => {});
}
async function toast(text) {
  await page.evaluate((t) => window.__demo?.toast(t), text).catch(() => {});
}
async function syncCursor() {
  await page.evaluate(([x, y]) => window.__demo?.cursor(x, y), [mouse.x, mouse.y]).catch(() => {});
}
async function moveTo(x, y, ms = 650) {
  const from = { ...mouse };
  const dist = Math.hypot(x - from.x, y - from.y);
  const dur = Math.max(220, Math.min(ms, 250 + dist * 0.9));
  const steps = Math.max(10, Math.round(dur / 16));
  for (let i = 1; i <= steps; i++) {
    const e = ease(i / steps);
    await page.mouse.move(from.x + (x - from.x) * e, from.y + (y - from.y) * e);
    await sleep(dur / steps);
  }
  mouse = { x, y };
}
/** Smoothly scrolls an element (or the window) by dy pixels. */
async function scrollBy(dy, ms = 900, selector = null) {
  await page.evaluate(
    ([dy, ms, selector]) =>
      new Promise((resolve) => {
        const el = selector ? document.querySelector(selector) : null;
        const get = () => (el ? el.scrollTop : window.scrollY);
        const set = (v) => (el ? (el.scrollTop = v) : window.scrollTo(0, v));
        const start = get();
        const t0 = performance.now();
        const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
        const step = (now) => {
          const t = Math.min(1, (now - t0) / ms);
          set(start + dy * ease(t));
          if (t < 1) requestAnimationFrame(step);
          else resolve();
        };
        requestAnimationFrame(step);
      }),
    [dy, ms, selector],
  );
}
/** Scrolls the window so the element's top sits at `topPx` from the top of the viewport. */
async function scrollToEl(locator, topPx = 90, ms = 1000) {
  const box = await locator.boundingBox();
  if (!box) return;
  const max = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight - scrollY);
  const dy = Math.min(box.y - topPx, max);
  if (Math.abs(dy) > 4) await scrollBy(dy, ms);
}
/** Makes sure an element is comfortably on screen (above the caption bar). */
async function ensureVisible(locator) {
  const box = await locator.boundingBox();
  if (!box) return;
  if (box.y < 70 || box.y + box.height > H - 120) await scrollToEl(locator, Math.round(H * 0.35));
}
async function hover(locator, opts = {}) {
  await locator.waitFor({ state: "visible" });
  await ensureVisible(locator);
  const b = await locator.boundingBox();
  await moveTo(b.x + b.width * (opts.fx ?? 0.5), b.y + b.height * (opts.fy ?? 0.5), opts.ms);
}
async function click(locator, opts = {}) {
  await hover(locator, opts);
  await sleep(opts.pause ?? 180);
  await page.mouse.down();
  await sleep(80);
  await page.mouse.up();
  await sleep(opts.after ?? 350);
}
async function type(text, delay = 42) {
  await page.keyboard.type(text, { delay });
}
function fastStart(target) {
  segStart = { start: now(), target };
  return page.evaluate(() => window.__demo?.ff(true)).catch(() => {});
}
function fastEnd() {
  if (segStart) timeline.segments.push({ ...segStart, end: now() });
  segStart = null;
  return page.evaluate(() => window.__demo?.ff(false)).catch(() => {});
}
/** Clicks until `ok` shows. Failed attempts (e.g. a Gemini 503) are cut from the final video. */
async function clickUntil(btn, ok, { tries = 6, timeout = 180_000 } = {}) {
  const err = page.locator("div.bg-red-50");
  for (let i = 0; i < tries; i++) {
    const t0 = now();
    await click(btn);
    const r = await Promise.race([
      ok.waitFor({ timeout }).then(() => "ok"),
      err.first().waitFor({ timeout }).then(() => "err"),
    ]);
    if (r === "ok") return;
    console.warn(`attempt ${i + 1} failed: ${await err.first().innerText().catch(() => "")}`);
    await sleep(5000 * (i + 1));
    timeline.segments.push({ start: t0, end: now(), cut: true });
  }
  throw new Error("gave up after retries");
}
async function api(p) {
  const r = await fetch(BASE + p);
  return r.json();
}
async function waitFor(fn, { timeout = 120_000, every = 1000 } = {}) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeout) {
    if (await fn()) return true;
    await sleep(every);
  }
  console.warn("waitFor timed out");
  return false;
}

// ================================================================ THE DEMO
if (process.env.OUTRO_ONLY) {
  await page.goto("about:blank");
  await cdp.send("Page.startScreencast", { format: "jpeg", quality: 90, maxWidth: 1920, maxHeight: 1080, everyNthFrame: 1 });
  mark("start");
  await outro();
  await finish();
}

// Scene 1: home page
await page.goto(BASE + "/", { waitUntil: "commit" });
await cdp.send("Page.startScreencast", { format: "jpeg", quality: 90, maxWidth: 1920, maxHeight: 1080, everyNthFrame: 1 });
await page.waitForLoadState("domcontentloaded");
mark("start");
await syncCursor();
await page.waitForLoadState("networkidle");
await sleep(600);
await caption(null, "MapLeads turns Google Maps into a list of businesses to call.");
await sleep(1400);
await hover(page.getByText("Lakeview Dental Studio"), { ms: 900 });
await sleep(2200);

// Scene 2-4: scroll the story
await caption(null, "Search a PIN code, a city, a district, a state or a whole country.");
await scrollToEl(page.getByRole("heading", { name: "Search the territory you actually sell into." }), 110, 1300);
await hover(page.getByText("Real estate agents in Telangana"), { ms: 800 });
await sleep(2600);

await caption(null, "Every lead comes with phone, website, emails, socials, rating, and an AI fit score.");
await scrollToEl(page.getByRole("heading", { name: "Everything you need before the first call, in one row." }), 120, 1200);
await sleep(3200);

await caption(null, "Search → Enrich → Score → Work the list. Let's run it for real.");
await scrollToEl(page.locator("#how"), 40, 1200);
await sleep(3200);

// Scene 5: open the app
await caption(null, null);
await scrollBy(-(await page.evaluate(() => scrollY)), 1300);
await click(page.getByRole("link", { name: "Start a search" }));
await page.waitForURL("**/search");
if (process.env.LANDING_ONLY) {
  await sleep(1500);
  await finish();
}
const textarea = page.locator("textarea");
await textarea.waitFor();
await page.getByRole("button", { name: "Ask in plain English" }).and(page.locator(":not([disabled])")).waitFor();
await sleep(500);

// Scene 6: plain-English search
await caption("Step 1 · Search", "Describe who you want to sell to, in plain English.");
await sleep(900);
await click(textarea, { fx: 0.3 });
await type(QUERY, 38);
await sleep(600);
await caption("Step 1 · Search", "Gemini turns the sentence into a structured search: type, area and filters.");
await clickUntil(page.getByRole("button", { name: "Understand & preview" }), page.getByText("Search preview"));
await sleep(400);

// Scene 7: cost preview
const planCard = page.locator("div", { has: page.getByText("Search preview") }).filter({ has: page.getByRole("button", { name: "Run search" }) }).last();
await ensureVisible(planCard);
await caption("Step 1 · Search", "Area, filters and cost up front. Nothing paid runs until you press Run.");
await hover(page.getByText("rating ≥ 4"), { ms: 800 });
await sleep(1300);
await hover(page.getByText("Request budget"), { ms: 800 });
await sleep(2400);

if (process.env.PREVIEW_ONLY) await finish();

// Scene 8: live search
await click(page.getByRole("button", { name: "Run search" }));
await page.waitForURL(/\/searches\/\d+/);
const searchId = Number(page.url().match(/searches\/(\d+)/)[1]);
await caption("Live", "A live coverage map: busy tiles split again to get past Google's 60-result cap.");
await sleep(400);
await click(page.getByTitle("Map", { exact: true }), { after: 200 });
const keepMapInView = async () => {
  const dy = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight - scrollY);
  if (Math.abs(dy) > 8) await scrollBy(dy, 500);
};
await keepMapInView();
await fastStart(9);
await waitFor(
  async () => {
    await keepMapInView().catch(() => {});
    const d = await api(`/api/searches/${searchId}`);
    return d.search.status !== "running";
  },
  { timeout: 240_000, every: 700 },
);
await fastEnd();
await sleep(1200);
const result = await api(`/api/searches/${searchId}`);
console.log(`search ${searchId}: ${result.leads.length} leads, ${result.search.requestsUsed} requests`);
await caption("Live", `Done: ${result.leads.length} clinics found with ${result.search.requestsUsed} API requests. The faint grid shows what was covered.`);
await sleep(3200);

// Scene 9: dashboard
await click(page.getByTitle("Table + map", { exact: true }));
await caption("Dashboard", "A dashboard for every search: contact coverage, ratings, categories and localities.");
await scrollBy(-(await page.evaluate(() => scrollY)), 1100);
await hover(page.getByText("With phone", { exact: true }), { ms: 700 });
await sleep(1400);
await hover(page.getByText("Leads by locality"), { ms: 700 });
await sleep(2200);

// Scene 10: table + map
await caption("Dashboard", "Sort, filter and see every lead on the map.");
const table = page.locator("table");
await scrollToEl(table, 60, 1100);
await click(page.getByRole("button", { name: "Reviews" }));
await sleep(1500);
const firstRow = () => page.locator("tbody tr").first();
await hover(firstRow(), { fx: 0.25 });
await sleep(500);

// Scene 11: lead panel
await click(firstRow(), { fx: 0.25 });
const drawer = page.locator("aside");
await drawer.waitFor();
await sleep(600);
await caption("Lead", "One tap to call, WhatsApp or get directions.");
await hover(drawer.getByText("WhatsApp", { exact: true }), { ms: 700 });
await sleep(1200);
await hover(drawer.getByText("Directions", { exact: true }), { ms: 500 });
await sleep(1200);
await caption("Lead", "Description, services and the latest reviews, loaded from Google on demand.");
await click(drawer.getByRole("button", { name: /Load from Google|Refresh/ }));
await drawer.getByText(/Fetched /).waitFor({ timeout: 30_000 }).catch(() => {});
await sleep(600);
await scrollBy(520, 1600, "aside");
await sleep(2600);
await click(drawer.getByRole("button", { name: "Close" }));
await sleep(400);

// Scene 12: enrichment
const actions = page.getByText("Actions on");
await caption("Step 2 · Enrich", "MapLeads visits each business website (respecting robots.txt) for emails and social profiles.");
await click(page.getByRole("button", { name: /Find emails & socials/ }));
await scrollToEl(table, 60, 900);
await fastStart(7);
await waitFor(
  async () => {
    const d = await api(`/api/searches/${searchId}`);
    return d.leads.filter((l) => l.website).every((l) => l.enrichStatus === "done" || l.enrichStatus === "error");
  },
  { timeout: 300_000, every: 1500 },
);
await sleep(2600); // let the UI poll catch up
await fastEnd();
const enriched = (await api(`/api/searches/${searchId}`)).leads;
const withEmail = enriched.filter((l) => l.emails.length).length;
console.log(`enrichment: ${withEmail}/${enriched.length} with email`);
await scrollBy(-(await page.evaluate(() => scrollY)), 1000);
await hover(page.getByText("With email", { exact: true }), { ms: 700 });
await caption("Step 2 · Enrich", `${withEmail} of ${enriched.length} clinics now have an email address, plus their social profiles.`);
await sleep(3400);

// Scene 13: settings
await caption("Step 3 · Score", "Tell MapLeads what you sell.");
await click(page.getByRole("link", { name: "Settings" }));
await page.waitForURL("**/settings");
const profile = page.locator("textarea");
await profile.waitFor();
await sleep(500);
await click(profile, { fx: 0.3, fy: 0.3 });
await page.keyboard.press("Control+A");
await type(PROFILE, 16);
await sleep(500);
await click(page.getByRole("button", { name: "Save settings" }));
await page.getByText("Saved", { exact: true }).waitFor().catch(() => {});
await sleep(1100);

// Scene 14: AI scoring
await click(page.getByRole("link", { name: "History" }));
await page.waitForURL("**/searches");
await sleep(600);
await click(page.locator(`a[href="/searches/${searchId}"]`).first(), { fx: 0.2 });
await page.waitForURL(`**/searches/${searchId}`);
await actions.waitFor();
await sleep(500);
await caption("Step 3 · Score", "Gemini scores every lead from 0 to 100 for your product.");
await fastStart(4);
await clickUntil(page.getByRole("button", { name: "AI score & pitch" }), page.getByText(/AI scored|already scored/));
await fastEnd();
await sleep(500);
await scrollToEl(table, 60, 900);
await click(page.getByRole("button", { name: "AI", exact: true }));
await sleep(1600);

// Scene 15: AI pitch
await click(firstRow(), { fx: 0.25 });
await drawer.waitFor();
const aiBox = drawer.getByText(/Score \d+\/100/);
await aiBox.waitFor();
await sleep(300);
const aiTop = await aiBox.boundingBox();
const drawerTop = await drawer.boundingBox();
await scrollBy(Math.max(0, aiTop.y - drawerTop.y - 140), 900, "aside");
await caption("Step 3 · Score", "Each lead gets the reason for its score and a personalised opening line.");
await hover(aiBox, { ms: 700 });
await sleep(1200);
await hover(drawer.locator("p.italic").first(), { fx: 0.4, ms: 900 });
await sleep(3800);
await click(drawer.getByRole("button", { name: "Close" }));
await sleep(300);

// Scene 16: save the best leads to a list
const scored = (await api(`/api/searches/${searchId}`)).leads.map((l) => l.aiScore ?? 0);
const cut = [85, 70, 50].find((c) => scored.filter((s) => s >= c).length >= 4) ?? 50;
await caption("Step 4 · Work the list", `Keep the best ones: filter to AI score ${cut}+ and save them to a list.`);
const scoreSelect = page.locator("select", { has: page.locator("option", { hasText: "Any AI score" }) });
await click(scoreSelect, { after: 150 });
await scoreSelect.selectOption(String(cut));
await sleep(1300);
await click(page.getByRole("button", { name: "Save to list" }));
const dialogInput = page.getByPlaceholder("e.g. Hyderabad hospitals - Q1 outreach");
if (await dialogInput.isVisible().catch(() => false)) {
  await type(LIST_NAME, 34);
} else {
  // A list already exists: pick "+ New list…" first.
  await page.locator(".fixed select").selectOption("new");
  await dialogInput.waitFor();
  await click(dialogInput);
  await type(LIST_NAME, 34);
}
await sleep(400);
await click(page.getByRole("button", { name: "Save", exact: true }));
await page.getByText(/Created list|Added \d+ new leads/).waitFor();
await sleep(1600);

// Scene 17: pipeline
await caption("Step 4 · Work the list", "Track each lead from new to contacted to won, with notes.");
await click(page.getByRole("link", { name: "Lead lists" }));
await page.waitForURL("**/lists");
await sleep(900);
await click(page.getByRole("link", { name: new RegExp(LIST_NAME) }).first(), { fx: 0.3 });
await page.waitForURL(/\/lists\/\d+/);
await actions.waitFor();
await sleep(800);
await scrollToEl(table, 60, 900);
await click(firstRow(), { fx: 0.25 });
await drawer.waitFor();
const stage = drawer.locator("select");
await stage.waitFor();
const stTop = await stage.boundingBox();
const drTop = await drawer.boundingBox();
await scrollBy(Math.max(0, stTop.y - drTop.y - 200), 800, "aside");
await click(stage, { after: 150 });
await stage.selectOption("contacted");
await sleep(900);
const notes = drawer.getByPlaceholder(/Notes:/);
await click(notes);
await type(NOTE, 26);
await sleep(300);
await click(drawer.locator("h2").first(), { after: 200 }); // blur saves the note
await sleep(1500);
await click(drawer.getByRole("button", { name: "Close" }));
await sleep(900);

// Scene 18: export
await caption("Export", "Export to Excel, PDF or CSV, with clickable links and your filters kept.");
await scrollBy(-(await page.evaluate(() => scrollY)), 900);
await hover(page.getByRole("link", { name: "PDF" }), { ms: 700 });
await sleep(700);
await hover(page.getByRole("link", { name: "CSV" }), { ms: 500 });
await sleep(700);
const [download] = await Promise.all([page.waitForEvent("download"), click(page.getByRole("link", { name: "Excel" }))]);
await download.saveAs(path.join(OUT, download.suggestedFilename()));
await toast(`✓ ${download.suggestedFilename()} downloaded`);
await sleep(3000);
await caption(null, null);
await sleep(400);

// Scene 19: outro card
await outro();
await finish();

async function outro() {
await page.setContent(
  `<!doctype html><html><head><style>
  body{margin:0;height:100vh;display:grid;place-items:center;background:#15233f;color:#fff;font-family:"Segoe UI",system-ui,sans-serif;overflow:hidden}
  .w{text-align:center;animation:in .8s cubic-bezier(.2,.8,.2,1) both}
  .logo{display:inline-flex;align-items:center;gap:14px;font-size:52px;font-weight:800;letter-spacing:-.03em}
  .mark{display:grid;place-items:center;width:64px;height:64px;border-radius:16px;background:#2563eb}
  h2{margin:22px 0 0;font-size:30px;font-weight:600;color:#c3cbdb;letter-spacing:-.01em}
  ul{list-style:none;padding:0;margin:34px auto 0;display:flex;gap:14px;justify-content:center;flex-wrap:wrap;max-width:1000px}
  li{padding:10px 18px;border-radius:999px;background:rgba(255,255,255,.08);font-size:19px;animation:in .6s both}
  .url{margin-top:44px;font-size:26px;font-weight:600;color:#7fa6e8}
  .by{margin-top:10px;font-size:17px;color:#8f9bb3}
  @keyframes in{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}
  </style></head><body><div class="w">
  <div class="logo"><span class="mark"><svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8c0 3.613-3.869 7.429-5.393 8.795a1 1 0 0 1-1.214 0C9.87 15.429 6 11.613 6 8a6 6 0 0 1 12 0"/><circle cx="12" cy="8" r="2"/><path d="M8.714 14h-3.71a1 1 0 0 0-.948.683l-2.004 6A1 1 0 0 0 3 22h18a1 1 0 0 0 .948-1.316l-2-6a1 1 0 0 0-.949-.684h-3.712"/></svg></span>MapLeads</div>
  <h2>From "who should I call?" to a scored, enriched lead list in minutes.</h2>
  <ul>
    <li style="animation-delay:.25s">Free to use</li>
    <li style="animation-delay:.35s">Runs on your machine</li>
    <li style="animation-delay:.45s">Your own Google Maps key</li>
    <li style="animation-delay:.55s">Excel · PDF · CSV</li>
  </ul>
  <div class="url">github.com/kanugurajesh/MapLeads</div>
  <div class="by">Built by Rajesh Kanugu</div>
  </div></body></html>`,
);
await sleep(5500);
}

async function finish() {
  mark("end");
  await cdp.send("Page.stopScreencast");
  await writing;
  fs.writeFileSync(path.join(OUT, "timeline.json"), JSON.stringify(timeline, null, 1));
  console.log(`frames: ${timeline.frames.length}, duration: ${(timeline.markers.at(-1).t - timeline.markers[0].t).toFixed(1)}s`);
  await browser.close();
  process.exit(0);
}
