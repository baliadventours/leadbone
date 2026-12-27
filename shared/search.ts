import { GoogleGenAI } from "@google/genai";
import { enrichWebsite, normalizeUrl } from "./enrich.ts";
import type {
  BusinessRecord,
  DataSource,
  SearchQuery,
  SearchResponse,
  SocialLinks,
} from "../src/types.ts";

export type AiProvider = "gemini" | "openrouter";

export interface SearchProviderConfig {
  provider?: string;
  geminiApiKey?: string;
  openrouterApiKey?: string;
  openrouterModel?: string;
  appUrl?: string;
}

export const DEFAULT_OPENROUTER_MODEL = "google/gemini-2.5-flash";

export function resolveAiProvider(raw: string | undefined): AiProvider {
  const normalized = (raw ?? "").trim().toLowerCase();
  if (normalized === "openrouter") return "openrouter";
  return "gemini";
}

function createAiClient(apiKey: string | undefined): GoogleGenAI {
  if (!apiKey || !apiKey.trim()) {
    throw new Error(
      "GEMINI_API_KEY is not configured. Set it as a Cloudflare secret or switch AI_PROVIDER=openrouter with OPENROUTER_API_KEY."
    );
  }
  return new GoogleGenAI({
    apiKey: apiKey.trim(),
    httpOptions: { headers: { "User-Agent": "aistudio-build" } },
  });
}

function normalizeName(name: string): string {
  return name
    .toLowerCase()
    .replace(/\b(pt|cv|ltd|llc|inc|co|tbk|indonesia|bali|tours?|travel|agency)\b/g, " ")
    .replace(/[^a-z0-9]/g, "")
    .trim();
}

function extractDomain(url: string): string {
  if (!url) return "";
  try {
    return new URL(normalizeUrl(url) ?? url).hostname
      .toLowerCase()
      .replace(/^www\./, "");
  } catch {
    return "";
  }
}

function extractJsonArray(text: string): unknown[] {
  const trimmed = text.trim();
  if (!trimmed) return [];

  const fenceMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenceMatch ? fenceMatch[1].trim() : trimmed;

  const tryParse = (str: string): unknown[] | null => {
    try {
      const parsed = JSON.parse(str);
      if (Array.isArray(parsed)) return parsed;
      if (parsed && Array.isArray(parsed.businesses)) return parsed.businesses;
      return null;
    } catch {
      return null;
    }
  };

  const direct = tryParse(candidate);
  if (direct) return direct;

  const start = candidate.indexOf("[");
  const end = candidate.lastIndexOf("]");
  if (start !== -1 && end > start) {
    const sliced = tryParse(candidate.slice(start, end + 1));
    if (sliced) return sliced;
  }

  return [];
}

interface MapsPlaceEntry {
  name: string;
  url: string;
  reviewSnippets: string[];
}

interface RawBusinessCandidate {
  name?: string;
  address?: string;
  phone?: string;
  email?: string;
  website?: string;
  rating?: number | string | null;
  reviewCount?: number | string | null;
  googleMapsUrl?: string;
  tripadvisorUrl?: string;
  sources?: string[];
  socials?: Record<string, string | undefined>;
  notes?: string;
}

function sanitizeString(val: unknown): string {
  return typeof val === "string" ? val.trim() : "";
}

function sanitizeNumber(val: unknown): number | null {
  if (typeof val === "number" && Number.isFinite(val)) return val;
  if (typeof val === "string") {
    const cleaned = val.replace(/[^\d.]/g, "");
    const num = Number(cleaned);
    return Number.isFinite(num) && num > 0 ? num : null;
  }
  return null;
}

