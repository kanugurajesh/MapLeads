"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, XCircle } from "lucide-react";
import { Alert, Button, Card, Input, Label, PageHeader, api } from "@/components/ui";
import { PageTransition } from "@/components/PageTransition";

interface Status {
  demo: boolean;
  google: boolean;
  gemini: boolean;
  geminiModel: string | null;
  settings: { productProfile: string; defaultCountry: string; defaultMaxRequests: number; defaultMaxResults: number };
  usage: { sku: string; label: string; used: number; free: number; usdPer1000: number }[];
}

export default function SettingsPage() {
  return (
    <PageTransition>
      <Settings />
    </PageTransition>
  );
}

function Settings() {
  const [s, setS] = useState<Status | null>(null);
  const [form, setForm] = useState<Status["settings"] | null>(null);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api<Status>("/api/status").then((r) => {
      setS(r);
      setForm(r.settings);
    });
  }, []);

  async function save() {
    if (!form) return;
    setError(null);
    try {
      await api("/api/settings", { method: "PUT", json: form });
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch (e) {
      setError((e as Error).message);
    }
  }

  if (!s || !form) return <p className="p-8 text-sm text-slate-500">Loading…</p>;
  return (
    <div className="max-w-3xl mx-auto px-6 py-8 space-y-5">
      <PageHeader title="Settings" />

      <Card className="p-5 space-y-3">
        <h2 className="font-semibold text-slate-900">What do you sell?</h2>
        <p className="text-sm text-slate-500">
          The AI uses this to score each lead and write a personalised opening line. Be specific about your product, who it is
          for, and what problem it solves.
        </p>
        <textarea
          rows={5}
          value={form.productProfile}
          onChange={(e) => setForm({ ...form, productProfile: e.target.value })}
          placeholder="e.g. A cloud appointment and billing system for multispeciality hospitals and clinics with 20-200 beds in India. Cuts front-desk wait time and integrates with WhatsApp reminders."
          className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-500"
        />
      </Card>

      <Card className="p-5 grid md:grid-cols-3 gap-3">
        <label>
          <Label hint="ISO code">Default country</Label>
          <Input
            maxLength={2}
            value={form.defaultCountry}
            onChange={(e) => setForm({ ...form, defaultCountry: e.target.value.toUpperCase() })}
          />
        </label>
        <label>
          <Label>Default max results</Label>
          <Input
            type="number"
            value={form.defaultMaxResults}
            onChange={(e) => setForm({ ...form, defaultMaxResults: Number(e.target.value) })}
          />
        </label>
        <label>
          <Label>Default request budget</Label>
          <Input
            type="number"
            value={form.defaultMaxRequests}
            onChange={(e) => setForm({ ...form, defaultMaxRequests: Number(e.target.value) })}
          />
        </label>
      </Card>

      <div className="flex items-center gap-3">
        <Button variant="primary" onClick={save}>
          Save settings
        </Button>
        {saved && <span className="text-sm text-green-700">Saved</span>}
        {error && <Alert tone="error">{error}</Alert>}
      </div>

      <Card className="p-5 space-y-3">
        <h2 className="font-semibold text-slate-900">API keys</h2>
        <KeyRow ok={s.google} name="GOOGLE_MAPS_API_KEY" desc="Required. Enable Places API (New) and Geocoding API." />
        <KeyRow
          ok={s.gemini}
          name="GEMINI_API_KEY"
          desc={`Optional. Plain-English search and AI lead scoring${s.geminiModel ? ` (model: ${s.geminiModel})` : ""}.`}
        />
        <p className="text-xs text-slate-500">
          {s.demo
            ? "This demo deployment runs without API keys. Data is fictional and resets from time to time."
            : "Keys are read from .env.local. Restart the app after changing them."}
        </p>
      </Card>

      <Card className="p-5">
        <h2 className="font-semibold text-slate-900 mb-3">Google API usage this month</h2>
        <table className="w-full text-sm">
          <thead className="text-xs text-slate-500 text-left">
            <tr>
              <th className="py-1 font-medium">API</th>
              <th className="py-1 font-medium text-right">Calls</th>
              <th className="py-1 font-medium text-right">Free calls / month</th>
              <th className="py-1 font-medium text-right">List price / 1,000</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {s.usage.map((u) => (
              <tr key={u.sku}>
                <td className="py-1.5">{u.label}</td>
                <td className={`py-1.5 text-right tabular-nums ${u.used > u.free ? "text-red-700 font-medium" : ""}`}>{u.used}</td>
                <td className="py-1.5 text-right tabular-nums">{u.free.toLocaleString()}</td>
                <td className="py-1.5 text-right tabular-nums">${u.usdPer1000}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="text-xs text-slate-500 mt-2">
          Counted by this app only. Prices are approximate; check Google Cloud billing for exact charges and set a budget alert.
        </p>
      </Card>
    </div>
  );
}

function KeyRow({ ok, name, desc }: { ok: boolean; name: string; desc: string }) {
  return (
    <div className="flex items-start gap-2 text-sm">
      {ok ? <CheckCircle2 size={18} className="text-green-600 shrink-0" /> : <XCircle size={18} className="text-red-500 shrink-0" />}
      <div>
        <code className="font-medium">{name}</code> {ok ? "configured" : "not set"}
        <p className="text-slate-500 text-xs">{desc}</p>
      </div>
    </div>
  );
}
