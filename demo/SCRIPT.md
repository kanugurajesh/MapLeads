# MapLeads: demo video script

**Format:** 1920×1080 MP4, silent with burned-in captions (LinkedIn autoplays muted), about 2½ minutes.
**Story:** a founder sells WhatsApp appointment-reminder software to dental clinics. In a couple of minutes, MapLeads
takes them from "who should I call?" to a scored, enriched, exportable list of 200 dental clinics across Bengaluru.
**Recorded live** against the real app (real Google Maps + Gemini calls) by `record.mjs`. Long waits (the search,
website crawling, AI scoring) are sped up in the final cut and marked with a ⏩ badge.

| # | Scene | On screen | Caption |
|---|-------|-----------|---------|
| 1 | **Hook**: home page | Hero with the tiled map and pins dropping | *Turn Google Maps into a list of businesses to call.* |
| 2 | Territory | Scroll to the radius → country scale list | *Search a PIN code, a city, a district, a state or a whole country.* |
| 3 | Lead anatomy | Scroll to "Everything you need before the first call" | *Every lead: phone, website, emails, socials, rating, and an AI fit score.* |
| 4 | How it works | Scroll to the 4 steps | *Search → Enrich → Score → Work the list. Let's do it for real.* |
| 5 | Open the app | Scroll up, click **Start a search** | *Step 1: describe who you want to sell to, in plain English.* |
| 6 | AI search | Type "Dental clinics in Bangalore rated above 4 with a website", click **Understand & preview** | *Gemini turns the sentence into a structured search.* |
| 7 | Cost preview | Plan card: area, tiles, filters, request budget, cost | *You see the area, filters and cost before a single paid request runs.* |
| 8 | Live search ⏩ | Click **Run search**; coverage map scans and splits tiles, leads pop in, KPIs count up | *Live coverage map: busy tiles split to get past Google's 60-result cap.* |
| 9 | Dashboard | KPI tiles, leads by category / locality | *A dashboard for every search.* |
| 10 | Table + map | Scroll to table, sort by rating, click a row | *Sort, filter, and see every lead on the map.* |
| 11 | Lead panel | Drawer: Call / WhatsApp / Directions / Maps, then **Load from Google** for reviews | *One tap to call, WhatsApp or get directions. Reviews and services on demand.* |
| 12 | Enrichment ⏩ | **Find emails & socials**; mail icons light up; "With email" KPI rises | *MapLeads visits each website (respecting robots.txt) for emails and social profiles.* |
| 13 | Settings | Type the product profile, **Save settings** | *Step 3: tell it what you sell.* |
| 14 | AI scoring ⏩ | Back to the search, **AI score & pitch**, sort by AI score | *Gemini scores every lead 0–100 for your offering.* |
| 15 | AI pitch | Open the top lead: score, reason and opening line | *…with the reason, and a personalised opening line.* |
| 16 | Save to list | Filter **AI score 85+** (falls back to 70+/50+ if few leads qualify), **Save to list** → "Bangalore dentists – outreach" | *Step 4: save the best leads to a list.* |
| 17 | Pipeline | Lead lists → open list → open lead, stage **contacted**, add a note | *Track each lead from new → contacted → won, with notes.* |
| 18 | Export | Click **Excel** (also PDF / CSV) | *Export to Excel, PDF or CSV. Clickable links, filters kept.* |
| 19 | Outro | End card | **MapLeads**: free to use. Runs on your machine with your own API key. github.com/kanugurajesh/MapLeads |

## LinkedIn post

**Post** (attach the video natively and set `out/cover.jpg` as the thumbnail):

```
Selling your SaaS or service to local businesses, but stuck finding who to contact?

They're all on Google Maps. I built a free tool that turns a Maps search into a lead list you can start calling today.

In the video I type one sentence:
"Dental clinics in Bangalore rated above 4 with a website"

A few minutes later I have:
→ 200 clinics, found with 19 API calls
→ phone, website, rating and opening hours for each
→ 84 email addresses, pulled from the clinics' own websites
→ a score from 0 to 100 for how well each one fits what I sell
→ a first message written for each clinic

Google Maps normally stops at 60 results per search. MapLeads gets around that by splitting the city into tiles, and splitting any tile again when it hits 60. You can watch it happen on the map.

It runs on your own laptop with your own Google API key, so the leads stay with you. It also shows the cost before it spends anything. This whole search fit inside Google's free tier.

It's called MapLeads, and it's free to use. Link in the first comment.

If you sell to local businesses, which industry would you search first?

#saas #sales #leadgeneration
```

**First comment** (post it yourself right after publishing):

```
Try it here: https://github.com/kanugurajesh/MapLeads
Setup takes a few minutes with your own Google Maps API key. Feedback and ideas welcome.
```

## Re-recording

```
cd demo
npm install
node record.mjs      # drives the app on http://localhost:3000, writes out/frames + out/timeline.json
node render.mjs      # builds out/mapleads-demo.mp4 (needs ffmpeg on PATH)
```

The recording uses real API calls: up to 30 Text Search requests (the recorded run used 19 for 200 clinics),
1 Place Details request, a few geocoding calls and ~15 Gemini calls. That is well inside Google's monthly free tier.

Gemini steps (preview, scoring) are retried if Gemini returns 503/429, and the failed attempts are cut from the video.
On the free tier (15 requests/minute) scoring 200 leads can need a retry; after retries the app's notice shows only
the last attempt's count, so check it before publishing.

Note: a re-run reuses cached enrichment and AI scores for places already found, so "Find emails" and "AI score"
have little to do the second time. Use a different query (or a fresh `data/mapleads.db`) for a clean take.
