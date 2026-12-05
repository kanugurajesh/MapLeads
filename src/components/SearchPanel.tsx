"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { motion } from "motion/react";
import { AlertTriangle, Loader2, MapPin, Play, Sparkles, SlidersHorizontal } from "lucide-react";
import type { SearchPlan } from "@/lib/search/jobs";
import type { SearchSpec, SearchSpecInput } from "@/lib/types";
import { Alert, Button, Card, Checkbox, Input, Label, Select, api } from "./ui";

export const PLACE_TYPES = [
  ["", "Any type (match by keyword)"],
  ["hospital", "Hospital"],
  ["doctor", "Doctor / clinic"],
  ["dentist", "Dentist"],
  ["pharmacy", "Pharmacy"],
  ["physiotherapist", "Physiotherapist"],
  ["veterinary_care", "Veterinary care"],
  ["real_estate_agency", "Real estate agency"],
  ["lawyer", "Lawyer"],
  ["accounting", "Accounting"],
  ["insurance_agency", "Insurance agency"],
  ["bank", "Bank"],
  ["restaurant", "Restaurant"],
  ["cafe", "Cafe"],
  ["bakery", "Bakery"],
  ["hotel", "Hotel"],
  ["lodging", "Lodging"],
  ["gym", "Gym"],
  ["beauty_salon", "Beauty salon"],
  ["hair_salon", "Hair salon"],
  ["spa", "Spa"],
  ["school", "School"],
  ["preschool", "Preschool"],
  ["university", "University / college"],
  ["car_dealer", "Car dealer"],
  ["car_repair", "Car repair"],
  ["electrician", "Electrician"],
  ["plumber", "Plumber"],
  ["supermarket", "Supermarket"],
  ["clothing_store", "Clothing store"],
  ["electronics_store", "Electronics store"],
  ["furniture_store", "Furniture store"],
  ["hardware_store", "Hardware store"],
  ["travel_agency", "Travel agency"],
] as const;

const EXAMPLES = [
  "Hospitals in pincode 500081",
  "Real estate agents in Telangana with a website",
  "Dental clinics in Koramangala, Bangalore rated above 4",
  "Gyms within 5 km of Andheri, Mumbai",
  "Software companies in Pune",
  "CA firms in Ahmedabad with phone number",
];

type LocMode = "area" | "pincode" | "point";

interface FormState {
  keyword: string;
  includedType: string;
  locMode: LocMode;
  text: string;
  pincode: string;
  country: string;
  lat: string;
  lng: string;
  radiusKm: string;
  minRating: string;
  minReviews: string;
  hasPhone: boolean;
  hasWebsite: boolean;
  openNow: boolean;
  operationalOnly: boolean;
  tier: "contact" | "basic";
  maxResults: string;
  maxRequests: string;
}

function emptyForm(country: string, maxResults = 200, maxRequests = 30): FormState {
  return {
    keyword: "",
    includedType: "",
    locMode: "area",
    text: "",
    pincode: "",
    country,
    lat: "",
    lng: "",
    radiusKm: "",
    minRating: "",
    minReviews: "",
    hasPhone: false,
    hasWebsite: false,
    openNow: false,
    operationalOnly: true,
    tier: "contact",
    maxResults: String(maxResults),
    maxRequests: String(maxRequests),
  };
}

function specToForm(s: SearchSpec, base: FormState): FormState {
  const loc = s.location;
  return {
    ...base,
    keyword: s.keyword,
    includedType: s.includedType ?? "",
    locMode: loc.point ? "point" : loc.pincode ? "pincode" : "area",
    text: loc.text ?? "",
    pincode: loc.pincode ?? "",
    country: loc.country ?? "",
    lat: loc.point ? String(loc.point.lat) : "",
    lng: loc.point ? String(loc.point.lng) : "",
    radiusKm: loc.radiusKm ? String(loc.radiusKm) : "",
    minRating: s.filters.minRating ? String(s.filters.minRating) : "",
    minReviews: s.filters.minReviews ? String(s.filters.minReviews) : "",
    hasPhone: !!s.filters.hasPhone,
    hasWebsite: !!s.filters.hasWebsite,
    openNow: !!s.filters.openNow,
    operationalOnly: s.filters.operationalOnly ?? true,
    tier: s.tier,
    maxResults: String(s.maxResults),
    maxRequests: String(s.maxRequests),
  };
}

