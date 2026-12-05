# MapLeads

[![Buy Me a Coffee](https://img.shields.io/badge/Buy%20Me%20a%20Coffee-support-FFDD00?logo=buymeacoffee&logoColor=black)](https://buymeacoffee.com/rajeshkanugu)

Find businesses on Google Maps to sell to: hospitals, real estate agents, companies, shops, anything listed on Maps.
Search by **PIN code, city, area, district, state or country** (or a radius around a point). For each business you get
**phone (click to call / WhatsApp), directions, website, rating, hours, reviews and services**, plus **emails and social
profiles** found on its website. Work the leads in a dashboard (table + map) and export them to **Excel, PDF or CSV**.

![MapLeads searching Bangalore for dental clinics: the coverage map splits busy tiles while leads appear](docs/media/live-search.gif)

## Demo

[![Watch the 3½-minute MapLeads demo](docs/media/demo-cover.jpg)](docs/media/mapleads-demo.mp4)

<!-- To play it inline instead: edit this file on github.com, drag docs/media/mapleads-demo.mp4 onto this line,
     and GitHub replaces it with a https://github.com/user-attachments/assets/… link that plays in the README. -->

One sentence in, 200 dental clinics out: the search, website enrichment, AI scoring and a saved, exported lead list,
recorded live against the real Google Places API and Gemini. The script is in [demo/SCRIPT.md](demo/SCRIPT.md).

## Screenshots

| | |
|---|---|
| ![Plain-English search with a cost preview before anything runs](docs/media/search-preview.jpg) | ![Dashboard: stat tiles, leads by category and by locality](docs/media/dashboard.jpg) |
| **Search in plain English.** Gemini fills in the search, and you see the area, filters and cost before any paid request runs. | **A dashboard for every search.** Contact coverage, average rating, and leads by category and locality. |
| ![Leads table sorted by AI score next to the map with the coverage grid](docs/media/table-map.jpg) | ![Lead panel with call, WhatsApp and directions, contact details, and the AI score with an opening line](docs/media/lead-panel.jpg) |
| **Table and map.** Sort and filter leads; the faint grid shows how the area was split into tiles. | **Lead panel.** One tap to call, WhatsApp or get directions, emails found on the website, and the AI fit score with a personalised opening line. |
| ![Lead list with a lead marked contacted and a note](docs/media/lead-list.jpg) | ![MapLeads landing page](docs/media/landing.jpg) |
| **Lead lists.** Move leads from new to contacted to won, add notes, and export. | **Landing page** at `/`. The app itself is at `/search`. |

## Features
- **Flexible search**: type plain English ("dental clinics in 560034 rated above 4 with a website", which needs Gemini)
  or use the form. Filters: place type, min rating/reviews, has phone/website, open now, hide closed.
- **Area coverage beyond Google's 60-result limit**: large areas (a state or a country) are split into tiles, and any
  tile that hits Google's cap is split again. A **request budget** caps the cost, and you see a **cost preview** before
  anything runs.
- **Live coverage map**: while a search runs, the map shows the tile being scanned, tiles splitting where an area is
  busy, tiles still queued, and each lead appearing as it is found. Afterwards the coverage stays as a faint grid, so
  areas a budget-limited search never reached are easy to spot.
- **Dashboard**: KPI tiles, leads by category/locality, sortable and filterable table, map, and lead detail panel.
- **Enrichment**: crawls each business website (home page + contact/about pages, respects robots.txt) for emails,
  phones, Facebook/Instagram/LinkedIn/X/YouTube/WhatsApp.
- **AI scoring (Gemini)**: describe what you sell in Settings. Each lead gets a 0-100 fit score, a reason, and a
  personalised opening line.
- **Lead lists**: save leads from searches, track them through new → contacted → interested → won/lost, add notes,
  and export.
- **Exports**: Excel (clickable links, frozen header, autofilter, Summary sheet), PDF report, CSV. Exports respect
  your current filters or selection.
- **Works on phones and tablets**: below 1024 px the sidebar becomes a top bar with a slide-out menu.
- **Motion with purpose**: page transitions, sliding panels, rows that move when you sort or filter, and stat tiles
  that count up. All of it is switched off when your system's "reduce motion" setting is on.
- Runs locally. Data is stored in `data/mapleads.db` (SQLite).

## Setup
1. Install Node.js 20+ and run `npm install`.
2. Create a Google Cloud project and enable billing, then enable **Places API (New)** and **Geocoding API**. Create an
   API key and restrict it to those two APIs. **Set a budget alert** in Google Cloud Billing.
3. Optional: get a Gemini API key at https://aistudio.google.com/apikey
4. `cp .env.example .env.local` and fill in the keys.
5. Start the app with `npm run dev` and open http://localhost:3000. The home page introduces the app; **Open app**
   (or `/search`) takes you to the search screen.

Want to try the UI without keys? Run `npm run demo:seed` to add a search with fictional demo businesses.

### Deploy a keyless demo to Vercel
Import the repo on [vercel.com/new](https://vercel.com/new) and deploy it **without adding any API keys**. With no
`GOOGLE_MAPS_API_KEY` set, the deployment runs as a demo: each server instance starts with fictional demo data (a
search, AI scores, emails and a lead list), live Google searches are turned off, and nothing can be charged. Changes
visitors make, such as list notes, last only until the instance restarts. Force demo mode on or off with
`MAPLEADS_DEMO=1` / `MAPLEADS_DEMO=0`.

Don't add your real keys to a public deployment: the app has no login, so anyone with the link could spend your Google
quota, and Vercel doesn't keep the SQLite database between restarts.

## Costs (approximate, check Google's pricing page)
| Action | Google SKU | Notes |
|---|---|---|
| Search page (≤20 results), full contact data | Text Search Enterprise | ~$35 / 1,000, 1,000 free / month |
| Search page, basic data (no phone/website) | Text Search Pro | ~$32 / 1,000, 5,000 free / month |
| "Load from Google" in a lead's panel (reviews, services) | Place Details Enterprise + Atmosphere | only when you click |
| Resolving a location | Geocoding | 1 per preview/search |

A pincode search usually takes 1-3 requests. A whole state can take hundreds, so use the request budget.
Website enrichment is free (no Google calls). Gemini calls are billed by Google AI separately.

## Scripts
- `npm run dev`: development server
- `npm run build && npm start`: production
- `npm test`: unit tests (tiling engine, extraction, AI parsing, exports)
- `npm run typecheck`, `npm run lint`
- `npm run demo:seed`: demo data
- Demo video: `cd demo && npm install && node record.mjs && node render.mjs` records the app running on
  port 3000 and renders `demo/out/mapleads-demo.mp4`. `node screenshots.mjs <searchId> <listId>` refreshes the
  screenshots in `docs/media/`. See [demo/SCRIPT.md](demo/SCRIPT.md).

## Project layout
```
src/lib/google/      Places API (New) + Geocoding client, field masks & pricing
src/lib/search/      tiling engine (engine.ts, tiles.ts) and background jobs/cost planner (jobs.ts)
src/lib/enrich/      website crawler + email/social extraction
src/lib/ai/          Gemini query parsing + lead scoring
src/lib/export/      Excel / PDF / CSV
src/lib/repo.ts      SQLite data access (db.ts = schema and migrations)
src/app/page.tsx     landing page (/)
src/app/(app)/       the app: /search, /searches, /lists, /settings (shares the sidebar layout)
src/app/api/         route handlers
src/components/      UI (SearchPanel, LeadsWorkspace, LeadDrawer, LeadsMap …)
demo/                demo video recorder (Playwright) and renderer (ffmpeg), plus the video script
docs/media/          README screenshots and GIF
```

Animation stack: React `<ViewTransition>` for page transitions (`components/PageTransition.tsx`),
[Motion](https://motion.dev) for panels, dialogs and table rows, and [NumberFlow](https://number-flow.barvian.me) for
the stat tiles.

## Tech stack
Next.js 16 (App Router) · React 19 · TypeScript · Tailwind CSS 4 · SQLite (better-sqlite3) · Leaflet + OpenStreetMap ·
Recharts · Google Places API (New) + Geocoding API · Gemini (`@google/genai`) · cheerio (website crawling) ·
ExcelJS / jsPDF (exports) · Vitest.

## Responsible use
- Google Maps Platform terms limit how long Places content may be cached, and how it may be used. Keep results for your
  own prospecting, and refresh or delete old searches.
- Follow anti-spam and data-protection laws (e.g. India's DPDP Act, GDPR, CAN-SPAM) when you contact businesses.

## Author
Built by **Rajesh Kanugu**: [GitHub](https://github.com/kanugurajesh) ·
[LinkedIn](https://www.linkedin.com/in/kanugurajesh/) · [rajeshkanugu.work@gmail.com](mailto:rajeshkanugu.work@gmail.com)

If MapLeads helps you, you can [buy me a coffee](https://buymeacoffee.com/rajeshkanugu) or star the
[repo](https://github.com/kanugurajesh/MapLeads).
