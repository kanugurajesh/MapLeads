"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Loader2, Trash2 } from "lucide-react";
import type { SearchRow } from "@/lib/types";
import { Badge, Button, Card, api, timeAgo } from "./ui";

const STATUS_COLOR = { running: "blue", done: "green", stopped: "amber", error: "red" } as const;

export function SearchList({ limit, title = "Recent searches" }: { limit?: number; title?: string }) {
  const [rows, setRows] = useState<SearchRow[] | null>(null);
  const load = () => api<{ searches: SearchRow[] }>("/api/searches").then((r) => setRows(r.searches));

  useEffect(() => {
    void load();
  }, []);

  async function remove(id: number) {
    if (!confirm("Delete this search and its result list? Saved lead lists are kept.")) return;
    await api(`/api/searches/${id}`, { method: "DELETE" });
    void load();
  }

  if (!rows) return <p className="text-sm text-slate-500">Loading…</p>;
  const shown = limit ? rows.slice(0, limit) : rows;
  return (
    <Card>
      <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
        <h2 className="text-sm font-semibold text-slate-800">{title}</h2>
        {limit && rows.length > limit && (
          <Link href="/searches" className="text-xs text-blue-600 hover:underline">
            View all {rows.length}
          </Link>
        )}
      </div>
      {!shown.length && <p className="px-4 py-6 text-sm text-slate-500">No searches yet. Try one above.</p>}
      <ul className="divide-y divide-slate-100">
        {shown.map((s) => (
          <li key={s.id} className="flex items-center gap-2 sm:gap-3 px-4 py-3 hover:bg-slate-50">
            <Link href={`/searches/${s.id}`} transitionTypes={["nav-forward"]} className="flex-1 min-w-0">
              <p className="text-sm font-medium text-slate-900 truncate">{s.query}</p>
              <p className="text-xs text-slate-500 truncate">
                <span className="sm:hidden">{s.found} leads · </span>
                {s.locationLabel ?? "No area"} · {timeAgo(s.createdAt)} · {s.requestsUsed} requests
              </p>
            </Link>
            <span className="hidden sm:inline text-sm tabular-nums text-slate-700 w-20 text-right">{s.found} leads</span>
            <Badge color={STATUS_COLOR[s.status]}>
              {s.status === "running" && <Loader2 size={11} className="animate-spin" />}
              {s.status}
            </Badge>
            <Button variant="ghost" size="sm" onClick={() => remove(s.id)} aria-label="Delete search">
              <Trash2 size={14} />
            </Button>
          </li>
        ))}
      </ul>
    </Card>
  );
}
