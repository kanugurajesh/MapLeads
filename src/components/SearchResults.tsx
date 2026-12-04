"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, Loader2, Square } from "lucide-react";
import type { Lead, SearchRow } from "@/lib/types";
import { LeadsWorkspace } from "./LeadsWorkspace";
import { Alert, Badge, Button, PageHeader, api, timeAgo } from "./ui";

interface Data {
  search: SearchRow;
  leads: Lead[];
  active: boolean;
}

export function SearchResults({ id }: { id: number }) {
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(
    () =>
      api<Data>(`/api/searches/${id}`)
        .then((d) => {
          setData(d);
          setError(null);
        })
        .catch((e) => setError(e.message)),
    [id],
  );

  useEffect(() => {
    void load();
  }, [load]);

  const running = data?.search.status === "running";
  const enriching = data?.leads.some((l) => l.enrichStatus === "pending");
  useEffect(() => {
    if (!running && !enriching) return;
    const t = setInterval(load, running ? 1500 : 2500);
    return () => clearInterval(t);
  }, [running, enriching, load]);

  if (error && !data)
    return (
      <div className="p-8">
        <Alert tone="error">{error}</Alert>
      </div>
    );
  if (!data) return <p className="p-8 text-sm text-slate-500">Loading…</p>;

  const s = data.search;
  const color = { running: "blue", done: "green", stopped: "amber", error: "red" } as const;
  return (
    <div className="px-6 py-6 max-w-[1600px] mx-auto">
      <Link href="/search" transitionTypes={["nav-back"]} className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-800 mb-3">
        <ArrowLeft size={13} /> New search
      </Link>
      <PageHeader
        title={s.query}
        subtitle={
          <>
            {s.locationLabel ?? "No area restriction"} · {timeAgo(s.createdAt)} · {s.requestsUsed} API requests
          </>
        }
        actions={
          <>
            <Badge color={color[s.status]}>
              {running && <Loader2 size={11} className="animate-spin" />} {s.status}
            </Badge>
            {running && (
              <Button size="sm" variant="danger" onClick={() => api(`/api/searches/${id}`, { method: "PATCH", json: { action: "stop" } }).then(load)}>
                <Square size={12} /> Stop
              </Button>
            )}
          </>
        }
      />

      {running && (
        <div className="mb-4">
          <div className="flex justify-between text-xs text-slate-600 mb-1">
            <span>
              Scanning area: {s.tilesDone} of {s.tilesQueued} tiles · {s.found} leads found
            </span>
            <span>
              {s.requestsUsed} / {s.spec.maxRequests} requests
            </span>
          </div>
          <div className="h-1.5 rounded-full bg-slate-200 overflow-hidden">
            <div
              className="h-full bg-blue-600 transition-all"
              style={{ width: `${Math.min(100, Math.max((s.requestsUsed / s.spec.maxRequests) * 100, (s.tilesDone / Math.max(1, s.tilesQueued)) * 100))}%` }}
            />
          </div>
        </div>
      )}
      {!running && s.message && (
        <div className="mb-4">
          <Alert tone={s.status === "error" ? "error" : s.status === "stopped" || s.message.includes("budget") ? "warn" : "info"}>
            {s.message}
          </Alert>
        </div>
      )}

      <LeadsWorkspace leads={data.leads} source="search" sourceId={id} onChanged={load} tiles={s.tiles} live={running} />
    </div>
  );
}