function sanitizeSocials(raw: Record<string, string | undefined> | undefined): SocialLinks {
  if (!raw || typeof raw !== "object") return {};
  const out: SocialLinks = {};
  const keys: Array<keyof SocialLinks> = [
    "facebook",
    "instagram",
    "youtube",
    "twitter",
    "tiktok",
    "linkedin",
    "whatsapp",
  ];
  for (const key of keys) {
    const val = raw[key];
    if (typeof val === "string" && /^https?:\/\//i.test(val.trim())) {
      out[key] = val.trim();
    }
  }
  return out;
}

function makeBusinessId(name: string, index: number): string {
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 32);
  return `${slug || "biz"}-${index}-${Date.now().toString(36).slice(-4)}`;
}

async function runMapsGrounding(
  ai: GoogleGenAI,
  query: SearchQuery
): Promise<{
  places: MapsPlaceEntry[];
  warning?: string;
}> {
  try {
    const interaction = await ai.interactions.create({
      model: "gemini-helium",
      input: `List up to ${query.limit} real, currently operating "${query.category}" businesses in ${query.city}, ${query.country} from Google Maps. Include exact business names, addresses, and ratings where available.`,
      tools: [{ type: "google_maps" }],
      store: false,
    });

    const placesByUrl = new Map<string, MapsPlaceEntry>();

    for (const step of interaction.steps ?? []) {
      const s = step as Record<string, unknown>;
      if (s.type === "google_maps_result" && Array.isArray(s.result)) {
        for (const res of s.result as Array<Record<string, unknown>>) {
          const placeList = Array.isArray(res.places)
            ? (res.places as Array<Record<string, unknown>>)
            : [];
          for (const place of placeList) {
            const url = typeof place.url === "string" ? place.url : "";
            if (!url) continue;
            const snippets: string[] = [];
            if (Array.isArray(place.review_snippets)) {
              for (const snip of place.review_snippets) {
                if (typeof snip === "string") snippets.push(snip);
                else if (snip && typeof snip === "object" && "text" in snip) {
                  const t = (snip as Record<string, unknown>).text;
                  if (typeof t === "string") snippets.push(t);
                }
              }
            }
            placesByUrl.set(url, {
              name: typeof place.name === "string" ? place.name : "",
              url,
              reviewSnippets: snippets.slice(0, 3),
            });
          }
        }
      } else if (s.type === "model_output" && Array.isArray(s.content)) {
        for (const block of s.content as Array<Record<string, unknown>>) {
          if (block.type === "text" && Array.isArray(block.annotations)) {
            for (const ann of block.annotations as Array<Record<string, unknown>>) {
              if (
                ann.type === "place_citation" &&
                typeof ann.url === "string" &&
                !placesByUrl.has(ann.url)
              ) {
                const snippets: string[] = [];
                if (Array.isArray(ann.review_snippets)) {
                  for (const snip of ann.review_snippets) {
                    if (typeof snip === "string") snippets.push(snip);
                    else if (snip && typeof snip === "object" && "text" in snip) {
                      const t = (snip as Record<string, unknown>).text;
                      if (typeof t === "string") snippets.push(t);
                    }
                  }
                }
                placesByUrl.set(ann.url, {
                  name: typeof ann.name === "string" ? ann.name : "",
                  url: ann.url,
                  reviewSnippets: snippets.slice(0, 3),
                });
              } else if (
                ann.type === "url_citation" &&
                typeof ann.url === "string" &&
                !placesByUrl.has(ann.url)
              ) {
                placesByUrl.set(ann.url, {
                  name: typeof ann.title === "string" ? ann.title : "",
                  url: ann.url,
                  reviewSnippets: [],
                });
              }
            }
          }
        }
      }
    }

    return { places: Array.from(placesByUrl.values()) };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Google Maps lookup failed";
    return { places: [], warning: `Google Maps grounding unavailable: ${message}` };
  }
}

const SEARCH_SYSTEM_INSTRUCTION =
  "You are a precise B2B local business researcher. Return strictly verified real businesses grounded in live search results. Never fabricate emails, phone numbers, URLs, or ratings. Output only the JSON array inside a single ```json code block.";

