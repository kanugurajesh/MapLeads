# MapLeads

[![Buy Me a Coffee](https://img.shields.io/badge/Buy%20Me%20a%20Coffee-support-FFDD00?logo=buymeacoffee&logoColor=black)](https://buymeacoffee.com/rajeshkanugu)

Find businesses on Google Maps to sell to: hospitals, real estate agents, companies, shops, anything listed on Maps.
Search by **PIN code, city, area, district, state or country** (or a radius around a point). For each business you get
**phone (click to call / WhatsApp), directions, website, rating, hours, reviews and services**, plus **emails and social
profiles** found on its website. Work the leads in a dashboard (table + map) and export them to **Excel, PDF or CSV**.

## Features
- **Flexible search**: type plain English ("dental clinics in 560034 rated above 4 with a website", which needs Gemini)
  or use the form. Filters: place type, min rating/reviews, has phone/website, open now, hide closed.
- **Area coverage beyond Google's 60-result limit**: large areas (a state or a country) are split into tiles, and any
  tile that hits Google's cap is split again. A **request budget** caps the cost, and you see a **cost preview** before
  anything runs.
- **Dashboard**: KPI tiles, leads by category/locality, sortable and filterable table, map, and lead detail panel.
- **Enrichment**: crawls each business website (home page + contact/about pages, respects robots.txt) for emails,
  phones, Facebook/Instagram/LinkedIn/X/YouTube/WhatsApp.
- **AI scoring (Gemini)**: describe what you sell in Settings. Each lead gets a 0-100 fit score, a reason, and a
  personalised opening line.
- **Lead lists**: save leads from searches, track them through new → contacted → interested → won/lost, add notes,
  and export.
- **Exports**: Excel (clickable links, frozen header, autofilter, Summary sheet), PDF report, CSV. Exports respect
  your current filters or selection.
- Runs locally. Data is stored in `data/mapleads.db` (SQLite).

## Setup
1. Install Node.js 20+ and run `npm install`.
2. Create a Google Cloud project and enable billing, then enable **Places API (New)** and **Geocoding API**. Create an
   API key and restrict it to those two APIs. **Set a budget alert** in Google Cloud Billing.
3. Optional: get a Gemini API key at https://aistudio.google.com/apikey
4. `cp .env.example .env.local` and fill in the keys.
5. Start the app with `npm run dev` and open http://localhost:3000

Want to try the UI without keys? Run `npm run demo:seed` to add a search with fictional demo businesses.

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

## Project layout
```
src/lib/google/      Places API (New) + Geocoding client, field masks & pricing
src/lib/search/      tiling engine (engine.ts, tiles.ts) and background jobs/cost planner (jobs.ts)
src/lib/enrich/      website crawler + email/social extraction
src/lib/ai/          Gemini query parsing + lead scoring
src/lib/export/      Excel / PDF / CSV
src/lib/repo.ts      SQLite data access (db.ts = schema)
src/app/api/         route handlers
src/components/      UI (SearchPanel, LeadsWorkspace, LeadDrawer, LeadsMap …)
```

## Responsible use
- Google Maps Platform terms limit how long Places content may be cached, and how it may be used. Keep results for your
  own prospecting, and refresh or delete old searches.
- Follow anti-spam and data-protection laws (e.g. India's DPDP Act, GDPR, CAN-SPAM) when you contact businesses.
