"use client";

import dynamic from "next/dynamic";
import { useEffect, useMemo, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Download,
  FileSpreadsheet,
  FileText,
  Globe,
  ListPlus,
  Loader2,
  Mail,
  Map as MapIcon,
  MessageCircle,
  Navigation,
  Phone,
  Rows3,
  Sparkles,
  Star,
  Columns2,
} from "lucide-react";
import { filterLeads, filterToParams, leadStats, sortLeads, type LeadFilter, type SortKey } from "@/lib/filter";
import { directionsLink, telLink, whatsappLink } from "@/lib/links";
import { LEAD_STATUSES, type Lead, type SearchTile } from "@/lib/types";
import { BarList } from "./BarList";
import { AnimatePresence, motion } from "motion/react";
import NumberFlow from "@number-flow/react";
import { LeadDrawer } from "./LeadDrawer";
import { AddToListDialog } from "./AddToListDialog";
import { Alert, Button, Card, Checkbox, Input, Select, api, btnClass } from "./ui";

const LeadsMap = dynamic(() => import("./LeadsMap"), {
  ssr: false,
  loading: () => <div className="h-full grid place-items-center text-sm text-slate-400">Loading map…</div>,
});

const PAGE = 50;

export function LeadsWorkspace({
  leads,
  source,
  sourceId,
  onChanged,
  listId,
  tiles,
  live = false,
}: {
  leads: Lead[];
  source: "search" | "list";
  sourceId: number;
  onChanged: () => void;
  listId?: number;
  /** Search coverage map, drawn on the map. */
  tiles?: SearchTile[];
  /** The search is still running: the map shows tiles being scanned. */
  live?: boolean;
}) {
  const [filter, setFilter] = useState<LeadFilter>({});
  const [sort, setSort] = useState<{ key: SortKey; dir: "asc" | "desc" }>({ key: "default", dir: "desc" });
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [openId, setOpenId] = useState<string | null>(null);
  const [view, setView] = useState<"split" | "table" | "map">("split");
  const [page, setPage] = useState(0);
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ tone: "info" | "error"; text: string } | null>(null);
  const [listDialog, setListDialog] = useState(false);

  const filtered = useMemo(() => sortLeads(filterLeads(leads, filter), sort.key, sort.dir), [leads, filter, sort]);
  const stats = useMemo(() => leadStats(filtered), [filtered]);
  const categories = useMemo(() => leadStats(leads).byCategory.map((c) => c.name), [leads]);
  const pageRows = filtered.slice(page * PAGE, page * PAGE + PAGE);
  const open = leads.find((l) => l.id === openId) ?? null;
  const pendingEnrich = leads.filter((l) => l.enrichStatus === "pending").length;

  /** Bulk actions apply to the selection, or to everything currently filtered. */
  const targetIds = selected.size ? [...selected] : filtered.map((l) => l.id);
  const targetLabel = selected.size ? `${selected.size} selected` : `${filtered.length} shown`;

  const setF = (patch: Partial<LeadFilter>) => {
    setFilter((f) => ({ ...f, ...patch }));
    setPage(0);
  };

  function toggleSort(key: SortKey) {
    setSort((s) => (s.key === key ? { key, dir: s.dir === "desc" ? "asc" : "desc" } : { key, dir: key === "name" ? "asc" : "desc" }));
  }

  async function enrich() {
    setBusy("enrich");
    setNotice(null);
    try {
      const r = await api<{ queued: number; skipped: number }>("/api/enrich", { method: "POST", json: { placeIds: targetIds } });
      setNotice({
        tone: "info",
        text: r.queued
          ? `Checking ${r.queued} websites for emails and social profiles. Results appear as they arrive.`
          : "Nothing to check: these leads have no website or were already checked.",
      });
      onChanged();
    } catch (e) {
      setNotice({ tone: "error", text: (e as Error).message });
    } finally {
      setBusy(null);
    }
  }

  async function score() {
    setBusy("score");
    setNotice(null);
    try {
      const r = await api<{ scored: number; requested: number; capped: boolean }>("/api/ai/score", {
        method: "POST",
        json: { placeIds: targetIds },
      });
      setNotice({
        tone: "info",
        text: r.requested
          ? `AI scored ${r.scored} leads.${r.capped ? " (First 300 only; select fewer to score the rest.)" : ""}`
          : "All of these leads are already scored for your current product profile.",
      });
      onChanged();
    } catch (e) {
      setNotice({ tone: "error", text: (e as Error).message });
    } finally {
      setBusy(null);
    }
  }

  function exportUrl(format: "xlsx" | "pdf" | "csv") {
    const sp = filterToParams(filter);
    sp.set("source", source);
    sp.set("id", String(sourceId));
    sp.set("format", format);
    if (selected.size) sp.set("ids", [...selected].join(","));
    return `/api/export?${sp}`;
  }

  const allOnPageSelected = pageRows.length > 0 && pageRows.every((l) => selected.has(l.id));

  return (
    <div className="space-y-4">
      {/* KPI tiles */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 [&>*:last-child:nth-child(odd)]:col-span-2 sm:[&>*:last-child:nth-child(odd)]:col-span-2 lg:[&>*:last-child:nth-child(odd)]:col-span-1">
        <Kpi label="Leads" value={stats.total} />
        <Kpi label="With phone" value={share(stats.withPhone, stats.total)} format={PERCENT} sub={`${stats.withPhone}`} />
        <Kpi label="With website" value={share(stats.withWebsite, stats.total)} format={PERCENT} sub={`${stats.withWebsite}`} />
        <Kpi label="With email" value={share(stats.withEmail, stats.total)} format={PERCENT} sub={`${stats.withEmail}`} />
        <Kpi label="Avg rating" value={stats.avgRating || null} format={ONE_DECIMAL} sub="out of 5" />
      </div>

      {leads.length > 0 && (
        <Card className="p-4 grid sm:grid-cols-2 gap-6">
          <BarList title="Leads by category" data={stats.byCategory} />
          <BarList title="Leads by locality" data={stats.byLocality} />
        </Card>
      )}

      {/* Filters */}
      <Card className="p-3 flex flex-wrap items-center gap-x-4 gap-y-2">
        <Input
          className="w-56"
          placeholder="Search name, address, email…"
          value={filter.q ?? ""}
          onChange={(e) => setF({ q: e.target.value })}
        />
        <Select value={filter.category ?? ""} onChange={(e) => setF({ category: e.target.value || undefined })}>
          <option value="">All categories</option>
          {categories.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </Select>
        <Select
          value={filter.minRating ? String(filter.minRating) : ""}
          onChange={(e) => setF({ minRating: e.target.value ? Number(e.target.value) : undefined })}
        >
          <option value="">Any rating</option>
          {[3, 3.5, 4, 4.5].map((r) => (
            <option key={r} value={r}>
              {r}+ stars
            </option>
          ))}
        </Select>
        <Checkbox label="Phone" checked={!!filter.hasPhone} onChange={(v) => setF({ hasPhone: v || undefined })} />
        <Checkbox
          label="Website"
          checked={!!filter.hasWebsite}
          onChange={(v) => setF({ hasWebsite: v || undefined, noWebsite: undefined })}
        />
        <Checkbox
          label="No website"
          checked={!!filter.noWebsite}
          onChange={(v) => setF({ noWebsite: v || undefined, hasWebsite: undefined })}
        />
        <Checkbox label="Email" checked={!!filter.hasEmail} onChange={(v) => setF({ hasEmail: v || undefined })} />
        {listId && (
          <Select value={filter.status ?? ""} onChange={(e) => setF({ status: e.target.value || undefined })}>
            <option value="">All stages</option>
            {LEAD_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </Select>
        )}
        <Select
          value={filter.minScore ? String(filter.minScore) : ""}
          onChange={(e) => setF({ minScore: e.target.value ? Number(e.target.value) : undefined })}
        >
          <option value="">Any AI score</option>
          {[50, 70, 85].map((s) => (
            <option key={s} value={s}>
              AI score {s}+
            </option>
          ))}
        </Select>
        {Object.values(filter).some(Boolean) && (
          <Button variant="ghost" size="sm" onClick={() => setF({ q: undefined, category: undefined, minRating: undefined, hasPhone: undefined, hasWebsite: undefined, noWebsite: undefined, hasEmail: undefined, status: undefined, minScore: undefined })}>
            Clear filters
          </Button>
        )}
      </Card>

      {/* Actions */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm text-slate-600 mr-1">
          Actions on <b>{targetLabel}</b>:
        </span>
        <Button size="sm" onClick={enrich} disabled={!!busy || !targetIds.length}>
          {busy === "enrich" || pendingEnrich ? <Loader2 size={13} className="animate-spin" /> : <Mail size={13} />}
          Find emails & socials{pendingEnrich ? ` (${pendingEnrich} running)` : ""}
        </Button>
        <Button size="sm" onClick={score} disabled={!!busy || !targetIds.length}>
          {busy === "score" ? <Loader2 size={13} className="animate-spin" /> : <Sparkles size={13} />}
          AI score & pitch
        </Button>
        {source === "search" && (
          <Button size="sm" onClick={() => setListDialog(true)} disabled={!targetIds.length}>
            <ListPlus size={13} /> Save to list
          </Button>
        )}
        {listId && selected.size > 0 && (
          <Button
            size="sm"
            variant="danger"
            onClick={async () => {
              await api(`/api/lists/${listId}/items`, { method: "DELETE", json: { placeIds: [...selected] } });
              setSelected(new Set());
              onChanged();
            }}
          >
            Remove from list
          </Button>
        )}
        <span className="mx-1 h-5 w-px bg-slate-200" />
        <a href={exportUrl("xlsx")} className={btnClass("primary", "sm")} title={`Export ${targetLabel} to Excel`}>
          <FileSpreadsheet size={13} /> Excel
        </a>
        <a href={exportUrl("pdf")} className={btnClass("secondary", "sm")} title={`Export ${targetLabel} to PDF`}>
          <FileText size={13} /> PDF
        </a>
        <a href={exportUrl("csv")} className={btnClass("secondary", "sm")} title={`Export ${targetLabel} to CSV`}>
          <Download size={13} /> CSV
        </a>
        <div className="ml-auto flex gap-1 p-0.5 bg-slate-100 rounded-md">
          <ViewBtn active={view === "split"} onClick={() => setView("split")} label="Table + map" icon={<Columns2 size={14} />} />
          <ViewBtn active={view === "table"} onClick={() => setView("table")} label="Table" icon={<Rows3 size={14} />} />
          <ViewBtn active={view === "map"} onClick={() => setView("map")} label="Map" icon={<MapIcon size={14} />} />
        </div>
      </div>

      {notice && <Alert tone={notice.tone}>{notice.text}</Alert>}

      <div className={view === "split" ? "grid xl:grid-cols-[minmax(0,1fr)_420px] gap-4" : ""}>
        {view !== "map" && (
          <Card className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-xs text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="w-8 px-3 py-2">
                      <input
                        type="checkbox"
                        className="accent-blue-600"
                        checked={allOnPageSelected}
                        onChange={(e) => {
                          const next = new Set(selected);
                          pageRows.forEach((l) => (e.target.checked ? next.add(l.id) : next.delete(l.id)));
                          setSelected(next);
                        }}
                        aria-label="Select page"
                      />
                    </th>
                    <Th label="Business" k="name" sort={sort} onSort={toggleSort} />
                    <Th label="Rating" k="rating" sort={sort} onSort={toggleSort} />
                    <Th label="Reviews" k="reviews" sort={sort} onSort={toggleSort} />
                    <th className="px-3 py-2 text-left font-medium">Phone</th>
                    <th className="px-3 py-2 text-left font-medium">Online</th>
                    <Th label="AI" k="score" sort={sort} onSort={toggleSort} />
                    <th className="px-3 py-2 text-right font-medium">Quick actions</th>
                  </tr>
                </thead>
                {/* Keyed by page: changing page swaps rows instantly instead of animating 50 out and 50 in. */}
                <tbody key={page} className="divide-y divide-slate-100">
                  <AnimatePresence initial={false}>
                    {pageRows.map((l) => (
                      <LeadRow
                        key={l.id}
                        lead={l}
                        selected={selected.has(l.id)}
                        active={l.id === openId}
                        onToggle={(v) => {
                          const next = new Set(selected);
                          if (v) next.add(l.id);
                          else next.delete(l.id);
                          setSelected(next);
                        }}
                        onOpen={() => setOpenId(l.id)}
                      />
                    ))}
                  </AnimatePresence>
                  {!pageRows.length && (
                    <tr>
                      <td colSpan={8} className="px-3 py-10 text-center text-slate-500">
                        {leads.length ? "No leads match these filters." : "No leads yet."}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            <div className="flex items-center justify-between px-3 py-2 border-t border-slate-100 text-xs text-slate-600">
              <span>
                {filtered.length ? `${page * PAGE + 1}-${Math.min(filtered.length, (page + 1) * PAGE)} of ${filtered.length}` : "0"}
                {selected.size > 0 && (
                  <>
                    {" "}
                    · {selected.size} selected{" "}
                    <button className="text-blue-600 hover:underline" onClick={() => setSelected(new Set())}>
                      clear
                    </button>
                    {" · "}
                    <button
                      className="text-blue-600 hover:underline"
                      onClick={() => setSelected(new Set(filtered.map((l) => l.id)))}
                    >
                      select all {filtered.length}
                    </button>
                  </>
                )}
              </span>
              <span className="flex gap-1">
                <Button size="sm" variant="ghost" disabled={page === 0} onClick={() => setPage(page - 1)}>
                  Prev
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={(page + 1) * PAGE >= filtered.length}
                  onClick={() => setPage(page + 1)}
                >
                  Next
                </Button>
              </span>
            </div>
          </Card>
        )}
        {view !== "table" && (
          <Card className={`p-1 ${view === "map" ? "h-[70vh]" : "h-[640px] xl:sticky xl:top-4"}`}>
            <LeadsMap leads={filtered} selectedId={openId} onSelect={setOpenId} tiles={tiles} live={live} />
          </Card>
        )}
      </div>

      <AnimatePresence>
        {open && <LeadDrawer key="lead-drawer" lead={open} onClose={() => setOpenId(null)} onChanged={onChanged} listId={listId} />}
      </AnimatePresence>
      <AnimatePresence>
        {listDialog && (
          <AddToListDialog
            key="list-dialog"
            placeIds={targetIds}
            onClose={() => setListDialog(false)}
            onDone={(msg) => {
              setListDialog(false);
              setNotice({ tone: "info", text: msg });
            }}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

type NumberFormat = React.ComponentProps<typeof NumberFlow>["format"];
const PERCENT: NumberFormat = { style: "percent", maximumFractionDigits: 0 };
const ONE_DECIMAL: NumberFormat = { minimumFractionDigits: 1, maximumFractionDigits: 1 };

/** Fraction of the total (0-1), or null when there is nothing to divide. */
function share(n: number, total: number) {
  return total ? n / total : null;
}

/** Stat tile. The number counts up from zero when the tile appears and rolls to new values as leads arrive. */
function Kpi({
  label,
  value,
  format,
  sub,
}: {
  label: string;
  value: number | null;
  format?: NumberFormat;
  sub?: string;
}) {
  const [shown, setShown] = useState(0);
  useEffect(() => {
    // Start at 0 for one frame so the first real value animates in.
    const id = requestAnimationFrame(() => setShown(value ?? 0));
    return () => cancelAnimationFrame(id);
  }, [value]);
  return (
    <Card className="px-4 py-3">
      <p className="text-xs text-slate-500">{label}</p>
      <p className="text-2xl font-semibold text-slate-900 tabular-nums">
        {value == null ? "-" : <NumberFlow value={shown} format={format} />}
      </p>
      {sub && <p className="text-xs text-slate-400 tabular-nums">{sub}</p>}
    </Card>
  );
}

function ViewBtn({ active, onClick, label, icon }: { active: boolean; onClick: () => void; label: string; icon: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      title={label}
      className={`flex items-center gap-1.5 rounded px-2 py-1 text-xs ${active ? "bg-white shadow-sm text-slate-900" : "text-slate-500"}`}
    >
      {icon}
      <span className="hidden lg:inline">{label}</span>
    </button>
  );
}

function Th({
  label,
  k,
  sort,
  onSort,
}: {
  label: string;
  k: SortKey;
  sort: { key: SortKey; dir: "asc" | "desc" };
  onSort: (k: SortKey) => void;
}) {
  const active = sort.key === k;
  return (
    <th className="px-3 py-2 text-left font-medium">
      <button className="inline-flex items-center gap-1 hover:text-slate-900" onClick={() => onSort(k)}>
        {label}
        {active && (sort.dir === "desc" ? <ArrowDown size={12} /> : <ArrowUp size={12} />)}
      </button>
    </th>
  );
}

function LeadRow({
  lead: l,
  selected,
  active,
  onToggle,
  onOpen,
}: {
  lead: Lead;
  selected: boolean;
  active: boolean;
  onToggle: (v: boolean) => void;
  onOpen: () => void;
}) {
  const tel = telLink(l);
  const wa = whatsappLink(l);
  return (
    // Rows slide to their new place when sorting or filtering; added rows fade in, removed ones fade out.
    <motion.tr
      layout="position"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.12 } }}
      transition={{ layout: { type: "spring", stiffness: 520, damping: 42 }, opacity: { duration: 0.2 } }}
      className={`cursor-pointer ${active ? "bg-blue-50" : "hover:bg-slate-50"}`}
      onClick={onOpen}
    >
      <td className="px-3 py-2" onClick={(e) => e.stopPropagation()}>
        <input
          type="checkbox"
          className="accent-blue-600"
          checked={selected}
          onChange={(e) => onToggle(e.target.checked)}
          aria-label={`Select ${l.name}`}
        />
      </td>
      <td className="px-3 py-2 max-w-[280px]">
        <p className="font-medium text-slate-900 truncate">{l.name}</p>
        <p className="text-xs text-slate-500 truncate">
          {[l.category, l.locality].filter(Boolean).join(" · ")}
          {l.status && l.status !== "new" && <span className="ml-1 text-violet-700">· {l.status}</span>}
        </p>
      </td>
      <td className="px-3 py-2 tabular-nums whitespace-nowrap">
        {l.rating != null ? (
          <span className="inline-flex items-center gap-1">
            <Star size={12} className="text-amber-500 fill-amber-500" />
            {l.rating.toFixed(1)}
          </span>
        ) : (
          <span className="text-slate-300">-</span>
        )}
      </td>
      <td className="px-3 py-2 tabular-nums text-slate-600">{l.reviewCount ?? "-"}</td>
      <td className="px-3 py-2 whitespace-nowrap text-slate-700">{l.phone || l.intlPhone || <span className="text-slate-300">-</span>}</td>
      <td className="px-3 py-2">
        <span className="flex items-center gap-1.5">
          <Globe size={14} className={l.website ? "text-blue-600" : "text-slate-200"} aria-label={l.website ? "Has website" : "No website"} />
          <Mail
            size={14}
            className={l.emails.length ? "text-blue-600" : l.enrichStatus === "pending" ? "text-amber-400 animate-pulse" : "text-slate-200"}
            aria-label={l.emails.length ? `${l.emails.length} emails` : "No email"}
          />
          {Object.keys(l.socials).length > 0 && (
            <span className="text-xs text-slate-500">+{Object.keys(l.socials).length}</span>
          )}
        </span>
      </td>
      <td className="px-3 py-2 tabular-nums">
        {l.aiScore != null ? (
          <span
            className={`rounded px-1.5 py-0.5 text-xs font-medium ${
              l.aiScore >= 75 ? "bg-green-50 text-green-800" : l.aiScore >= 50 ? "bg-amber-50 text-amber-800" : "bg-slate-100 text-slate-600"
            }`}
          >
            {l.aiScore}
          </span>
        ) : (
          <span className="text-slate-300">-</span>
        )}
      </td>
      <td className="px-3 py-2" onClick={(e) => e.stopPropagation()}>
        <span className="flex justify-end gap-0.5">
          <IconLink href={tel} label="Call" icon={<Phone size={14} />} />
          <IconLink href={wa} label="WhatsApp" icon={<MessageCircle size={14} />} external />
          <IconLink href={directionsLink(l)} label="Directions" icon={<Navigation size={14} />} external />
          <IconLink href={l.website} label="Website" icon={<Globe size={14} />} external />
        </span>
      </td>
    </motion.tr>
  );
}

function IconLink({ href, label, icon, external }: { href: string | null; label: string; icon: React.ReactNode; external?: boolean }) {
  if (!href) return <span className="p-1.5 text-slate-200">{icon}</span>;
  return (
    <a
      href={href}
      title={label}
      aria-label={label}
      target={external ? "_blank" : undefined}
      rel="noreferrer"
      className="rounded p-1.5 text-slate-500 hover:bg-blue-50 hover:text-blue-700"
    >
      {icon}
    </a>
  );
}
