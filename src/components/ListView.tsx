"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ArrowLeft } from "lucide-react";
import type { ListRow } from "@/lib/repo";
import type { Lead } from "@/lib/types";
import { LeadsWorkspace } from "./LeadsWorkspace";
import { Alert, PageHeader, api } from "./ui";

export function ListView({ id }: { id: number }) {
  const [data, setData] = useState<{ list: ListRow; leads: Lead[] } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(
    () =>
      api<{ list: ListRow; leads: Lead[] }>(`/api/lists/${id}`)
        .then(setData)
        .catch((e) => setError(e.message)),
    [id],
  );
  useEffect(() => {
    void load();
  }, [load]);
  const enriching = data?.leads.some((l) => l.enrichStatus === "pending");
  useEffect(() => {
    if (!enriching) return;
    const t = setInterval(load, 2500);
    return () => clearInterval(t);
  }, [enriching, load]);

  if (error) return <div className="p-8"><Alert tone="error">{error}</Alert></div>;
  if (!data) return <p className="p-8 text-sm text-slate-500">Loading…</p>;
  return (
    <div className="px-6 py-6 max-w-[1600px] mx-auto">
      <Link href="/lists" transitionTypes={["nav-back"]} className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-800 mb-3">
        <ArrowLeft size={13} /> All lists
      </Link>
      <PageHeader title={data.list.name} subtitle={`${data.list.count} leads. Open a lead to set its stage and add notes.`} />
      <LeadsWorkspace leads={data.leads} source="list" sourceId={id} listId={id} onChanged={load} />
    </div>
  );
}
