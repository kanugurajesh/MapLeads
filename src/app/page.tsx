import type { Metadata } from "next";
import Link from "next/link";
import type { CSSProperties } from "react";
import {
  ArrowRight,
  AtSign,
  Clock,
  Globe,
  KeyRound,
  MapPinned,
  MessageCircle,
  Navigation,
  Phone,
  Sparkles,
  Star,
} from "lucide-react";
import { BuyMeCoffee } from "@/components/BuyMeCoffee";
import { AUTHOR, AuthorLinks, GitHubIcon, PROJECT_URL } from "@/components/Contact";
import { PageTransition } from "@/components/PageTransition";

export const metadata: Metadata = {
  title: "MapLeads - turn Google Maps into a list of businesses to call",
  description:
    "Search Google Maps by PIN code, city, district, state or country. Get every matching business with phone, website, emails and socials, score each lead with AI, and export to Excel, PDF or CSV.",
};


const focusRing =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ink)]";

export default function Landing() {
  return (
    <PageTransition>
      <div
        className="landing min-h-screen bg-[var(--paper)] text-[var(--ink)]"
        style={
          {
            "--ink": "#15233f",
            "--ink-soft": "#4a5873",
            "--paper": "#f7f8f4",
            "--land": "#e6ebe1",
            "--water": "#bdd5e7",
            "--park": "#d2e2c6",
            "--pin": "#e2553b",
          } as CSSProperties
        }
      >
        <Header />
        <Hero />
        <Territory />
        <LeadAnatomy />
        <Steps />
        <Closing />
        <Footer />
      </div>
    </PageTransition>
  );
}

function Logo() {
  return (
    <Link href="/" className={`flex items-center gap-2 font-display text-lg font-semibold rounded-md ${focusRing}`}>
      <span className="grid place-items-center size-8 rounded-lg bg-blue-600 text-white">
        <MapPinned size={18} aria-hidden />
      </span>
      MapLeads
    </Link>
  );
}

function PrimaryCta({ children = "Open MapLeads" }: { children?: string }) {
  return (
    <Link
      href="/search"
      className={`inline-flex h-11 items-center gap-2 rounded-lg bg-blue-600 px-5 text-[15px] font-medium text-white hover:bg-blue-700 ${focusRing}`}
    >
      {children}
      <ArrowRight size={17} aria-hidden />
    </Link>
  );
}

function Header() {
  return (
    <header className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-6 py-5">
      <Logo />
      <nav className="flex items-center gap-2 sm:gap-5 text-sm">
        <a href="#how" className={`hidden md:inline text-[var(--ink-soft)] hover:text-[var(--ink)] rounded ${focusRing}`}>
          How it works
        </a>
        <a
          href={PROJECT_URL}
          target="_blank"
          rel="noopener noreferrer"
          className={`hidden md:inline text-[var(--ink-soft)] hover:text-[var(--ink)] rounded ${focusRing}`}
        >
          Source code
        </a>
        <span className="hidden sm:block">
          <BuyMeCoffee className="h-9 px-3 text-sm" />
        </span>
        <Link
          href="/search"
          className={`inline-flex h-9 items-center whitespace-nowrap rounded-md bg-[var(--ink)] px-3.5 font-medium text-white hover:bg-[#22355c] ${focusRing}`}
        >
          Open app
        </Link>
      </nav>
    </header>
  );
}

/* ------------------------------------------------------------------ hero */

function Hero() {
  return (
    <section className="mx-auto grid max-w-6xl items-center gap-12 px-6 pb-20 pt-8 lg:grid-cols-[1fr_1.15fr] lg:pt-14">
      <div className="max-w-xl">
        <h1 className="font-display text-[clamp(2.6rem,6vw,4.4rem)] font-bold leading-[0.98] tracking-[-0.035em]">
          Turn Google Maps into a list of businesses to call.
        </h1>
        <p className="mt-6 text-lg leading-relaxed text-[var(--ink-soft)]">
          Pick a PIN code, a city or a whole state. MapLeads finds every matching business with its phone, website,
          emails and social profiles, tells you which ones fit what you sell, and hands you a spreadsheet.
        </p>
        <div className="mt-8 flex flex-wrap items-center gap-3">
          <PrimaryCta>Start a search</PrimaryCta>
          <a
            href="#how"
            className={`inline-flex h-11 items-center rounded-lg border border-[#c9d1c2] px-5 text-[15px] font-medium hover:bg-white ${focusRing}`}
          >
            See how it works
          </a>
        </div>
        <p className="mt-6 text-sm text-[var(--ink-soft)]">
          Runs on your own computer with your Google Maps API key. Your leads never leave your machine.
        </p>
      </div>
      <HeroMap />
    </section>
  );
}

