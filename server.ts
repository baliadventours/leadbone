import "dotenv/config";
import crypto from "node:crypto";
import express from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createServer as createViteServer } from "vite";
import { localStore } from "./server/localStore.ts";
import {
  serializeBusinessesToCsv,
  serializeBusinessesToJson,
  slugifyExportLabel,
} from "./shared/csv.ts";
import { enrichWebsite, normalizeUrl } from "./shared/enrich.ts";
import { resolveAiProvider, searchBusinesses } from "./shared/search.ts";
import type {
  BusinessRecord,
  DataSource,
  ExportRecord,
  SavedList,
  SearchQuery,
} from "./src/types.ts";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: "2mb" }));

app.get("/api/health", (_req, res) => {
  res.json({
    ok: true,
    runtime: "node-preview",
    d1: true,
    r2: true,
    aiProvider: resolveAiProvider(process.env.AI_PROVIDER),
  });
});

app.post("/api/search", async (req, res) => {
  try {
    const body = req.body ?? {};
    const category = typeof body.category === "string" ? body.category.trim().slice(0, 80) : "";
    const city = typeof body.city === "string" ? body.city.trim().slice(0, 80) : "";
    const country = typeof body.country === "string" ? body.country.trim().slice(0, 80) : "";
    const rawSource = body.source;
    const source: DataSource =
      rawSource === "google_maps" || rawSource === "tripadvisor" || rawSource === "both"
        ? rawSource
        : "both";
    const rawLimit = Number(body.limit);
    const limit = Number.isFinite(rawLimit)
      ? Math.min(25, Math.max(5, Math.round(rawLimit)))
      : 15;

    if (!category || !city || !country) {
      res.status(400).json({
        error: "Please provide a category, city or region, and country.",
      });
      return;
    }

    const query: SearchQuery = { category, city, country, source, limit };
    const result = await searchBusinesses(query, {
      provider: process.env.AI_PROVIDER,
      geminiApiKey: process.env.GEMINI_API_KEY,
      openrouterApiKey: process.env.OPENROUTER_API_KEY,
      openrouterModel: process.env.OPENROUTER_MODEL,
      appUrl: process.env.APP_URL,
    });

    localStore.addHistory({
      id: `hist_${crypto.randomUUID().replace(/-/g, "").slice(0, 16)}`,
      query: result.query,
      resultCount: result.businesses.length,
      emailCount: result.businesses.filter((b) => Boolean(b.email)).length,
      phoneCount: result.businesses.filter((b) => Boolean(b.phone)).length,
      searchedAt: result.searchedAt,
    });

    res.json(result);
  } catch (err) {
    console.error("Search error:", err);
    const rawMessage = err instanceof Error ? err.message : "Failed to search businesses.";
    if (/API_KEY_INVALID|PERMISSION_DENIED|403/i.test(rawMessage)) {
      const activeProvider = resolveAiProvider(process.env.AI_PROVIDER);
      res.status(403).json({
        error:
          activeProvider === "openrouter"
            ? "The OpenRouter API key could not be verified. Please check OPENROUTER_API_KEY in Settings > Secrets."
            : "The API key could not be verified. Please check your key in Settings > Secrets.",
      });
      return;
    }
    if (/RESOURCE_EXHAUSTED|429/i.test(rawMessage)) {
      res.status(429).json({
        error: "Rate limit reached. Please wait a moment and try again.",
      });
      return;
    }
    res.status(500).json({ error: rawMessage });
  }
});

app.post("/api/enrich", async (req, res) => {
  try {
    const rawUrl = typeof req.body?.website === "string" ? req.body.website.trim() : "";
    const normalized = normalizeUrl(rawUrl);
    if (!normalized) {
      res.status(400).json({ error: "Please provide a valid public website URL." });
      return;
    }
    const result = await enrichWebsite(normalized);
    res.json({
      ...result,
      enrichedAt: new Date().toISOString(),
    });
  } catch (err) {
    console.error("Enrich error:", err);
    res.status(500).json({ error: "Unable to reach the business website right now." });
  }
});

app.get("/api/lists", (_req, res) => {
  res.json({ lists: localStore.getLists() });
});