function buildSearchPrompt(query: SearchQuery): string {
  const sourceInstruction =
    query.source === "tripadvisor"
      ? `Focus specifically on real businesses listed on Tripadvisor for "${query.category}" in ${query.city}, ${query.country}. Include each business's Tripadvisor URL.`
      : query.source === "google_maps"
        ? `Focus specifically on real businesses listed on Google Maps for "${query.category}" in ${query.city}, ${query.country}.`
        : `Find real businesses listed on Google Maps and/or Tripadvisor for "${query.category}" in ${query.city}, ${query.country}. Merge duplicates across both platforms and include both URLs when found.`;

  return [
    sourceInstruction,
    `Return ONLY a valid JSON array of up to ${query.limit} real businesses. Do not invent or guess any phone numbers, emails, websites, ratings, or URLs — use "" or null when not publicly verified in search results.`,
    `Each object must follow this exact shape:`,
    `{`,
    `  "name": "Exact business name",`,
    `  "address": "Street address or area",`,
    `  "phone": "Public phone number with country code or empty string",`,
    `  "email": "Public business email found in search results or empty string",`,
    `  "website": "Official website URL (not Tripadvisor/Google Maps) or empty string",`,
    `  "rating": 4.8,`,
    `  "reviewCount": 120,`,
    `  "googleMapsUrl": "Google Maps URL if found or empty string",`,
    `  "tripadvisorUrl": "Tripadvisor listing URL if found or empty string",`,
    `  "sources": ["google_maps", "tripadvisor"],`,
    `  "socials": { "facebook": "", "instagram": "", "youtube": "", "twitter": "", "tiktok": "", "linkedin": "", "whatsapp": "" },`,
    `  "notes": "Short 1-sentence description of what they offer"`,
    `}`,
  ].join("\n");
}

async function runSearchGrounding(
  ai: GoogleGenAI,
  query: SearchQuery
): Promise<{
  candidates: RawBusinessCandidate[];
  citations: Array<{ title: string; url: string }>;
}> {
  const interaction = await ai.interactions.create({
    model: "gemini-helium",
    system_instruction: SEARCH_SYSTEM_INSTRUCTION,
    input: buildSearchPrompt(query),
    tools: [{ type: "google_search" }],
    generation_config: { thinking_level: "low" },
    store: false,
  });

  const rawText = interaction.output_text ?? "";
  const parsed = extractJsonArray(rawText) as RawBusinessCandidate[];

  const citations: Array<{ title: string; url: string }> = [];
  const seenUrls = new Set<string>();
  for (const step of interaction.steps ?? []) {
    const s = step as Record<string, unknown>;
    if (s.type === "model_output" && Array.isArray(s.content)) {
      for (const block of s.content as Array<Record<string, unknown>>) {
        if (block.type === "text" && Array.isArray(block.annotations)) {
          for (const ann of block.annotations as Array<Record<string, unknown>>) {
            if (
              ann.type === "url_citation" &&
              typeof ann.url === "string" &&
              !seenUrls.has(ann.url)
            ) {
              seenUrls.add(ann.url);
              citations.push({
                title: typeof ann.title === "string" ? ann.title : ann.url,
                url: ann.url,
              });
            }
          }
        }
      }
    }
  }

  return { candidates: parsed, citations };
}

