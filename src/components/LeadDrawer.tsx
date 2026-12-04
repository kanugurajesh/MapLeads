"use client";

import { useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import {
  Clock,
  ExternalLink,
  Globe,
  Loader2,
  Mail,
  MapPin,
  MessageCircle,
  Navigation,
  Phone,
  RefreshCw,
  Sparkles,
  Star,
  X,
} from "lucide-react";
import { directionsLink, mapsLink, telLink, whatsappLink } from "@/lib/links";
import { LEAD_STATUSES, type Lead, type LeadStatus, type PlaceDetails } from "@/lib/types";
import { Badge, Button, Select, api } from "./ui";

const camel = (s: string) => s.replace(/([A-Z])/g, " $1").replace(/^./, (m) => m.toUpperCase());

interface DrawerProps {
  lead: Lead;
  onClose: () => void;
  onChanged: () => void;
  listId?: number;
}

/**
 * Slides in from the right. Render it inside <AnimatePresence> so it can also slide out.
 * The panel stays mounted while you switch leads; only its contents are swapped.
 */
export function LeadDrawer(props: DrawerProps) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    ref.current?.scrollTo({ top: 0 });
  }, [props.lead.id]);
  return (
    <motion.aside
      ref={ref}
      initial={{ x: "100%" }}
      animate={{ x: 0 }}
      exit={{ x: "100%", transition: { duration: 0.2, ease: "easeIn" } }}
      transition={{ type: "spring", stiffness: 420, damping: 40, mass: 0.9 }}
      className="fixed right-0 top-0 z-[1150] h-screen w-full max-w-md overflow-y-auto border-l border-slate-200 bg-white shadow-2xl"
    >
      <motion.div
        key={props.lead.id}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.18 }}
      >
        <LeadDrawerBody {...props} />
      </motion.div>
    </motion.aside>
  );
}

