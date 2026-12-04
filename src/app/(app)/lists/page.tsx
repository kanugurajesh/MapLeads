"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Trash2 } from "lucide-react";
import type { ListRow } from "@/lib/repo";
import { LEAD_STATUSES } from "@/lib/types";
import { Button, Card, Input, PageHeader, api, timeAgo } from "@/components/ui";
import { PageTransition } from "@/components/PageTransition";

export default function ListsPage() {
  return (
    <PageTransition>
      <Lists />
    </PageTransition>
  );
}

function Lists() {
  const [lists, setLists] = useState<ListRow[] | null>(null);
  const [name, setName] = useState("");
  const load = () => api<{ lists: ListRow[] }>("/api/lists").then((r) => setLists(r.lists));
  useEffect(() => {
    void load();
  }, []);

  return (
    <div className="max-w-5xl mx-auto px-6 py-8">
      <PageHeader
        title="Lead lists"
        subtitle="Save leads from any search, track each one through your pipeline, and export them."
      />
      <Card className="p-4 mb-4 flex gap-2">
        <Input placeholder="New list name" value={name} onChange={(e) => setName(e.target.value)} />
        <Button
          variant="primary"
          disabled={!name.trim()}
          onClick={async () => {
            await api("/api/lists", { method: "POST", json: { name } });
            setName("");
            void load();
          }}
        >
          Create
        </Button>
      </Card>
      {!lists ? (
        <p className="text-sm text-slate-500">Loading…</p>
      ) : !lists.length ? (
        <Card className="p-6 text-sm text-slate-500">
          No lists yet. Open a search and use <b>Save to list</b>.
        </Card>
      ) : (
        <div className="grid md:grid-cols-2 gap-3">
          {lists.map((l) => (
            <Card key={l.id} className="p-4 hover:border-blue-300">
              <div className="flex items-start justify-between gap-2">
                <Link href={`/lists/${l.id}`} transitionTypes={["nav-forward"]} className="min-w-0 flex-1">
                  <p className="font-medium text-slate-900 truncate">{l.name}</p>
                  <p className="text-xs text-slate-500">
                    {l.count} leads · created {timeAgo(l.createdAt)}
                  </p>
                </Link>
                <Button
                  variant="ghost"
                  size="sm"
                  aria-label="Delete list"
                  onClick={async () => {
                    if (!confirm(`Delete list "${l.name}"?`)) return;
                    await api(`/api/lists/${l.id}`, { method: "DELETE" });
                    void load();
                  }}
                >
                  <Trash2 size={14} />
                </Button>
              </div>
              <div className="flex gap-3 mt-3 text-xs text-slate-600">
                {LEAD_STATUSES.map((s) => (
                  <span key={s}>
                    <span className="capitalize">{s}</span>{" "}
                    <b className="tabular-nums text-slate-900">{l.byStatus[s] ?? 0}</b>
                  </span>
                ))}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