async function runOpenRouterSearch(
  query: SearchQuery,
  apiKey: string | undefined,
  modelName: string | undefined,
  appUrl: string | undefined
): Promise<{
  candidates: RawBusinessCandidate[];
  citations: Array<{ title: string; url: string }>;
}> {
  if (!apiKey || !apiKey.trim()) {
    throw new Error(
      "OPENROUTER_API_KEY is not configured. Set it as a Cloudflare secret or in .dev.vars / Settings > Secrets."
    );
  }

  const model = (modelName ?? "").trim() || DEFAULT_OPENROUTER_MODEL;
  const headers: Record<string, string> = {
    Authorization: `Bearer ${apiKey.trim()}`,
    "Content-Type": "application/json",
    "X-Title": "MapLead",
  };
  if (appUrl && /^https?:\/\//i.test(appUrl.trim())) {
    headers["HTTP-Referer"] = appUrl.trim();
  }

  const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers,
    body: JSON.stringify({
      model,
      messages: [
        { role: "system", content: SEARCH_SYSTEM_INSTRUCTION },
        { role: "user", content: buildSearchPrompt(query) },
      ],
      plugins: [{ id: "web", max_results: 15 }],
      temperature: 0.1,
    }),
  });

  if (!response.ok) {
    let errText = `OpenRouter request failed (${response.status}).`;
    try {
      const errBody = (await response.json()) as {
        error?: { message?: string };
      };
      if (errBody?.error?.message) {
        errText = errBody.error.message;
      }
    } catch {
      // keep status message
    }
    if (response.status === 401 || response.status === 403) {
      throw new Error(`API_KEY_INVALID: ${errText}`);
    }
    if (response.status === 429) {
      throw new Error(`RESOURCE_EXHAUSTED: ${errText}`);
    }
    throw new Error(errText);
  }

  const payload = (await response.json()) as {
    choices?: Array<{
      message?: {
        content?: string | Array<{ type?: string; text?: string }>;
        annotations?: Array<{
          type?: string;
          url_citation?: { url?: string; title?: string };
          url?: string;
          title?: string;
        }>;
      };
    }>;
  };

  const message = payload.choices?.[0]?.message;
  const rawText =
    typeof message?.content === "string"
      ? message.content
      : Array.isArray(message?.content)
        ? message.content
            .filter((part) => part?.type === "text" && typeof part.text === "string")
            .map((part) => part.text)
            .join("\n")
        : "";

  const parsed = extractJsonArray(rawText) as RawBusinessCandidate[];

  const citations: Array<{ title: string; url: string }> = [];
  const seenUrls = new Set<string>();
  for (const ann of message?.annotations ?? []) {
    if (ann?.type !== "url_citation") continue;
    const url = ann.url_citation?.url ?? ann.url ?? "";
    const title = ann.url_citation?.title ?? ann.title ?? url;
    if (url && !seenUrls.has(url)) {
      seenUrls.add(url);
      citations.push({ title, url });
    }
  }

  return { candidates: parsed, citations };
}

function normalizeSourceList(
  rawSources: unknown,
  hasMaps: boolean,
  hasTripadvisor: boolean,
  requested: DataSource
): Array<"google_maps" | "tripadvisor"> {
  const set = new Set<"google_maps" | "tripadvisor">();
  if (Array.isArray(rawSources)) {
    for (const s of rawSources) {
      if (s === "google_maps" || s === "tripadvisor") set.add(s);
    }
  }
  if (hasMaps) set.add("google_maps");
  if (hasTripadvisor) set.add("tripadvisor");
  if (set.size === 0) {
    if (requested === "tripadvisor") set.add("tripadvisor");
    else set.add("google_maps");
  }
  return Array.from(set);
}

async function runWithConcurrency<T>(
  items: T[],
  concurrency: number,
  fn: (item: T) => Promise<void>
): Promise<void> {
  let cursor = 0;
  const workers = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    while (cursor < items.length) {
      const idx = cursor++;
      await fn(items[idx]);
    }
  });
  await Promise.all(workers);
}