function formToSpec(f: FormState): SearchSpecInput {
  const num = (v: string) => (v.trim() === "" ? undefined : Number(v));
  const location: SearchSpecInput["location"] = {};
  if (f.locMode === "area") {
    if (f.text.trim()) location.text = f.text.trim();
    if (f.radiusKm) location.radiusKm = num(f.radiusKm);
  } else if (f.locMode === "pincode") {
    location.pincode = f.pincode.trim();
  } else {
    location.point = { lat: Number(f.lat), lng: Number(f.lng) };
    location.radiusKm = num(f.radiusKm) ?? 5;
  }
  if (f.country.trim()) location.country = f.country.trim().toUpperCase();
  return {
    keyword: f.keyword.trim(),
    includedType: f.includedType || undefined,
    location,
    filters: {
      minRating: num(f.minRating),
      minReviews: num(f.minReviews),
      hasPhone: f.hasPhone || undefined,
      hasWebsite: f.hasWebsite || undefined,
      openNow: f.openNow || undefined,
      operationalOnly: f.operationalOnly || undefined,
    },
    tier: f.tier,
    maxResults: num(f.maxResults),
    maxRequests: num(f.maxRequests),
  };
}

interface Status {
  demo: boolean;
  google: boolean;
  gemini: boolean;
  settings: { defaultCountry: string; defaultMaxRequests: number; defaultMaxResults: number };
}

