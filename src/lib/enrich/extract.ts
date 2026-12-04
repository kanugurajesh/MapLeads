import * as cheerio from "cheerio";

const EMAIL_RE = /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,24}/gi;
const BAD_EMAIL_TLDS = /\.(png|jpe?g|gif|svg|webp|bmp|ico|css|js|mp4|pdf)$/i;
const BAD_EMAIL_HOSTS =
  /(example\.(com|org)|domain\.com|email\.com|sentry\.io|sentry-next\.wixpress\.com|wixpress\.com|godaddy\.com|yourdomain|test\.com)$/i;

const SOCIAL_PATTERNS: [string, RegExp][] = [
  ["facebook", /^https?:\/\/(www\.|m\.)?(facebook|fb)\.com\/(?!sharer|share|dialog|plugins|tr\b)[^?#]+/i],
  ["instagram", /^https?:\/\/(www\.)?instagram\.com\/(?!p\/|share)[^?#]+/i],
  ["linkedin", /^https?:\/\/([a-z]{2,3}\.)?linkedin\.com\/(company|in|school)\/[^?#]+/i],
  ["twitter", /^https?:\/\/(www\.)?(twitter|x)\.com\/(?!share|intent|home)[^?#]+/i],
  ["youtube", /^https?:\/\/(www\.)?youtube\.com\/(@|c\/|channel\/|user\/)[^?#]+/i],
  ["whatsapp", /^https?:\/\/(wa\.me|api\.whatsapp\.com|chat\.whatsapp\.com)\/[^#]+/i],
];

export interface ExtractedContacts {
  emails: string[];
  socials: Record<string, string>;
  phones: string[];
  contactLinks: string[];
}

export function cleanEmail(raw: string): string | null {
  const e = raw.trim().toLowerCase().replace(/^mailto:/, "").split("?")[0];
  if (!/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,24}$/.test(e)) return null;
  if (BAD_EMAIL_TLDS.test(e)) return null;
  const host = e.split("@")[1];
  if (BAD_EMAIL_HOSTS.test(host)) return null;
  if (/^[0-9a-f]{16,}@/.test(e)) return null; // tracking hashes
  return e;
}

/** Decode common obfuscations like "info [at] site [dot] com". */
function deobfuscate(text: string): string {
  return text
    .replace(/\s*[[(]\s*at\s*[\])]\s*/gi, "@")
    .replace(/\s*[[(]\s*dot\s*[\])]\s*/gi, ".");
}

export function extractContacts(html: string, pageUrl: string): ExtractedContacts {
  const $ = cheerio.load(html);
  const emails = new Set<string>();
  const phones = new Set<string>();
  const socials: Record<string, string> = {};
  const contactLinks = new Set<string>();
  let base: URL;
  try {
    base = new URL(pageUrl);
  } catch {
    base = new URL("http://invalid.local");
  }

  // Cloudflare email protection
  $("[data-cfemail]").each((_, el) => {
    const decoded = decodeCfEmail($(el).attr("data-cfemail") ?? "");
    const e = decoded && cleanEmail(decoded);
    if (e) emails.add(e);
  });

  $("a[href]").each((_, el) => {
    const href = ($(el).attr("href") ?? "").trim();
    if (!href) return;
    if (/^mailto:/i.test(href)) {
      const e = cleanEmail(decodeURIComponent(href));
      if (e) emails.add(e);
      return;
    }
    if (/^tel:/i.test(href)) {
      const t = decodeURIComponent(href.slice(4)).replace(/[^\d+]/g, "");
      if (t.replace(/\D/g, "").length >= 7) phones.add(t);
      return;
    }
    let abs: URL;
    try {
      abs = new URL(href, base);
    } catch {
      return;
    }
    const s = abs.toString();
    for (const [name, re] of SOCIAL_PATTERNS) {
      if (!socials[name] && re.test(s)) socials[name] = s.replace(/\/$/, "");
    }
    const text = $(el).text().toLowerCase();
    if (
      abs.hostname.replace(/^www\./, "") === base.hostname.replace(/^www\./, "") &&
      /contact|about|reach|enquir|inquir|support|connect/i.test(abs.pathname + " " + text)
    ) {
      abs.hash = "";
      contactLinks.add(abs.toString());
    }
  });

  $("script, style, noscript").remove();
  const text = deobfuscate($("body").text() || $.root().text());
  for (const m of text.matchAll(EMAIL_RE)) {
    const e = cleanEmail(m[0]);
    if (e) emails.add(e);
  }

  return {
    emails: [...emails].slice(0, 10),
    socials,
    phones: [...phones].slice(0, 5),
    contactLinks: [...contactLinks].slice(0, 5),
  };
}

export function decodeCfEmail(hex: string): string | null {
  if (!/^[0-9a-f]+$/i.test(hex) || hex.length < 4) return null;
  const key = parseInt(hex.slice(0, 2), 16);
  let out = "";
  for (let i = 2; i < hex.length; i += 2) out += String.fromCharCode(parseInt(hex.slice(i, i + 2), 16) ^ key);
  return out;
}

/** Minimal robots.txt check for the "*" user agent. */
export function isAllowedByRobots(robotsTxt: string, path: string): boolean {
  let applies = false;
  const disallows: string[] = [];
  const allows: string[] = [];
  for (const rawLine of robotsTxt.split(/\r?\n/)) {
    const line = rawLine.split("#")[0].trim();
    const m = line.match(/^([a-z-]+)\s*:\s*(.*)$/i);
    if (!m) continue;
    const key = m[1].toLowerCase();
    const val = m[2].trim();
    if (key === "user-agent") applies = val === "*";
    else if (applies && key === "disallow" && val) disallows.push(val);
    else if (applies && key === "allow" && val) allows.push(val);
  }
  const longest = (rules: string[]) =>
    rules.filter((r) => path.startsWith(r.replace(/\*.*$/, ""))).reduce((a, r) => Math.max(a, r.length), -1);
  const d = longest(disallows);
  return d < 0 || longest(allows) >= d;
}