export async function searchBusinesses(
  query: SearchQuery,
  config: SearchProviderConfig
): Promise<SearchResponse> {
  const provider = resolveAiProvider(config.provider);
  const warnings: string[] = [];
  const shouldUseMaps = query.source === "both" || query.source === "google_maps";

  let searchResult: {
    candidates: RawBusinessCandidate[];
    citations: Array<{ title: string; url: string }>;
  };
  let mapsResult: { places: MapsPlaceEntry[]; warning?: string } = { places: [] };

  if (provider === "openrouter") {
    searchResult = await runOpenRouterSearch(
      query,
      config.openrouterApiKey,
      config.openrouterModel,
      config.appUrl
    );
  } else {
    const ai = createAiClient(config.geminiApiKey);
    const [sRes, mRes] = await Promise.all([
      runSearchGrounding(ai, query),
      shouldUseMaps ? runMapsGrounding(ai, query) : Promise.resolve({ places: [] }),
    ]);
    searchResult = sRes;
    mapsResult = mRes;
  }

  if (mapsResult.warning) {
    warnings.push(mapsResult.warning);
  }

  const mapsPlaces = mapsResult.places;
  const tripadvisorCitations = searchResult.citations.filter((c) =>
    /tripadvisor\./i.test(c.url)
  );

  const records: BusinessRecord[] = [];
  const byNormName = new Map<string, BusinessRecord>();
  const byDomain = new Map<string, BusinessRecord>();

  searchResult.candidates.forEach((cand, idx) => {
    const name = sanitizeString(cand?.name);
    if (!name) return;

    const norm = normalizeName(name);
    const website = normalizeUrl(sanitizeString(cand?.website)) ?? "";
    const domain = website ? extractDomain(website) : "";

    let googleMapsUrl = normalizeUrl(sanitizeString(cand?.googleMapsUrl)) ?? "";
    let tripadvisorUrl = normalizeUrl(sanitizeString(cand?.tripadvisorUrl)) ?? "";
    let reviewSnippets: string[] = [];

    const matchedMap = mapsPlaces.find((p) => {
      const pNorm = normalizeName(p.name);
      return pNorm && norm && (pNorm === norm || pNorm.includes(norm) || norm.includes(pNorm));
    });
    if (matchedMap) {
      if (!googleMapsUrl) googleMapsUrl = matchedMap.url;
      reviewSnippets = matchedMap.reviewSnippets;
    }

    if (!tripadvisorUrl) {
      const matchedTa = tripadvisorCitations.find((c) => {
        const lowerTitle = c.title.toLowerCase();
        return (
          lowerTitle.includes(name.toLowerCase()) ||
          (norm.length > 4 && normalizeName(c.title).includes(norm))
        );
      });
      if (matchedTa) tripadvisorUrl = matchedTa.url;
    }

    const existing =
      (norm && byNormName.get(norm)) || (domain && byDomain.get(domain)) || undefined;

    if (existing) {
      if (!existing.phone && cand.phone) existing.phone = sanitizeString(cand.phone);
      if (!existing.email && cand.email) existing.email = sanitizeString(cand.email);
      if (!existing.website && website) existing.website = website;
      if (!existing.googleMapsUrl && googleMapsUrl) existing.googleMapsUrl = googleMapsUrl;
      if (!existing.tripadvisorUrl && tripadvisorUrl) existing.tripadvisorUrl = tripadvisorUrl;
      if (existing.rating === null && cand.rating != null) {
        existing.rating = sanitizeNumber(cand.rating);
      }
      if (existing.reviewCount === null && cand.reviewCount != null) {
        existing.reviewCount = sanitizeNumber(cand.reviewCount);
      }
      const nextSocials = sanitizeSocials(cand.socials);
      for (const [k, v] of Object.entries(nextSocials)) {
        const key = k as keyof SocialLinks;
        if (!existing.socials[key] && v) existing.socials[key] = v;
      }
      for (const s of normalizeSourceList(
        cand.sources,
        Boolean(googleMapsUrl),
        Boolean(tripadvisorUrl),
        query.source
      )) {
        if (!existing.sources.includes(s)) existing.sources.push(s);
      }
      return;
    }

    const email = sanitizeString(cand.email).toLowerCase();
    const validEmail = /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(email) ? email : "";

    const rec: BusinessRecord = {
      id: makeBusinessId(name, idx),
      name,
      category: query.category,
      address: sanitizeString(cand.address),
      city: query.city,
      country: query.country,
      phone: sanitizeString(cand.phone),
      email: validEmail,
      extraEmails: [],
      website,
      rating: sanitizeNumber(cand.rating),
      reviewCount: sanitizeNumber(cand.reviewCount),
      googleMapsUrl,
      tripadvisorUrl,
      sources: normalizeSourceList(
        cand.sources,
        Boolean(googleMapsUrl),
        Boolean(tripadvisorUrl),
        query.source
      ),
      socials: sanitizeSocials(cand.socials),
      reviewSnippets,
      enriched: false,
      notes: sanitizeString(cand.notes),
    };

    records.push(rec);
    if (norm) byNormName.set(norm, rec);
    if (domain) byDomain.set(domain, rec);
  });

  if (shouldUseMaps && records.length < query.limit) {
    mapsPlaces.forEach((place, idx) => {
      if (!place.name || records.length >= query.limit) return;
      const norm = normalizeName(place.name);
      if (!norm || byNormName.has(norm)) return;
      for (const existingNorm of byNormName.keys()) {
        if (existingNorm.includes(norm) || norm.includes(existingNorm)) return;
      }

      const rec: BusinessRecord = {
        id: makeBusinessId(place.name, records.length + idx),
        name: place.name,
        category: query.category,
        address: `${query.city}, ${query.country}`,
        city: query.city,
        country: query.country,
        phone: "",
        email: "",
        extraEmails: [],
        website: "",
        rating: null,
        reviewCount: null,
        googleMapsUrl: place.url,
        tripadvisorUrl: "",
        sources: ["google_maps"],
        socials: {},
        reviewSnippets: place.reviewSnippets,
        enriched: false,
      };
      records.push(rec);
      byNormName.set(norm, rec);
    });
  }

  const filteredRecords =
    query.source === "tripadvisor"
      ? records.filter((r) => r.sources.includes("tripadvisor") || Boolean(r.tripadvisorUrl))
      : records;

  const finalRecords = filteredRecords.slice(0, query.limit);

  let enrichedCount = 0;
  const toEnrich = finalRecords.filter((r) => Boolean(r.website));
  await runWithConcurrency(toEnrich, 4, async (biz) => {
    const res = await enrichWebsite(biz.website);
    if (res.reached) {
      biz.enriched = true;
      biz.enrichedAt = new Date().toISOString();
      enrichedCount += 1;
    }
    if (res.emails.length > 0) {
      const merged = new Set<string>();
      if (biz.email) merged.add(biz.email.toLowerCase());
      for (const e of res.emails) merged.add(e.toLowerCase());
      const list = Array.from(merged);
      biz.email = list[0];
      biz.extraEmails = list.slice(1);
    }
    if (!biz.phone && res.phones.length > 0) {
      biz.phone = res.phones[0];
    }
    for (const [k, v] of Object.entries(res.socials)) {
      const key = k as keyof SocialLinks;
      if (!biz.socials[key] && v) {
        biz.socials[key] = v;
      }
    }
  });

  const groundingSources: SearchResponse["groundingSources"] = [];
  const seenGrounding = new Set<string>();
  for (const p of mapsPlaces) {
    if (p.url && !seenGrounding.has(p.url)) {
      seenGrounding.add(p.url);
      groundingSources.push({
        title: p.name || "Google Maps place",
        url: p.url,
        origin: "google_maps",
      });
    }
  }
  for (const c of searchResult.citations) {
    if (c.url && !seenGrounding.has(c.url)) {
      seenGrounding.add(c.url);
      groundingSources.push({ title: c.title || c.url, url: c.url, origin: "web" });
    }
  }

  return {
    query,
    businesses: finalRecords,
    groundingSources: groundingSources.slice(0, 24),
    searchedAt: new Date().toISOString(),
    enrichedCount,
    warnings: warnings.length > 0 ? warnings : undefined,
  };
}