export function SearchPanel() {
  const router = useRouter();
  const [status, setStatus] = useState<Status | null>(null);
  const [mode, setMode] = useState<"ai" | "form">("ai");
  const [text, setText] = useState("");
  const [form, setForm] = useState<FormState>(emptyForm("IN"));
  const [plan, setPlan] = useState<{ spec: SearchSpec; plan: SearchPlan; query: string } | null>(null);
  const [busy, setBusy] = useState<"plan" | "run" | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api<Status>("/api/status")
      .then((s) => {
        setStatus(s);
        setForm(emptyForm(s.settings.defaultCountry, s.settings.defaultMaxResults, s.settings.defaultMaxRequests));
        if (!s.gemini) setMode("form");
      })
      .catch((e) => setError(e.message));
  }, []);

  const set = <K extends keyof FormState>(k: K, v: FormState[K]) => {
    setForm((f) => ({ ...f, [k]: v }));
    setPlan(null);
  };

  async function preview() {
    setError(null);
    setBusy("plan");
    try {
      if (mode === "ai") {
        if (!text.trim()) throw new Error("Describe what you are looking for.");
        const r = await api<{ spec: SearchSpec; plan: SearchPlan }>("/api/plan", { method: "POST", json: { text } });
        setForm((f) => specToForm(r.spec, f));
        setPlan({ ...r, query: text.trim() });
      } else {
        if (!form.keyword.trim()) throw new Error("Enter what to search for.");
        if (form.locMode === "pincode" && !form.pincode.trim()) throw new Error("Enter a PIN / postal code.");
        if (form.locMode === "point" && (!form.lat || !form.lng)) throw new Error("Enter latitude and longitude.");
        const r = await api<{ spec: SearchSpec; plan: SearchPlan }>("/api/plan", {
          method: "POST",
          json: { spec: formToSpec(form) },
        });
        setPlan({ ...r, query: "" });
      }
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  async function run() {
    if (!plan) return;
    setBusy("run");
    setError(null);
    try {
      const r = await api<{ id: number }>("/api/searches", {
        method: "POST",
        json: { query: plan.query, spec: plan.spec },
      });
      router.push(`/searches/${r.id}`, { transitionTypes: ["nav-forward"] });
    } catch (e) {
      setError((e as Error).message);
      setBusy(null);
    }
  }

  function useMyLocation() {
    navigator.geolocation?.getCurrentPosition(
      (pos) => {
        setForm((f) => ({
          ...f,
          locMode: "point",
          lat: pos.coords.latitude.toFixed(5),
          lng: pos.coords.longitude.toFixed(5),
          radiusKm: f.radiusKm || "5",
        }));
        setPlan(null);
      },
      () => setError("Could not get your location from the browser."),
    );
  }

  return (
    <div className="space-y-4">
      {status && !status.google && status.demo && (
        <Alert tone="info">
          <b>This is a live demo with fictional data.</b> Live Google searches are turned off here, so nothing is
          charged. Open the <Link href="/searches" className="underline font-medium">demo search</Link> and the{" "}
          <Link href="/lists" className="underline font-medium">demo lead list</Link> to try the dashboard, map, filters and
          exports. To run real searches, run MapLeads yourself with your own API key (see the README).
        </Alert>
      )}
      {status && !status.google && !status.demo && (
        <Alert tone="error">
          <b>Google Maps API key missing.</b> Add <code>GOOGLE_MAPS_API_KEY</code> to <code>.env.local</code> (Places
          API (New) + Geocoding API enabled) and restart the app. See README.
        </Alert>
      )}

      <Card className="p-5">
        <div className="flex gap-1 mb-4 p-1 bg-slate-100 rounded-lg w-fit">
          <TabBtn active={mode === "ai"} onClick={() => setMode("ai")} disabled={status ? !status.gemini : false}>
            <Sparkles size={14} /> Ask in plain English
          </TabBtn>
          <TabBtn active={mode === "form"} onClick={() => setMode("form")}>
            <SlidersHorizontal size={14} /> Search form
          </TabBtn>
        </div>

        {mode === "ai" ? (
          <div>
            <textarea
              value={text}
              onChange={(e) => {
                setText(e.target.value);
                setPlan(null);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  void preview();
                }
              }}
              rows={2}
              placeholder="e.g. Multispeciality hospitals in Hyderabad with a website and rating above 4"
              className="w-full resize-none rounded-lg border border-slate-300 px-3.5 py-3 text-base outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            />
            <div className="flex flex-wrap gap-1.5 mt-2">
              {EXAMPLES.map((ex) => (
                <button
                  key={ex}
                  onClick={() => {
                    setText(ex);
                    setPlan(null);
                  }}
                  className="rounded-full border border-slate-200 px-2.5 py-1 text-xs text-slate-600 hover:bg-slate-50"
                >
                  {ex}
                </button>
              ))}
            </div>
            {status && !status.gemini && (
              <p className="text-xs text-slate-500 mt-2">
                {status.demo
                  ? "Plain-English search is turned off in this demo."
                  : "Add GEMINI_API_KEY to enable plain-English search."}
              </p>
            )}
          </div>
        ) : (
          <FormFields form={form} set={set} onMyLocation={useMyLocation} />
        )}

        {error && (
          <div className="mt-4">
            <Alert tone="error">{error}</Alert>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-x-2 gap-y-2 mt-4">
          <Button variant="primary" onClick={preview} disabled={busy !== null || (status ? !status.google : false)}>
            {busy === "plan" ? <Loader2 size={16} className="animate-spin" /> : <MapPin size={16} />}
            {mode === "ai" ? "Understand & preview" : "Preview search"}
          </Button>
          <span className="text-xs text-slate-500">Preview finds the area and estimates cost. Nothing is searched yet.</span>
        </div>
      </Card>

      {plan && (
        <PlanCard
          plan={plan}
          busy={busy === "run"}
          onRun={run}
          onEdit={() => setMode("form")}
          onBudget={(n) => {
            setForm((f) => ({ ...f, maxRequests: String(n) }));
            setPlan((p) =>
              p ? { ...p, spec: { ...p.spec, maxRequests: n }, plan: rescale(p.plan, n) } : p,
            );
          }}
        />
      )}
    </div>
  );
}

function rescale(plan: SearchPlan, maxRequests: number): SearchPlan {
  const perCall = plan.estimatedCostUsd.max / Math.max(1, plan.estimatedRequests.max);
  return {
    ...plan,
    estimatedRequests: { min: Math.min(plan.estimatedRequests.min, maxRequests), max: maxRequests },
    estimatedCostUsd: { min: plan.estimatedCostUsd.min, max: perCall * maxRequests },
  };
}

function TabBtn({
  active,
  children,
  ...props
}: { active: boolean; children: React.ReactNode } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      {...props}
      aria-pressed={active}
      className={`relative flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm disabled:opacity-50 ${
        active ? "text-slate-900 font-medium" : "text-slate-600 hover:text-slate-900"
      }`}
    >
      {active && (
        <motion.span
          layoutId="search-mode-pill"
          className="absolute inset-0 z-0 rounded-md bg-white shadow-sm"
          transition={{ type: "spring", stiffness: 500, damping: 38 }}
        />
      )}
      <span className="relative z-10 flex items-center gap-1.5">{children}</span>
    </button>
  );
}

function FormFields({
  form,
  set,
  onMyLocation,
}: {
  form: FormState;
  set: <K extends keyof FormState>(k: K, v: FormState[K]) => void;
  onMyLocation: () => void;
}) {
  const basic = form.tier === "basic";
  return (
    <div className="space-y-4">
      <div className="grid gap-3 md:grid-cols-2">
        <label>
          <Label>What are you looking for?</Label>
          <Input
            value={form.keyword}
            onChange={(e) => set("keyword", e.target.value)}
            placeholder="hospitals, real estate agents, IT companies..."
          />
        </label>
        <label>
          <Label hint="optional, stricter">Google place type</Label>
          <Select className="w-full" value={form.includedType} onChange={(e) => set("includedType", e.target.value)}>
            {PLACE_TYPES.map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </Select>
        </label>
      </div>

      <div>
        <Label>Where?</Label>
        <div className="flex flex-wrap gap-1.5 mb-2">
          {(
            [
              ["area", "City / area / state / country"],
              ["pincode", "PIN / postal code"],
              ["point", "Around a point"],
            ] as const
          ).map(([v, l]) => (
            <button
              key={v}
              onClick={() => set("locMode", v)}
              className={`rounded-full px-3 py-1 text-xs border ${
                form.locMode === v ? "border-blue-500 bg-blue-50 text-blue-700" : "border-slate-200 text-slate-600"
              }`}
            >
              {l}
            </button>
          ))}
        </div>
        <div className="grid gap-3 md:grid-cols-[1fr_120px_140px]">
          {form.locMode === "area" && (
            <>
              <Input
                value={form.text}
                onChange={(e) => set("text", e.target.value)}
                placeholder="Madhapur, Hyderabad  |  Telangana  |  India"
              />
              <Input value={form.country} onChange={(e) => set("country", e.target.value)} placeholder="Country (IN)" maxLength={2} />
              <Input
                type="number"
                min={0}
                value={form.radiusKm}
                onChange={(e) => set("radiusKm", e.target.value)}
                placeholder="Radius km (opt.)"
              />
            </>
          )}
          {form.locMode === "pincode" && (
            <>
              <Input value={form.pincode} onChange={(e) => set("pincode", e.target.value)} placeholder="500081" />
              <Input value={form.country} onChange={(e) => set("country", e.target.value)} placeholder="Country (IN)" maxLength={2} />
              <div />
            </>
          )}
          {form.locMode === "point" && (
            <>
              <div className="flex gap-2">
                <Input value={form.lat} onChange={(e) => set("lat", e.target.value)} placeholder="Latitude" />
                <Input value={form.lng} onChange={(e) => set("lng", e.target.value)} placeholder="Longitude" />
                <Button size="sm" className="h-9" onClick={onMyLocation}>
                  My location
                </Button>
              </div>
              <Input
                type="number"
                min={0.1}
                value={form.radiusKm}
                onChange={(e) => set("radiusKm", e.target.value)}
                placeholder="Radius km"
              />
              <div />
            </>
          )}
        </div>
      </div>

      <div>
        <Label>Filters</Label>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <label className="flex items-center gap-2 text-sm text-slate-700">
            Min rating
            <Select value={form.minRating} onChange={(e) => set("minRating", e.target.value)}>
              <option value="">Any</option>
              {["3", "3.5", "4", "4.5"].map((r) => (
                <option key={r} value={r}>
                  {r}+
                </option>
              ))}
            </Select>
          </label>
          <label className="flex items-center gap-2 text-sm text-slate-700 whitespace-nowrap">
            Min reviews
            <Input
              type="number"
              min={0}
              className="w-20"
              value={form.minReviews}
              onChange={(e) => set("minReviews", e.target.value)}
              disabled={basic}
            />
          </label>
          <Checkbox label="Has phone" checked={form.hasPhone} onChange={(v) => set("hasPhone", v)} disabled={basic} />
          <Checkbox label="Has website" checked={form.hasWebsite} onChange={(v) => set("hasWebsite", v)} disabled={basic} />
          <Checkbox label="Open now" checked={form.openNow} onChange={(v) => set("openNow", v)} />
          <Checkbox
            label="Hide closed businesses"
            checked={form.operationalOnly}
            onChange={(v) => set("operationalOnly", v)}
          />
        </div>
      </div>

      <div className="grid gap-3 md:grid-cols-3">
        <label>
          <Label>Data detail</Label>
          <Select className="w-full" value={form.tier} onChange={(e) => set("tier", e.target.value as FormState["tier"])}>
            <option value="contact">Full contact (phone, website, rating, hours)</option>
            <option value="basic">Basic (name, address, category - cheaper)</option>
          </Select>
        </label>
        <label>
          <Label hint="stop after">Max results</Label>
          <Input type="number" min={1} max={5000} value={form.maxResults} onChange={(e) => set("maxResults", e.target.value)} />
        </label>
        <label>
          <Label hint="limits cost">Max API requests</Label>
          <Input type="number" min={1} max={2000} value={form.maxRequests} onChange={(e) => set("maxRequests", e.target.value)} />
        </label>
      </div>
    </div>
  );
}

function PlanCard({
  plan: { spec, plan, query },
  busy,
  onRun,
  onEdit,
  onBudget,
}: {
  plan: { spec: SearchSpec; plan: SearchPlan; query: string };
  busy: boolean;
  onRun: () => void;
  onEdit: () => void;
  onBudget: (n: number) => void;
}) {
  const f = spec.filters;
  const chips = [
    spec.includedType && `type: ${spec.includedType}`,
    f.minRating && `rating ≥ ${f.minRating}`,
    f.minReviews && `≥ ${f.minReviews} reviews`,
    f.hasPhone && "has phone",
    f.hasWebsite && "has website",
    f.openNow && "open now",
    spec.tier === "basic" ? "basic data" : "full contact data",
  ].filter(Boolean) as string[];
  const freeLeft = Math.max(0, plan.freeCallsPerMonth - plan.usedThisMonth);
  const usd = (n: number) => `$${n.toFixed(n < 1 ? 3 : 2)}`;
  return (
    <Card className="p-5 border-blue-200">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 space-y-2">
          <p className="text-xs uppercase tracking-wide text-slate-500 font-medium">Search preview</p>
          <p className="text-lg font-semibold text-slate-900">
            &ldquo;{spec.keyword}&rdquo; <span className="font-normal text-slate-500">in</span>{" "}
            {plan.location?.label ?? "(no area: Google decides)"}
          </p>
          <div className="flex flex-wrap gap-1.5">
            {chips.map((c) => (
              <span key={c} className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-700">
                {c}
              </span>
            ))}
          </div>
          <p className="text-sm text-slate-600">
            {plan.areaKm && (
              <>
                Area ≈ {Math.round(plan.areaKm.widthKm)} × {Math.round(plan.areaKm.heightKm)} km, scanned as{" "}
                {plan.initialTiles} tile{plan.initialTiles > 1 ? "s" : ""} (busy tiles are split automatically).{" "}
              </>
            )}
            Up to <b>{spec.maxResults}</b> results, using <b>{plan.estimatedRequests.min}</b> to <b>{plan.estimatedRequests.max}</b>{" "}
            {plan.skuLabel} requests: about {usd(plan.estimatedCostUsd.min)} to {usd(plan.estimatedCostUsd.max)} at list price.
            Free this month: {freeLeft.toLocaleString()} of {plan.freeCallsPerMonth.toLocaleString()} calls left.
          </p>
          {plan.warnings.map((w) => (
            <p key={w} className="flex gap-1.5 text-sm text-amber-800">
              <AlertTriangle size={15} className="mt-0.5 shrink-0" /> {w}
            </p>
          ))}
          {query && <p className="text-xs text-slate-400">AI read your request as shown. Use “Edit details” to adjust.</p>}
        </div>
        <div className="flex flex-col gap-2 items-stretch w-56">
          <label className="text-xs text-slate-600">
            Request budget
            <Select
              className="w-full mt-1"
              value={String(spec.maxRequests)}
              onChange={(e) => onBudget(Number(e.target.value))}
            >
              {[...new Set([10, 30, 60, 100, 200, 500, 1000, spec.maxRequests])]
                .sort((a, b) => a - b)
                .map((n) => (
                  <option key={n} value={n}>
                    {n} requests (≤ {usd((plan.estimatedCostUsd.max / Math.max(1, plan.estimatedRequests.max)) * n)})
                  </option>
                ))}
            </Select>
          </label>
          <Button variant="primary" onClick={onRun} disabled={busy}>
            {busy ? <Loader2 size={16} className="animate-spin" /> : <Play size={16} />} Run search
          </Button>
          <Button onClick={onEdit}>Edit details</Button>
        </div>
      </div>
    </Card>
  );
}