function LeadDrawerBody({ lead, onClose, onChanged, listId }: DrawerProps) {
  const [details, setDetails] = useState<PlaceDetails | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notes, setNotes] = useState(lead.notes ?? "");

  // LeadDrawer renders this with key={lead.id}, so state resets per lead.
  useEffect(() => {
    api<{ details: PlaceDetails | null }>(`/api/places/${encodeURIComponent(lead.id)}`)
      .then((r) => setDetails(r.details))
      .catch(() => undefined);
  }, [lead.id]);

  async function loadDetails() {
    setLoading(true);
    setError(null);
    try {
      const r = await api<{ details: PlaceDetails }>(`/api/places/${encodeURIComponent(lead.id)}`, { method: "POST" });
      setDetails(r.details);
      onChanged();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }

  async function updateItem(patch: { status?: LeadStatus; notes?: string }) {
    if (!listId) return;
    await api(`/api/lists/${listId}/items`, { method: "PATCH", json: { placeId: lead.id, ...patch } });
    onChanged();
  }

  const tel = telLink(lead);
  const wa = whatsappLink(lead);
  const attrs = Object.entries(details?.attributes ?? {}).filter(([, v]) => v);

  return (
    <>
      <div className="sticky top-0 bg-white border-b border-slate-100 px-5 py-4 flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <h2 className="text-lg font-semibold text-slate-900">{lead.name}</h2>
          <div className="flex flex-wrap items-center gap-1.5 mt-1">
            {lead.category && <Badge color="blue">{lead.category}</Badge>}
            {lead.rating != null && (
              <Badge color="amber">
                <Star size={11} className="fill-current" /> {lead.rating.toFixed(1)} · {lead.reviewCount ?? 0} reviews
              </Badge>
            )}
            {lead.businessStatus && lead.businessStatus !== "OPERATIONAL" && (
              <Badge color="red">{camel(lead.businessStatus.toLowerCase().replace(/_/g, " "))}</Badge>
            )}
          </div>
        </div>
        <Button variant="ghost" size="sm" onClick={onClose} aria-label="Close">
          <X size={18} />
        </Button>
      </div>

      <div className="px-5 py-4 space-y-5">
        <div className="grid grid-cols-2 gap-2">
          <ActionLink href={tel} icon={<Phone size={15} />} label="Call" />
          <ActionLink href={wa} icon={<MessageCircle size={15} />} label="WhatsApp" external />
          <ActionLink href={directionsLink(lead)} icon={<Navigation size={15} />} label="Directions" external />
          <ActionLink href={mapsLink(lead)} icon={<MapPin size={15} />} label="Google Maps" external />
        </div>

        <Section title="Contact">
          <Row icon={<MapPin size={14} />}>{lead.address ?? "-"}</Row>
          <Row icon={<Phone size={14} />}>
            {lead.intlPhone || lead.phone ? (
              <a href={tel!} className="text-blue-700 hover:underline">
                {lead.intlPhone || lead.phone}
              </a>
            ) : (
              <span className="text-slate-400">No phone listed</span>
            )}
          </Row>
          <Row icon={<Globe size={14} />}>
            {lead.website ? (
              <a href={lead.website} target="_blank" rel="noreferrer" className="text-blue-700 hover:underline break-all">
                {lead.website.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "")}
              </a>
            ) : (
              <span className="text-slate-400">No website. Could be a sales opening.</span>
            )}
          </Row>
          <Row icon={<Mail size={14} />}>
            {lead.emails.length ? (
              <span className="flex flex-col">
                {lead.emails.map((e) => (
                  <a key={e} href={`mailto:${e}`} className="text-blue-700 hover:underline">
                    {e}
                  </a>
                ))}
              </span>
            ) : (
              <span className="text-slate-400">
                {lead.enrichStatus === "pending"
                  ? "Searching website…"
                  : lead.enrichStatus === "done"
                    ? "No email found on website"
                    : "Not checked. Use “Find emails”."}
              </span>
            )}
          </Row>
          {Object.keys(lead.socials).length > 0 && (
            <div className="flex flex-wrap gap-1.5 pl-6">
              {Object.entries(lead.socials).map(([k, v]) => (
                <a
                  key={k}
                  href={v}
                  target="_blank"
                  rel="noreferrer"
                  className="rounded-full border border-slate-200 px-2.5 py-0.5 text-xs text-slate-700 hover:bg-slate-50 capitalize"
                >
                  {k}
                </a>
              ))}
            </div>
          )}
        </Section>

        {lead.aiScore != null && (
          <Section title="AI fit for your offering">
            <div className="rounded-lg bg-violet-50 p-3 text-sm space-y-1.5">
              <p className="flex items-center gap-2 font-medium text-violet-900">
                <Sparkles size={14} /> Score {lead.aiScore}/100
              </p>
              <p className="text-slate-700">{lead.aiReason}</p>
              {lead.aiPitch && (
                <p className="text-slate-800 border-l-2 border-violet-300 pl-2 italic">&ldquo;{lead.aiPitch}&rdquo;</p>
              )}
            </div>
          </Section>
        )}

        {listId && (
          <Section title="Pipeline">
            <div className="flex gap-2 items-center">
              <Select
                value={lead.status ?? "new"}
                onChange={(e) => updateItem({ status: e.target.value as LeadStatus })}
              >
                {LEAD_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {camel(s)}
                  </option>
                ))}
              </Select>
            </div>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              onBlur={() => notes !== (lead.notes ?? "") && updateItem({ notes })}
              rows={3}
              placeholder="Notes: who you spoke to, follow-up date…"
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-500"
            />
          </Section>
        )}

        {lead.hours?.length ? (
          <Section title="Opening hours">
            <ul className="text-sm text-slate-700 space-y-0.5">
              {lead.hours.map((h) => (
                <li key={h} className="flex gap-2">
                  <Clock size={13} className="mt-1 text-slate-400" /> {h}
                </li>
              ))}
            </ul>
          </Section>
        ) : null}

        <Section
          title="About, services & reviews"
          action={
            <Button size="sm" onClick={loadDetails} disabled={loading} title="Uses 1 Place Details request">
              {loading ? <Loader2 size={13} className="animate-spin" /> : details ? <RefreshCw size={13} /> : <ExternalLink size={13} />}
              {details ? "Refresh" : "Load from Google"}
            </Button>
          }
        >
          {error && <p className="text-sm text-red-700">{error}</p>}
          {!details && !error && (
            <p className="text-sm text-slate-500">
              Load the description, what they offer (delivery, parking, payments, accessibility…) and the latest reviews.
            </p>
          )}
          {details && (
            <div className="space-y-3">
              {details.summary && <p className="text-sm text-slate-700">{details.summary}</p>}
              {details.reviewSummary && (
                <p className="text-sm text-slate-600 italic">What reviewers say: {details.reviewSummary}</p>
              )}
              {attrs.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {attrs.map(([k]) => (
                    <span key={k} className="rounded-full bg-green-50 px-2 py-0.5 text-xs text-green-800">
                      ✓ {camel(k)}
                    </span>
                  ))}
                </div>
              )}
              {details.reviews.map((r, i) => (
                <div key={i} className="rounded-lg border border-slate-100 p-3 text-sm">
                  <p className="flex justify-between text-xs text-slate-500 mb-1">
                    <span>
                      {r.author ?? "Reviewer"} · {"★".repeat(Math.round(r.rating ?? 0))}
                    </span>
                    <span>{r.relativeTime}</span>
                  </p>
                  <p className="text-slate-700 line-clamp-5">{r.text}</p>
                </div>
              ))}
              <p className="text-xs text-slate-400">Fetched {new Date(details.fetchedAt).toLocaleString()}</p>
            </div>
          )}
        </Section>
      </div>
    </>
  );
}

function Section({ title, children, action }: { title: string; children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <section className="space-y-2">
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">{title}</h3>
        {action}
      </div>
      {children}
    </section>
  );
}

function Row({ icon, children }: { icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="flex gap-2 text-sm text-slate-700">
      <span className="mt-0.5 text-slate-400">{icon}</span>
      <div className="min-w-0">{children}</div>
    </div>
  );
}

function ActionLink({
  href,
  icon,
  label,
  external,
}: {
  href: string | null;
  icon: React.ReactNode;
  label: string;
  external?: boolean;
}) {
  if (!href)
    return (
      <span className="flex items-center justify-center gap-2 rounded-md border border-slate-100 py-2 text-sm text-slate-300">
        {icon} {label}
      </span>
    );
  return (
    <a
      href={href}
      target={external ? "_blank" : undefined}
      rel="noreferrer"
      className="flex items-center justify-center gap-2 rounded-md border border-slate-200 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
    >
      {icon} {label}
    </a>
  );
}