/** Pins: [x, y]. Dense in the top-right, which is why that tile gets split twice. */
const PINS: [number, number][] = [
  [80, 120],
  [175, 300],
  [120, 360],
  [235, 180],
  [330, 300],
  [400, 380],
  [470, 300],
  [520, 400],
  [310, 70],
  [350, 160],
  [395, 95],
  [440, 170],
  [520, 165],
  [455, 85],
  [470, 38],
  [508, 30],
  [540, 78],
  [520, 50],
  [545, 22],
];
const FEATURED: [number, number] = [300, 205];

function Pin({ x, y, i, featured = false }: { x: number; y: number; i: number; featured?: boolean }) {
  return (
    <g transform={`translate(${x} ${y})${featured ? " scale(1.35)" : ""}`}>
      <g className="pin-drop" style={{ animationDelay: `${300 + i * 55}ms` }}>
        <ellipse cx="0" cy="10" rx="5" ry="1.8" fill="#15233f" opacity="0.18" />
        <path
          d="M0-22c-6.6 0-12 5.2-12 11.6C-12-1.8 0 10 0 10S12-1.8 12-10.4C12-16.8 6.6-22 0-22z"
          fill={featured ? "#2563eb" : "var(--pin)"}
          stroke="#fff"
          strokeWidth="1.5"
        />
        <circle cx="0" cy="-10.5" r="4.2" fill="#fff" />
      </g>
    </g>
  );
}

function HeroMap() {
  return (
    <div className="relative">
      <svg
        viewBox="0 0 560 440"
        role="img"
        aria-label="A map split into search tiles. Busy tiles are split again, and pins drop onto every business found."
        className="w-full rounded-2xl border border-[#d5dccf] bg-[var(--land)] shadow-[0_30px_60px_-30px_rgba(21,35,63,0.35)]"
      >
        {/* park and river */}
        <rect x="36" y="238" width="120" height="78" rx="14" fill="var(--park)" />
        <path d="M-10 420 C 90 360, 150 420, 250 380 S 420 300, 570 330 L 570 450 L -10 450 Z" fill="var(--water)" />
        {/* major roads */}
        <g stroke="#fff" strokeLinecap="round" fill="none">
          <path d="M0 205 C 150 190, 300 230, 560 200" strokeWidth="11" />
          <path d="M268 0 C 255 120, 300 260, 285 440" strokeWidth="11" />
          <path d="M0 60 L 560 120" strokeWidth="6" />
          <path d="M130 0 L 205 440" strokeWidth="6" />
          <path d="M405 0 L 455 330" strokeWidth="6" />
          <path d="M300 300 L 560 270" strokeWidth="5" />
          <path d="M440 30 L 560 50" strokeWidth="4" />
          <path d="M480 0 L 500 120" strokeWidth="4" />
        </g>
        {/* search tiles: 2x2, top-right split again, its top-right split once more */}
        <g fill="none" stroke="var(--ink)" strokeWidth="1.4" strokeDasharray="5 5" className="tile-lines">
          <path d="M280 0 V440 M0 220 H560" />
          <path d="M420 0 V220 M280 110 H560" opacity="0.8" />
          <path d="M490 0 V110 M420 55 H560" opacity="0.65" />
        </g>
        <g fill="var(--ink)" fontSize="11" fontFamily="var(--font-geist-sans)" opacity="0.7">
          <text x="12" y="22">Tile 1</text>
          <text x="292" y="236">Tile 4</text>
          <text x="428" y="104">Split: hit 60</text>
        </g>
        {PINS.map(([x, y], i) => (
          <Pin key={`${x}-${y}`} x={x} y={y} i={i} />
        ))}
        <Pin x={FEATURED[0]} y={FEATURED[1]} i={PINS.length} featured />
      </svg>

      <LeadCard className="pop-in relative mx-auto -mt-16 w-[min(100%,330px)] lg:absolute lg:-bottom-10 lg:-left-10 lg:m-0" />
    </div>
  );
}