app.post("/api/lists", (req, res) => {
  const body = req.body ?? {};
  const name = typeof body.name === "string" ? body.name.trim().slice(0, 120) : "";
  const rawQuery = (body.query ?? {}) as Record<string, unknown>;
  const category = typeof rawQuery.category === "string" ? rawQuery.category.trim().slice(0, 80) : "";
  const city = typeof rawQuery.city === "string" ? rawQuery.city.trim().slice(0, 80) : "";
  const country = typeof rawQuery.country === "string" ? rawQuery.country.trim().slice(0, 80) : "";
  const source: DataSource =
    rawQuery.source === "google_maps" ||
    rawQuery.source === "tripadvisor" ||
    rawQuery.source === "both"
      ? rawQuery.source
      : "both";
  const limit = Math.min(25, Math.max(5, Math.round(Number(rawQuery.limit) || 15)));
  const businesses = Array.isArray(body.businesses)
    ? (body.businesses as BusinessRecord[]).slice(0, 100)
    : [];

  if (!name || !category || !city || !country || businesses.length === 0) {
    res.status(400).json({ error: "List name, query, and at least one business are required." });
    return;
  }

  const listId = `list_${crypto.randomUUID().replace(/-/g, "").slice(0, 16)}`;
  const saved: SavedList = {
    id: listId,
    name,
    query: { category, city, country, source, limit },
    createdAt: new Date().toISOString(),
    businesses: businesses.map((biz, idx) => ({ ...biz, id: `biz_${listId}_${idx}` })),
  };
  localStore.addList(saved);
  res.status(201).json({ list: saved });
});

app.delete("/api/lists/:id", (req, res) => {
  const id = req.params.id;
  if (!/^[a-zA-Z0-9_-]{3,80}$/.test(id)) {
    res.status(400).json({ error: "Invalid list ID." });
    return;
  }
  localStore.deleteList(id);
  res.json({ ok: true });
});

app.get("/api/history", (_req, res) => {
  res.json({ items: localStore.getHistory() });
});

app.delete("/api/history", (_req, res) => {
  localStore.clearHistory();
  res.json({ ok: true });
});

app.get("/api/exports", (_req, res) => {
  res.json({ exports: localStore.getExports() });
});

app.post("/api/exports", (req, res) => {
  try {
    const body = req.body ?? {};
    const label = typeof body.label === "string" ? body.label.trim().slice(0, 120) : "MapLead export";
    const format: "csv" | "json" = body.format === "json" ? "json" : "csv";
    const businesses = Array.isArray(body.businesses)
      ? (body.businesses as BusinessRecord[]).slice(0, 200)
      : [];

    if (businesses.length === 0) {
      res.status(400).json({ error: "Cannot archive an empty export." });
      return;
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

    const record: ExportRecord = {
      key,
      filename,
      format,
      label,
      rowCount: businesses.length,
      sizeBytes: bytes.byteLength,
      contentType,
      createdAt: new Date().toISOString(),
    };

    localStore.saveExport(record, bytes);
    res.status(201).json({ export: record });
  } catch (err) {
    console.error("Export archive error:", err);
    res.status(500).json({ error: "Failed to archive export." });
  }
});

app.get("/api/exports/*", (req, res) => {
  const key = decodeURIComponent(req.path.slice("/api/exports/".length));
  const bytes = localStore.readExport(key);
  if (!bytes) {
    res.status(404).json({ error: "Export file not found." });
    return;
  }
  const filename = key.split("/").pop() ?? "export.csv";
  const contentType = filename.endsWith(".json")
    ? "application/json; charset=utf-8"
    : "text/csv; charset=utf-8";
  res.setHeader("Content-Type", contentType);
  res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
  res.send(Buffer.from(bytes));
});

app.delete("/api/exports/*", (req, res) => {
  const key = decodeURIComponent(req.path.slice("/api/exports/".length));
  if (!/^exports\/[a-z0-9][a-z0-9_-]{1,100}\.(csv|json)$/.test(key)) {
    res.status(400).json({ error: "Invalid export key." });
    return;
  }
  localStore.deleteExport(key);
  res.json({ ok: true });
});

async function start() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, "dist");
    app.use(express.static(distPath));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`MapLead server listening on http://localhost:${PORT}`);
  });
}

start().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
