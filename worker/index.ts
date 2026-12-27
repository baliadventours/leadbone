import type {
  D1Database,
  ExecutionContext,
  Fetcher,
  R2Bucket,
} from "@cloudflare/workers-types";
import {
  serializeBusinessesToCsv,
  serializeBusinessesToJson,
  slugifyExportLabel,
} from "../shared/csv.ts";
import { enrichWebsite, normalizeUrl } from "../shared/enrich.ts";
import { resolveAiProvider, searchBusinesses } from "../shared/search.ts";
import type {
  BusinessRecord,
  DataSource,
  ExportRecord,
  SavedList,
  SearchHistoryItem,
  SearchQuery,
  SocialLinks,
} from "../src/types.ts";

export interface Env {
  DB: D1Database;
  EXPORTS_BUCKET: R2Bucket;
  ASSETS: Fetcher;
  AI_PROVIDER?: string;
  GEMINI_API_KEY?: string;
  OPENROUTER_API_KEY?: string;
  OPENROUTER_MODEL?: string;
  APP_URL?: string;
}

const SAFE_ID_RE = /^[a-zA-Z0-9_-]{3,80}$/;
const SAFE_EXPORT_KEY_RE = /^exports\/[a-z0-9][a-z0-9_-]{1,100}\.(csv|json)$/;

let schemaReady = false;

async function ensureSchema(db: D1Database | undefined): Promise<void> {
  if (!db || schemaReady) return;
  await db.batch([
    db.prepare(
      `CREATE TABLE IF NOT EXISTS saved_lists (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        category TEXT NOT NULL,
        city TEXT NOT NULL,
        country TEXT NOT NULL,
        source TEXT NOT NULL DEFAULT 'both',
        result_limit INTEGER NOT NULL DEFAULT 15,
        business_count INTEGER NOT NULL DEFAULT 0,
        email_count INTEGER NOT NULL DEFAULT 0,
        phone_count INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL
      )`
    ),
    db.prepare(
      `CREATE TABLE IF NOT EXISTS list_businesses (
        id TEXT PRIMARY KEY,
        list_id TEXT NOT NULL,
        name TEXT NOT NULL,
        category TEXT NOT NULL,
        address TEXT NOT NULL DEFAULT '',
        city TEXT NOT NULL,
        country TEXT NOT NULL,
        phone TEXT NOT NULL DEFAULT '',
        email TEXT NOT NULL DEFAULT '',
        extra_emails_json TEXT NOT NULL DEFAULT '[]',
        website TEXT NOT NULL DEFAULT '',
        rating REAL,
        review_count INTEGER,
        google_maps_url TEXT NOT NULL DEFAULT '',
        tripadvisor_url TEXT NOT NULL DEFAULT '',
        sources_json TEXT NOT NULL DEFAULT '[]',
        socials_json TEXT NOT NULL DEFAULT '{}',
        review_snippets_json TEXT NOT NULL DEFAULT '[]',
        enriched INTEGER NOT NULL DEFAULT 0,
        enriched_at TEXT,
        notes TEXT NOT NULL DEFAULT '',
        sort_order INTEGER NOT NULL DEFAULT 0,
        FOREIGN KEY (list_id) REFERENCES saved_lists(id) ON DELETE CASCADE
      )`
    ),
    db.prepare(
      `CREATE INDEX IF NOT EXISTS idx_list_businesses_list_id
       ON list_businesses(list_id, sort_order)`
    ),
    db.prepare(
      `CREATE TABLE IF NOT EXISTS search_history (
        id TEXT PRIMARY KEY,
        category TEXT NOT NULL,
        city TEXT NOT NULL,
        country TEXT NOT NULL,
        source TEXT NOT NULL,
        result_limit INTEGER NOT NULL DEFAULT 15,
        result_count INTEGER NOT NULL DEFAULT 0,
        email_count INTEGER NOT NULL DEFAULT 0,
        phone_count INTEGER NOT NULL DEFAULT 0,
        searched_at TEXT NOT NULL
      )`
    ),
    db.prepare(
      `CREATE INDEX IF NOT EXISTS idx_search_history_searched_at
       ON search_history(searched_at DESC)`
    ),
    db.prepare(
      `CREATE TABLE IF NOT EXISTS exports (
        key TEXT PRIMARY KEY,
        filename TEXT NOT NULL,
        format TEXT NOT NULL CHECK (format IN ('csv', 'json')),
        label TEXT NOT NULL,
        row_count INTEGER NOT NULL DEFAULT 0,
        size_bytes INTEGER NOT NULL DEFAULT 0,
        content_type TEXT NOT NULL,
        created_at TEXT NOT NULL
      )`
    ),
    db.prepare(
      `CREATE INDEX IF NOT EXISTS idx_exports_created_at
       ON exports(created_at DESC)`
    ),
  ]);
  schemaReady = true;
}

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8" },
  });
}

