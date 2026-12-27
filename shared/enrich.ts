import type { SocialLinks } from "../src/types.ts";

const BLOCKED_HOST_PATTERNS = [
  /^localhost$/i,
  /^127\./,
  /^10\./,
  /^0\./,
  /^169\.254\./,
  /^192\.168\./,
  /^172\.(1[6-9]|2\d|3[0-1])\./,
  /^\[?::1\]?$/,
  /^\[?fc/i,
  /^\[?fd/i,
  /^\[?fe80/i,
  /\.local$/i,
  /\.internal$/i,
  /\.localhost$/i,
];

const IGNORED_EMAIL_DOMAINS = [
  "example.com",
  "example.org",
  "sentry.io",
  "wixpress.com",
  "wix.com",
  "squarespace.com",
  "shopify.com",
  "wordpress.org",
  "wordpress.com",
  "googleapis.com",
  "google.com",
  "gstatic.com",
  "cloudflare.com",
  "schema.org",
  "w3.org",
  "domain.com",
  "email.com",
  "yoursite.com",
  "mysite.com",
  "yourdomain.com",
  "company.com",
  "test.com",
];

const IGNORED_EMAIL_EXT = /\.(png|jpe?g|gif|webp|svg|ico|css|js|woff2?|ttf|pdf|zip)$/i;

const SKIP_ENRICH_DOMAINS = [
  "facebook.com",
  "instagram.com",
  "tiktok.com",
  "youtube.com",
  "twitter.com",
  "x.com",
  "linkedin.com",
  "tripadvisor.com",
  "tripadvisor.co.id",
  "tripadvisor.co.uk",
  "google.com",
  "maps.google.com",
  "goo.gl",
  "g.page",
  "booking.com",
  "agoda.com",
  "expedia.com",
  "klook.com",
  "viator.com",
  "getyourguide.com",
  "whatsapp.com",
  "wa.me",
  "linktr.ee",
];

export interface EnrichmentResult {
  emails: string[];
  socials: SocialLinks;
  phones: string[];
  reached: boolean;
}

export function normalizeUrl(raw: string): string | null {
  if (!raw || typeof raw !== "string") return null;
  let trimmed = raw.trim();
  if (!trimmed) return null;
  if (!/^https?:\/\//i.test(trimmed)) {
    trimmed = `https://${trimmed}`;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
    if (parsed.username || parsed.password) return null;
    const host = parsed.hostname.toLowerCase();
    if (!host || !host.includes(".")) return null;
    if (BLOCKED_HOST_PATTERNS.some((re) => re.test(host))) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

function shouldSkipSite(urlStr: string): boolean {
  try {
    const host = new URL(urlStr).hostname.toLowerCase().replace(/^www\./, "");
    return SKIP_ENRICH_DOMAINS.some((d) => host === d || host.endsWith(`.${d}`));
  } catch {
    return true;
  }
}

async function fetchHtmlSafely(urlStr: string, timeoutMs = 4000): Promise<string | null> {
  const safeUrl = normalizeUrl(urlStr);
  if (!safeUrl) return null;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(safeUrl, {
      method: "GET",
      redirect: "follow",
      signal: controller.signal,
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; MapLeadBot/1.0)",
        Accept: "text/html,application/xhtml+xml",
      },
    });

    if (!res.ok) return null;
    if (res.url && !normalizeUrl(res.url)) return null;

    const contentType = res.headers.get("content-type") ?? "";
    if (!contentType.includes("text/html") && !contentType.includes("application/xhtml")) {
      return null;
    }

    const reader = res.body?.getReader();
    if (!reader) return null;

    const maxBytes = 400 * 1024;
    const chunks: Uint8Array[] = [];
    let total = 0;

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        total += value.byteLength;
        if (total > maxBytes) {
          chunks.push(value.subarray(0, maxBytes - (total - value.byteLength)));
          break;
        }
        chunks.push(value);
      }
    }
    reader.cancel().catch(() => {});

    const merged = new Uint8Array(chunks.reduce((acc, c) => acc + c.byteLength, 0));
    let offset = 0;
    for (const c of chunks) {
      merged.set(c, offset);
      offset += c.byteLength;
    }
    return new TextDecoder("utf-8", { fatal: false }).decode(merged);
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function cleanEmail(raw: string): string | null {
  const decoded = raw.replace(/^mailto:/i, "").split("?")[0].trim().toLowerCase();
  if (decoded.length < 5 || decoded.length > 100) return null;
  if (!/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,12}$/.test(decoded)) return null;
  if (IGNORED_EMAIL_EXT.test(decoded)) return null;
  const domain = decoded.split("@")[1];
  if (!domain) return null;
  if (IGNORED_EMAIL_DOMAINS.some((d) => domain === d || domain.endsWith(`.${d}`))) {
    return null;
  }
  if (decoded.startsWith("noreply") || decoded.startsWith("no-reply")) return null;
  return decoded;
}

function extractEmails(html: string): string[] {
  const found = new Set<string>();
  const mailtoRegex = /mailto:([^\s"'<>?]+)/gi;
  let match: RegExpExecArray | null;
  while ((match = mailtoRegex.exec(html)) !== null) {
    try {
      const cleaned = cleanEmail(decodeURIComponent(match[1]));
      if (cleaned) found.add(cleaned);
    } catch {
      const cleaned = cleanEmail(match[1]);
      if (cleaned) found.add(cleaned);
    }
  }

  const stripped = html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ");
  const emailRegex = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,12}/g;
  while ((match = emailRegex.exec(stripped)) !== null) {
    const cleaned = cleanEmail(match[0]);
    if (cleaned) found.add(cleaned);
  }
  return Array.from(found).slice(0, 6);
}

function extractPhones(html: string): string[] {
  const found = new Set<string>();
  const telRegex = /href=["']tel:([^"']+)["']/gi;
  let match: RegExpExecArray | null;
  while ((match = telRegex.exec(html)) !== null) {
    const raw = match[1].replace(/[^\d+()\-\s]/g, "").trim();
    const digits = raw.replace(/\D/g, "");
    if (digits.length >= 7 && digits.length <= 15) {
      found.add(raw);
    }
  }
  return Array.from(found).slice(0, 3);
}

function cleanSocialUrl(raw: string): string | null {
  try {
    const u = new URL(raw.replace(/&amp;/g, "&"));
    if (u.protocol !== "https:" && u.protocol !== "http:") return null;
    u.hash = "";
    u.searchParams.delete("utm_source");
    u.searchParams.delete("utm_medium");
    u.searchParams.delete("utm_campaign");
    u.searchParams.delete("fbclid");
    u.searchParams.delete("igsh");
    return u.toString().replace(/\/$/, "");
  } catch {
    return null;
  }
}

function extractSocials(html: string): SocialLinks {
  const socials: SocialLinks = {};
  const patterns: Array<[keyof SocialLinks, RegExp]> = [
    ["facebook", /https?:\/\/(?:www\.|m\.)?facebook\.com\/(?!sharer|share\.php|plugins|dialog|tr\?)[A-Za-z0-9._-]{2,}[^\s"'<>)]*/gi],
    ["instagram", /https?:\/\/(?:www\.)?instagram\.com\/(?!p\/|reel\/|explore\/|share\/)[A-Za-z0-9._]{2,}[^\s"'<>)]*/gi],
    ["youtube", /https?:\/\/(?:www\.)?youtube\.com\/(?:@|channel\/|c\/|user\/)[A-Za-z0-9._-]{2,}[^\s"'<>)]*/gi],
    ["twitter", /https?:\/\/(?:www\.)?(?:twitter\.com|x\.com)\/(?!intent|share|home|search)[A-Za-z0-9_]{2,}[^\s"'<>)]*/gi],
    ["tiktok", /https?:\/\/(?:www\.)?tiktok\.com\/@[A-Za-z0-9._]{2,}[^\s"'<>)]*/gi],
    ["linkedin", /https?:\/\/(?:www\.)?linkedin\.com\/(?:company|in)\/[A-Za-z0-9._-]{2,}[^\s"'<>)]*/gi],
    ["whatsapp", /https?:\/\/(?:wa\.me|api\.whatsapp\.com\/send\?phone=)[0-9+]{7,18}[^\s"'<>)]*/gi],
  ];

  for (const [key, regex] of patterns) {
    const match = html.match(regex);
    if (match?.[0]) {
      const cleaned = cleanSocialUrl(match[0].replace(/[.,;]+$/, ""));
      if (cleaned) socials[key] = cleaned;
    }
  }
  return socials;
}

function findContactPageUrl(html: string, baseUrl: string): string | null {
  const anchorRegex = /<a[^>]+href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
  let match: RegExpExecArray | null;
  while ((match = anchorRegex.exec(html)) !== null) {
    const href = match[1].trim();
    const label = match[2].replace(/<[^>]+>/g, " ").trim().toLowerCase();
    if (
      /contact|about|hubungi|kontak/i.test(href) ||
      /contact|hubungi kami|kontak/i.test(label)
    ) {
      if (href.startsWith("mailto:") || href.startsWith("tel:") || href.startsWith("#")) {
        continue;
      }
      try {
        const resolved = new URL(href, baseUrl);
        const baseHost = new URL(baseUrl).hostname.replace(/^www\./, "");
        const resolvedHost = resolved.hostname.replace(/^www\./, "");
        if (resolvedHost === baseHost) {
          return normalizeUrl(resolved.toString());
        }
      } catch {
        continue;
      }
    }
  }
  return null;
}

export async function enrichWebsite(rawUrl: string): Promise<EnrichmentResult> {
  const normalized = normalizeUrl(rawUrl);
  if (!normalized || shouldSkipSite(normalized)) {
    return { emails: [], socials: {}, phones: [], reached: false };
  }

  const homeHtml = await fetchHtmlSafely(normalized, 3800);
  if (!homeHtml) {
    return { emails: [], socials: {}, phones: [], reached: false };
  }

  const emailSet = new Set(extractEmails(homeHtml));
  const phoneSet = new Set(extractPhones(homeHtml));
  const socials: SocialLinks = extractSocials(homeHtml);

  if (emailSet.size === 0 || Object.keys(socials).length < 2) {
    const contactUrl = findContactPageUrl(homeHtml, normalized);
    if (contactUrl && contactUrl !== normalized) {
      const contactHtml = await fetchHtmlSafely(contactUrl, 3200);
      if (contactHtml) {
        for (const e of extractEmails(contactHtml)) emailSet.add(e);
        for (const p of extractPhones(contactHtml)) phoneSet.add(p);
        const moreSocials = extractSocials(contactHtml);
        for (const [k, v] of Object.entries(moreSocials)) {
          const key = k as keyof SocialLinks;
          if (!socials[key] && v) socials[key] = v;
        }
      }
    }
  }

  return {
    emails: Array.from(emailSet).slice(0, 5),
    socials,
    phones: Array.from(phoneSet).slice(0, 3),
    reached: true,
  };
}
