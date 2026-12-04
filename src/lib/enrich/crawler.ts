import pLimit from "p-limit";
import type { Enrichment } from "../types";
import { extractContacts, isAllowedByRobots } from "./extract";

const UA = "Mozilla/5.0 (compatible; MapLeads/1.0; +local lead research tool)";
const MAX_BYTES = 1_500_000;
const TIMEOUT_MS = 10_000;

function isPrivateHost(host: string): boolean {
  return (
    host === "localhost" ||
    host.endsWith(".local") ||
    /^(127\.|10\.|192\.168\.|169\.254\.|0\.)/.test(host) ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(host) ||
    host === "[::1]"
  );
}

async function fetchText(url: string): Promise<{ text: string; finalUrl: string } | null> {
  const res = await fetch(url, {
    headers: { "User-Agent": UA, Accept: "text/html,application/xhtml+xml,text/plain;q=0.9" },
    redirect: "follow",
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) return null;
  const type = res.headers.get("content-type") ?? "";
  if (type && !/text\/html|xhtml|text\/plain/i.test(type)) return null;
  const reader = res.body?.getReader();
  if (!reader) return { text: await res.text(), finalUrl: res.url || url };
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (size < MAX_BYTES) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    size += value.byteLength;
  }
  await reader.cancel().catch(() => undefined);
  return { text: Buffer.concat(chunks).toString("utf8"), finalUrl: res.url || url };
}

const robotsCache = new Map<string, string>();

async function robotsFor(origin: string): Promise<string> {
  if (robotsCache.has(origin)) return robotsCache.get(origin)!;
  let txt = "";
  try {
    const r = await fetchText(`${origin}/robots.txt`);
    txt = r?.text ?? "";
  } catch {
    txt = "";
  }
  robotsCache.set(origin, txt);
  return txt;
}

/** Crawl a business website (home page + up to 3 contact/about pages) for emails and social profiles. */
export async function crawlWebsite(website: string): Promise<Enrichment> {
  let start: URL;
  try {
    start = new URL(website);
  } catch {
    return { status: "skipped", emails: [], socials: {}, phones: [], error: "Invalid website URL" };
  }
  if (!/^https?:$/.test(start.protocol) || isPrivateHost(start.hostname)) {
    return { status: "skipped", emails: [], socials: {}, phones: [], error: "Unsupported URL" };
  }

  const emails = new Set<string>();
  const phones = new Set<string>();
  const socials: Record<string, string> = {};
  const visited = new Set<string>();
  const queue = [start.toString()];
  const extraPaths = ["/contact", "/contact-us", "/about"];
  let pages = 0;
  let lastError: string | null = null;

  while (queue.length && pages < 4) {
    const url = queue.shift()!;
    if (visited.has(url)) continue;
    visited.add(url);
    const u = new URL(url);
    const robots = await robotsFor(u.origin);
    if (robots && !isAllowedByRobots(robots, u.pathname)) continue;
    try {
      const page = await fetchText(url);
      pages++;
      if (!page) continue;
      const found = extractContacts(page.text, page.finalUrl);
      found.emails.forEach((e) => emails.add(e));
      found.phones.forEach((p) => phones.add(p));
      for (const [k, v] of Object.entries(found.socials)) socials[k] ??= v;
      if (pages === 1) {
        const fromLinks = found.contactLinks.filter((l) => !visited.has(l));
        queue.push(...fromLinks.slice(0, 2));
        if (!fromLinks.length) {
          const origin = new URL(page.finalUrl).origin;
          queue.push(...extraPaths.map((p) => origin + p));
        }
      }
      if (emails.size >= 3 && pages >= 2) break;
    } catch (err) {
      pages++;
      lastError = err instanceof Error ? err.message : String(err);
      if (pages === 1) break; // home page unreachable
    }
  }

  if (!emails.size && !Object.keys(socials).length && lastError && pages <= 1) {
    return { status: "error", emails: [], socials: {}, phones: [], error: lastError };
  }
  return { status: "done", emails: [...emails], socials, phones: [...phones], error: null };
}

export async function crawlMany(
  sites: { id: string; website: string }[],
  onResult: (id: string, e: Enrichment) => void,
  concurrency = 5,
) {
  const limit = pLimit(concurrency);
  await Promise.all(
    sites.map((s) =>
      limit(async () => {
        let e: Enrichment;
        try {
          e = await crawlWebsite(s.website);
        } catch (err) {
          e = { status: "error", emails: [], socials: {}, phones: [], error: String(err) };
        }
        onResult(s.id, e);
      }),
    ),
  );
}