function safeParseJson<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function sanitizeSource(raw: unknown): DataSource {
  return raw === "google_maps" || raw === "tripadvisor" || raw === "both"
    ? raw
    : "both";
}

function mapBusinessRow(row: Record<string, unknown>): BusinessRecord {
  return {
    id: String(row.id ?? ""),
    name: String(row.name ?? ""),
    category: String(row.category ?? ""),
    address: String(row.address ?? ""),
    city: String(row.city ?? ""),
    country: String(row.country ?? ""),
    phone: String(row.phone ?? ""),
    email: String(row.email ?? ""),
    extraEmails: safeParseJson<string[]>(row.extra_emails_json as string, []),
    website: String(row.website ?? ""),
    rating: typeof row.rating === "number" ? row.rating : null,
    reviewCount: typeof row.review_count === "number" ? row.review_count : null,
    googleMapsUrl: String(row.google_maps_url ?? ""),
    tripadvisorUrl: String(row.tripadvisor_url ?? ""),
    sources: safeParseJson<Array<"google_maps" | "tripadvisor">>(
      row.sources_json as string,
      []
    ),
    socials: safeParseJson<SocialLinks>(row.socials_json as string, {}),
    reviewSnippets: safeParseJson<string[]>(row.review_snippets_json as string, []),
    enriched: Number(row.enriched) === 1,
    enrichedAt: typeof row.enriched_at === "string" ? row.enriched_at : undefined,
    notes: typeof row.notes === "string" ? row.notes : "",
  };
}

async function readJsonBody(request: Request): Promise<Record<string, unknown> | null> {
  const lenHeader = request.headers.get("content-length");
  if (lenHeader && Number(lenHeader) > 2 * 1024 * 1024) return null;
  try {
    const parsed = await request.json();
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
    return parsed as Record<string, unknown>;
  } catch {
    return null;
  }
}