function LeadCard({ className = "" }: { className?: string }) {
  return (
    <div
      className={`rounded-xl border border-[#d5dccf] bg-white p-4 text-sm shadow-[0_20px_40px_-20px_rgba(21,35,63,0.4)] ${className}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-display text-base font-semibold leading-tight">Lakeview Dental Studio</p>
          <p className="mt-0.5 text-xs text-[var(--ink-soft)]">Dentist in Madhapur, Hyderabad 500081</p>
        </div>
        <span
          className="shrink-0 rounded-md bg-emerald-50 px-2 py-1 text-center text-emerald-800"
          title="AI fit score out of 100"
        >
          <span className="block font-display text-lg font-bold leading-none">86</span>
          <span className="text-[10px]">fit</span>
        </span>
      </div>
      <p className="mt-2 flex items-center gap-1 text-xs text-[var(--ink-soft)]">
        <Star size={13} className="fill-amber-400 text-amber-400" aria-hidden /> 4.7 from 212 reviews
      </p>
      <ul className="mt-3 space-y-1.5 text-[13px]">
        <li className="flex items-center gap-2">
          <Phone size={14} className="text-blue-600" aria-hidden /> +91 98765 43210
        </li>
        <li className="flex items-center gap-2">
          <AtSign size={14} className="text-blue-600" aria-hidden /> hello@lakeview-dental.in
        </li>
        <li className="flex items-center gap-2">
          <Globe size={14} className="text-blue-600" aria-hidden /> lakeview-dental.in
        </li>
      </ul>
    </div>
  );
}

/* ------------------------------------------------------------- territory */

const SCALES = [
  { label: "Radius", example: "Gyms within 5 km of Andheri, Mumbai", size: 10 },
  { label: "PIN code", example: "Hospitals in 500081", size: 14 },
  { label: "Area", example: "Dental clinics in Koramangala, Bengaluru", size: 18 },
  { label: "City", example: "Software companies in Pune", size: 24 },
  { label: "District", example: "Schools in Rangareddy district", size: 30 },
  { label: "State", example: "Real estate agents in Telangana", size: 38 },
  { label: "Country", example: "Ayurvedic pharmacies in India", size: 46 },
];

function Territory() {
  return (
    <section className="border-y border-[#dfe4d9] bg-white">
      <div className="mx-auto grid max-w-6xl gap-12 px-6 py-20 lg:grid-cols-[0.9fr_1.1fr]">
        <div className="max-w-md">
          <h2 className="font-display text-3xl font-bold leading-tight tracking-[-0.02em] sm:text-4xl">
            Search the territory you actually sell into.
          </h2>
          <p className="mt-5 leading-relaxed text-[var(--ink-soft)]">
            Google returns at most 60 places for a search. MapLeads splits big areas into tiles and splits any tile that
            fills up again, so a search across a whole state keeps going past 60.
          </p>
          <p className="mt-4 leading-relaxed text-[var(--ink-soft)]">
            You see how many requests a search will use before it runs, and a budget stops it from spending more.
          </p>
          <p className="mt-4 leading-relaxed text-[var(--ink-soft)]">
            Prefer plain English? Type &ldquo;dental clinics in 560034 rated above 4 with a website&rdquo; and Gemini
            fills in the form for you.
          </p>
        </div>
        <ol className="divide-y divide-[#e7ebe3]" aria-label="Search areas from smallest to largest">
          {SCALES.map(({ label, example, size }) => (
            <li key={label} className="grid grid-cols-[40px_72px_1fr] items-center gap-3 py-3.5 sm:grid-cols-[52px_96px_1fr]">
              <span className="grid h-12 place-items-center" aria-hidden>
                <span
                  className="block rounded-[3px] border-[1.5px] border-dashed border-[var(--ink)]/70 bg-[var(--water)]/60"
                  style={{ width: size, height: size }}
                />
              </span>
              <span className="font-display font-semibold">{label}</span>
              <span className="text-[var(--ink-soft)]">{example}</span>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

/* --------------------------------------------------------- lead anatomy */

const SOURCES = [
  {
    from: "From Google Maps",
    items: [
      [Phone, "Phone number, with one-tap call and WhatsApp"],
      [Navigation, "Address and directions"],
      [Star, "Rating and review count"],
      [Clock, "Opening hours and services"],
    ],
  },
  {
    from: "From the business's own website",
    items: [
      [AtSign, "Email addresses from the home, contact and about pages"],
      [MessageCircle, "Facebook, Instagram, LinkedIn, X, YouTube and WhatsApp links"],
    ],
  },
  {
    from: "From Gemini, based on what you sell",
    items: [
      [Sparkles, "A fit score from 0 to 100 and the reason for it"],
      [MessageCircle, "A personalised opening line for your first message"],
    ],
  },
] as const;

function LeadAnatomy() {
  return (
    <section className="mx-auto max-w-6xl px-6 py-20">
      <h2 className="max-w-2xl font-display text-3xl font-bold leading-tight tracking-[-0.02em] sm:text-4xl">
        Everything you need before the first call, in one row.
      </h2>
      <div className="mt-12 grid gap-10 lg:grid-cols-3">
        {SOURCES.map(({ from, items }) => (
          <div key={from} className="border-t-2 border-[var(--ink)] pt-4">
            <h3 className="font-display text-lg font-semibold">{from}</h3>
            <ul className="mt-4 space-y-3">
              {items.map(([Icon, text]) => (
                <li key={text} className="flex gap-3 leading-snug text-[var(--ink-soft)]">
                  <Icon size={18} className="mt-0.5 shrink-0 text-blue-600" aria-hidden />
                  {text}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}

/* ---------------------------------------------------------------- steps */

const STEPS = [
  ["Search", "Choose a business type and an area, or describe it in a sentence. Check the cost preview, then run it."],
  ["Enrich", "MapLeads visits each business website (respecting robots.txt) and collects emails and social profiles."],
  ["Score", "Describe what you sell in Settings. Every lead gets a fit score, so the best ones rise to the top."],
  ["Work the list", "Save leads to a list, move them from new to contacted to won, add notes, and export to Excel, PDF or CSV."],
];

function Steps() {
  return (
    <section id="how" className="scroll-mt-6 bg-[var(--ink)] text-white">
      <div className="mx-auto max-w-6xl px-6 py-20">
        <h2 className="font-display text-3xl font-bold tracking-[-0.02em] sm:text-4xl">How it works</h2>
        <ol className="mt-12 grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map(([title, body], i) => (
            <li key={title}>
              <span className="font-display text-5xl font-bold text-[#7fa6e8]">{i + 1}</span>
              <h3 className="mt-3 font-display text-xl font-semibold">{title}</h3>
              <p className="mt-2 leading-relaxed text-[#c3cbdb]">{body}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

/* -------------------------------------------------------------- closing */

function Closing() {
  return (
    <section className="mx-auto max-w-6xl px-6 py-20">
      <div className="grid items-center gap-10 lg:grid-cols-[1.2fr_1fr]">
        <div>
          <h2 className="font-display text-3xl font-bold leading-tight tracking-[-0.02em] sm:text-4xl">
            Your first list is one search away.
          </h2>
          <p className="mt-4 max-w-lg leading-relaxed text-[var(--ink-soft)]">
            You&apos;ll need a Google Maps API key with Places API (New) and Geocoding API turned on. A Gemini key is
            optional and adds plain-English search and lead scoring. Both go in Settings.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <PrimaryCta />
            <Link
              href="/settings"
              className={`inline-flex h-11 items-center gap-2 rounded-lg border border-[#c9d1c2] px-5 text-[15px] font-medium hover:bg-white ${focusRing}`}
            >
              <KeyRound size={17} aria-hidden /> Add your API keys
            </Link>
          </div>
        </div>
        <div className="rounded-2xl bg-[#fff6c2] p-7">
          <p className="font-display text-xl font-semibold">MapLeads is free and open source.</p>
          <p className="mt-2 leading-relaxed text-[#5a5326]">
            If it helps you land a client, a coffee helps me keep building it.
          </p>
          <BuyMeCoffee className="mt-5 h-11 px-5 text-[15px]" />
        </div>
      </div>
    </section>
  );
}

function Footer() {
  return (
    <footer className="border-t border-[#dfe4d9]">
      <div className="mx-auto max-w-6xl px-6 py-10 text-sm text-[var(--ink-soft)]">
        <div className="flex flex-wrap items-start justify-between gap-8">
          <div>
            <p className="font-display text-base font-semibold text-[var(--ink)]">Built by {AUTHOR.name}</p>
            <AuthorLinks showLabels className="mt-3 flex-wrap" />
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <a
              href={PROJECT_URL}
              target="_blank"
              rel="noopener noreferrer"
              className={`inline-flex h-9 items-center gap-2 rounded-md border border-[#c9d1c2] px-3.5 font-medium text-[var(--ink)] hover:bg-white ${focusRing}`}
            >
              <GitHubIcon size={16} /> Star MapLeads on GitHub
            </a>
            <BuyMeCoffee className="h-9 px-3.5 text-sm" />
          </div>
        </div>
        <p className="mt-8 max-w-xl text-xs">
          Data comes from Google Maps through the Places API. Use it in line with Google&apos;s terms and local privacy
          rules.
        </p>
      </div>
    </footer>
  );
}