async function handleSearch(request: Request, env: Env): Promise<Response> {
  const body = await readJsonBody(request);
  if (!body) return json({ error: "Invalid request body." }, 400);

  const category = typeof body.category === "string" ? body.category.trim().slice(0, 80) : "";
  const city = typeof body.city === "string" ? body.city.trim().slice(0, 80) : "";
  const country = typeof body.country === "string" ? body.country.trim().slice(0, 80) : "";
  const source = sanitizeSource(body.source);
  const rawLimit = Number(body.limit);
  const limit = Number.isFinite(rawLimit)
    ? Math.min(25, Math.max(5, Math.round(rawLimit)))
    : 15;

  if (!category || !city || !country) {
    return json({ error: "Please provide a category, city or region, and country." }, 400);
  }

  try {
    const query: SearchQuery = { category, city, country, source, limit };
    const result = await searchBusinesses(query, {
      provider: env.AI_PROVIDER,
      geminiApiKey: env.GEMINI_API_KEY,
      openrouterApiKey: env.OPENROUTER_API_KEY,
      openrouterModel: env.OPENROUTER_MODEL,
      appUrl: env.APP_URL,
    });

    // Record history entry in Cloudflare D1 SQLite
    if (env.DB) {
      const emailCount = result.businesses.filter((b) => Boolean(b.email)).length;
      const phoneCount = result.businesses.filter((b) => Boolean(b.phone)).length;
      const histId = `hist_${crypto.randomUUID().replace(/-/g, "").slice(0, 16)}`;
      await env.DB.prepare(
        `INSERT INTO search_history
          (id, category, city, country, source, result_limit, result_count, email_count, phone_count, searched_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
        .bind(
          histId,
          query.category,
          query.city,
          query.country,
          query.source,
          query.limit,
          result.businesses.length,
          emailCount,
          phoneCount,
          result.searchedAt
        )
        .run()
        .catch(() => {});
    }

    return json(result);
  } catch (err) {
    const rawMessage = err instanceof Error ? err.message : "Failed to search businesses.";
    if (/API_KEY_INVALID|PERMISSION_DENIED|403/i.test(rawMessage)) {
      const activeProvider = resolveAiProvider(env.AI_PROVIDER);
      return json(
        {
          error:
            activeProvider === "openrouter"
              ? "The OpenRouter API key could not be verified. Check your OPENROUTER_API_KEY secret in Cloudflare."
              : "The Gemini API key could not be verified. Check your GEMINI_API_KEY secret in Cloudflare.",
        },
        403
      );
    }
    if (/RESOURCE_EXHAUSTED|429/i.test(rawMessage)) {
      return json({ error: "Rate limit reached. Please wait a moment and try again." }, 429);
    }
    return json({ error: rawMessage }, 500);
  }
}

async function handleEnrich(request: Request): Promise<Response> {
  const body = await readJsonBody(request);
  const rawUrl = typeof body?.website === "string" ? body.website.trim() : "";
  const normalized = normalizeUrl(rawUrl);
  if (!normalized) {
    return json({ error: "Please provide a valid public website URL." }, 400);
  }

  try {
    const result = await enrichWebsite(normalized);
    return json({ ...result, enrichedAt: new Date().toISOString() });
  } catch {
    return json({ error: "Unable to reach the business website right now." }, 500);
  }
}

async function handleGetLists(env: Env): Promise<Response> {
  const listRows = await env.DB.prepare(
    `SELECT id, name, category, city, country, source, result_limit,
            business_count, email_count, phone_count, created_at
       FROM saved_lists
      ORDER BY created_at DESC
      LIMIT 100`
  ).all<Record<string, unknown>>();

  const lists: SavedList[] = [];
  for (const row of listRows.results ?? []) {
    const listId = String(row.id ?? "");
    const bizRows = await env.DB.prepare(
      `SELECT * FROM list_businesses WHERE list_id = ? ORDER BY sort_order ASC`
    )
      .bind(listId)
      .all<Record<string, unknown>>();

    lists.push({
      id: listId,
      name: String(row.name ?? ""),
      query: {
        category: String(row.category ?? ""),
        city: String(row.city ?? ""),
        country: String(row.country ?? ""),
        source: sanitizeSource(row.source),
        limit: Number(row.result_limit ?? 15),
      },
      createdAt: String(row.created_at ?? ""),
      businesses: (bizRows.results ?? []).map(mapBusinessRow),
    });
  }

  return json({ lists });
}

async function handleCreateList(request: Request, env: Env): Promise<Response> {
  const body = await readJsonBody(request);
  if (!body) return json({ error: "Invalid request body." }, 400);

  const name = typeof body.name === "string" ? body.name.trim().slice(0, 120) : "";
  const rawQuery = (body.query ?? {}) as Record<string, unknown>;
  const category = typeof rawQuery.category === "string" ? rawQuery.category.trim().slice(0, 80) : "";
  const city = typeof rawQuery.city === "string" ? rawQuery.city.trim().slice(0, 80) : "";
  const country = typeof rawQuery.country === "string" ? rawQuery.country.trim().slice(0, 80) : "";
  const source = sanitizeSource(rawQuery.source);
  const limit = Math.min(25, Math.max(5, Math.round(Number(rawQuery.limit) || 15)));
  const businesses = Array.isArray(body.businesses)
    ? (body.businesses as BusinessRecord[]).slice(0, 100)
    : [];

  if (!name || !category || !city || !country || businesses.length === 0) {
    return json({ error: "List name, query, and at least one business are required." }, 400);
  }

  const listId = `list_${crypto.randomUUID().replace(/-/g, "").slice(0, 16)}`;
  const createdAt = new Date().toISOString();
  const emailCount = businesses.filter((b) => Boolean(b.email)).length;
  const phoneCount = businesses.filter((b) => Boolean(b.phone)).length;

  const statements = [
    env.DB.prepare(
      `INSERT INTO saved_lists
        (id, name, category, city, country, source, result_limit, business_count, email_count, phone_count, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).bind(
      listId,
      name,
      category,
      city,
      country,
      source,
      limit,
      businesses.length,
      emailCount,
      phoneCount,
      createdAt
    ),
    ...businesses.map((biz, idx) =>
      env.DB.prepare(
        `INSERT INTO list_businesses
          (id, list_id, name, category, address, city, country, phone, email, extra_emails_json,
           website, rating, review_count, google_maps_url, tripadvisor_url, sources_json,
           socials_json, review_snippets_json, enriched, enriched_at, notes, sort_order)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).bind(
        `biz_${listId}_${idx}`,
        listId,
        String(biz.name ?? "").slice(0, 160),
        String(biz.category ?? category).slice(0, 80),
        String(biz.address ?? "").slice(0, 300),
        String(biz.city ?? city).slice(0, 80),
        String(biz.country ?? country).slice(0, 80),
        String(biz.phone ?? "").slice(0, 60),
        String(biz.email ?? "").slice(0, 120),
        JSON.stringify(Array.isArray(biz.extraEmails) ? biz.extraEmails.slice(0, 10) : []),
        normalizeUrl(String(biz.website ?? "")) ?? "",
        typeof biz.rating === "number" ? biz.rating : null,
        typeof biz.reviewCount === "number" ? biz.reviewCount : null,
        normalizeUrl(String(biz.googleMapsUrl ?? "")) ?? "",
        normalizeUrl(String(biz.tripadvisorUrl ?? "")) ?? "",
        JSON.stringify(Array.isArray(biz.sources) ? biz.sources : []),
        JSON.stringify(biz.socials && typeof biz.socials === "object" ? biz.socials : {}),
        JSON.stringify(Array.isArray(biz.reviewSnippets) ? biz.reviewSnippets.slice(0, 5) : []),
        biz.enriched ? 1 : 0,
        biz.enrichedAt ?? null,
        String(biz.notes ?? "").slice(0, 500),
        idx
      )
    ),
  ];

  await env.DB.batch(statements);

  const saved: SavedList = {
    id: listId,
    name,
    query: { category, city, country, source, limit },
    createdAt,
    businesses: businesses.map((biz, idx) => ({
      ...biz,
      id: `biz_${listId}_${idx}`,
    })),
  };

  return json({ list: saved }, 201);
}

async function handleDeleteList(listId: string, env: Env): Promise<Response> {
  if (!SAFE_ID_RE.test(listId)) {
    return json({ error: "Invalid list ID." }, 400);
  }
  await env.DB.batch([
    env.DB.prepare(`DELETE FROM list_businesses WHERE list_id = ?`).bind(listId),
    env.DB.prepare(`DELETE FROM saved_lists WHERE id = ?`).bind(listId),
  ]);
  return json({ ok: true });
}

async function handleGetHistory(env: Env): Promise<Response> {
  const rows = await env.DB.prepare(
    `SELECT id, category, city, country, source, result_limit,
            result_count, email_count, phone_count, searched_at
       FROM search_history
      ORDER BY searched_at DESC
      LIMIT 40`
  ).all<Record<string, unknown>>();

  const items: SearchHistoryItem[] = (rows.results ?? []).map((row) => ({
    id: String(row.id ?? ""),
    query: {
      category: String(row.category ?? ""),
      city: String(row.city ?? ""),
      country: String(row.country ?? ""),
      source: sanitizeSource(row.source),
      limit: Number(row.result_limit ?? 15),
    },
    resultCount: Number(row.result_count ?? 0),
    emailCount: Number(row.email_count ?? 0),
    phoneCount: Number(row.phone_count ?? 0),
    searchedAt: String(row.searched_at ?? ""),
  }));

  return json({ items });
}

async function handleClearHistory(env: Env): Promise<Response> {
  await env.DB.prepare(`DELETE FROM search_history`).run();
  return json({ ok: true });
}

async function handleGetExports(env: Env): Promise<Response> {
  const rows = await env.DB.prepare(
    `SELECT key, filename, format, label, row_count, size_bytes, content_type, created_at
       FROM exports
      ORDER BY created_at DESC
      LIMIT 100`
  ).all<Record<string, unknown>>();

  const exports: ExportRecord[] = (rows.results ?? []).map((row) => ({
    key: String(row.key ?? ""),
    filename: String(row.filename ?? ""),
    format: row.format === "json" ? "json" : "csv",
    label: String(row.label ?? ""),
    rowCount: Number(row.row_count ?? 0),
    sizeBytes: Number(row.size_bytes ?? 0),
    contentType: String(row.content_type ?? "text/csv; charset=utf-8"),
    createdAt: String(row.created_at ?? ""),
  }));

  return json({ exports });
}

async function handleCreateExport(request: Request, env: Env): Promise<Response> {
  const body = await readJsonBody(request);
  if (!body) return json({ error: "Invalid request body." }, 400);

  const label = typeof body.label === "string" ? body.label.trim().slice(0, 120) : "MapLead export";
  const format: "csv" | "json" = body.format === "json" ? "json" : "csv";
  const businesses = Array.isArray(body.businesses)
    ? (body.businesses as BusinessRecord[]).slice(0, 200)
    : [];

  if (businesses.length === 0) {
    return json({ error: "Cannot archive an empty export." }, 400);
  }

  const content =
    format === "json"
      ? serializeBusinessesToJson(businesses)
      : serializeBusinessesToCsv(businesses);
  const bytes = new TextEncoder().encode(content);
  const contentType =
    format === "json"
      ? "application/json; charset=utf-8"
      : "text/csv; charset=utf-8";

  const slug = slugifyExportLabel(label);
  const stamp = new Date().toISOString().slice(0, 10);
  const suffix = crypto.randomUUID().replace(/-/g, "").slice(0, 8);
  const filename = `${slug}-${stamp}-${suffix}.${format}`;
  const key = `exports/${filename}`;
  const createdAt = new Date().toISOString();

  await env.EXPORTS_BUCKET.put(key, bytes, {
    httpMetadata: {
      contentType,
      contentDisposition: `attachment; filename="${filename}"`,
    },
    customMetadata: {
      label,
      rowCount: String(businesses.length),
    },
  });

  await env.DB.prepare(
    `INSERT INTO exports
      (key, filename, format, label, row_count, size_bytes, content_type, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  )
    .bind(key, filename, format, label, businesses.length, bytes.byteLength, contentType, createdAt)
    .run();

  const record: ExportRecord = {
    key,
    filename,
    format,
    label,
    rowCount: businesses.length,
    sizeBytes: bytes.byteLength,
    contentType,
    createdAt,
  };

  return json({ export: record }, 201);
}

async function handleDownloadExport(key: string, env: Env): Promise<Response> {
  if (!SAFE_EXPORT_KEY_RE.test(key)) {
    return json({ error: "Invalid export key." }, 400);
  }
  const object = await env.EXPORTS_BUCKET.get(key);
  if (!object) {
    return json({ error: "Export file not found in R2 storage." }, 404);
  }
  const filename = key.split("/").pop() ?? "export.csv";
  const headers = new Headers();
  object.writeHttpMetadata(
    headers as unknown as Parameters<typeof object.writeHttpMetadata>[0]
  );
  headers.set("Content-Disposition", `attachment; filename="${filename}"`);
  headers.set("ETag", object.httpEtag);
  return new Response(object.body as unknown as BodyInit, { headers });
}

async function handleDeleteExport(key: string, env: Env): Promise<Response> {
  if (!SAFE_EXPORT_KEY_RE.test(key)) {
    return json({ error: "Invalid export key." }, 400);
  }
  await env.EXPORTS_BUCKET.delete(key);
  await env.DB.prepare(`DELETE FROM exports WHERE key = ?`).bind(key).run();
  return json({ ok: true });
}

export default {
  async fetch(request: Request, env: Env, _ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);
    const { pathname } = url;
    const method = request.method.toUpperCase();

    if (pathname.startsWith("/api/")) {
      try {
        if (pathname === "/api/health" && method === "GET") {
          return json({
            ok: true,
            runtime: "cloudflare-workers",
            d1: Boolean(env.DB),
            r2: Boolean(env.EXPORTS_BUCKET),
            aiProvider: resolveAiProvider(env.AI_PROVIDER),
          });
        }
        if (pathname === "/api/enrich" && method === "POST") {
          return await handleEnrich(request);
        }

        await ensureSchema(env.DB);

        if (pathname === "/api/search" && method === "POST") {
          return await handleSearch(request, env);
        }
        if (pathname === "/api/lists" && method === "GET") {
          return await handleGetLists(env);
        }
        if (pathname === "/api/lists" && method === "POST") {
          return await handleCreateList(request, env);
        }
        if (pathname.startsWith("/api/lists/") && method === "DELETE") {
          const listId = decodeURIComponent(pathname.slice("/api/lists/".length));
          return await handleDeleteList(listId, env);
        }
        if (pathname === "/api/history" && method === "GET") {
          return await handleGetHistory(env);
        }
        if (pathname === "/api/history" && method === "DELETE") {
          return await handleClearHistory(env);
        }
        if (pathname === "/api/exports" && method === "GET") {
          return await handleGetExports(env);
        }
        if (pathname === "/api/exports" && method === "POST") {
          return await handleCreateExport(request, env);
        }
        if (pathname.startsWith("/api/exports/") && method === "GET") {
          const key = decodeURIComponent(pathname.slice("/api/exports/".length));
          return await handleDownloadExport(key, env);
        }
        if (pathname.startsWith("/api/exports/") && method === "DELETE") {
          const key = decodeURIComponent(pathname.slice("/api/exports/".length));
          return await handleDeleteExport(key, env);
        }
        return json({ error: "API route not found." }, 404);
      } catch (err) {
        console.error("Worker API error:", err);
        return json({ error: "Internal server error." }, 500);
      }
    }

    // Serve Vite SPA static assets from Cloudflare Workers Assets binding
    return env.ASSETS.fetch(request as unknown as Parameters<Fetcher["fetch"]>[0]) as unknown as Promise<Response>;
  },
};
