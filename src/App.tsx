import { useCallback, useEffect, useState } from "react";
import { Download } from "lucide-react";
import { BusinessDrawer } from "./components/BusinessDrawer.tsx";
import { ResultsSheet } from "./components/ResultsSheet.tsx";
import {
  ExportsView,
  HistoryView,
  SavedListsView,
} from "./components/SavedAndHistoryViews.tsx";
import { SearchBar } from "./components/SearchBar.tsx";
import type {
  ActiveTab,
  BusinessRecord,
  ExportRecord,
  SavedList,
  SearchHistoryItem,
  SearchQuery,
  SearchResponse,
} from "./types.ts";
import { exportBusinessesToCsv } from "./utils/export.ts";
import { loadLatestSearch, saveLatestSearch } from "./utils/storage.ts";

const DEFAULT_QUERY: SearchQuery = {
  category: "Tour agency",
  city: "Denpasar",
  country: "Indonesia",
  source: "both",
  limit: 15,
};

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>("search");
  const [query, setQuery] = useState<SearchQuery>(() => {
    const latest = loadLatestSearch();
    return latest?.query ?? DEFAULT_QUERY;
  });
  const [results, setResults] = useState<SearchResponse | null>(() => loadLatestSearch());
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedBusiness, setSelectedBusiness] = useState<BusinessRecord | null>(null);
  const [savedLists, setSavedLists] = useState<SavedList[]>([]);
  const [exportsList, setExportsList] = useState<ExportRecord[]>([]);
  const [history, setHistory] = useState<SearchHistoryItem[]>([]);
  const [toast, setToast] = useState<string | null>(null);

  const notify = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((prev) => (prev === message ? null : prev));
    }, 2400);
  }, []);

  const refreshServerData = useCallback(async () => {
    try {
      const [listsRes, historyRes, exportsRes] = await Promise.all([
        fetch("/api/lists"),
        fetch("/api/history"),
        fetch("/api/exports"),
      ]);
      if (listsRes.ok) {
        const data = await listsRes.json();
        if (Array.isArray(data.lists)) setSavedLists(data.lists);
      }
      if (historyRes.ok) {
        const data = await historyRes.json();
        if (Array.isArray(data.items)) setHistory(data.items);
      }
      if (exportsRes.ok) {
        const data = await exportsRes.json();
        if (Array.isArray(data.exports)) setExportsList(data.exports);
      }
    } catch {
      // Keep UI responsive if backend is temporarily unreachable
    }
  }, []);

  useEffect(() => {
    void refreshServerData();
  }, [refreshServerData]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setSelectedBusiness(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const runSearch = useCallback(
    async (nextQuery: SearchQuery) => {
      const cleaned: SearchQuery = {
        ...nextQuery,
        category: nextQuery.category.trim(),
        city: nextQuery.city.trim(),
        country: nextQuery.country.trim(),
      };
      if (!cleaned.category || !cleaned.city || !cleaned.country) return;

      setQuery(cleaned);
      setActiveTab("search");
      setLoading(true);
      setError(null);
      setSelectedBusiness(null);

      try {
        const res = await fetch("/api/search", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(cleaned),
        });
        const payload = await res.json();
        if (!res.ok) {
          setError(payload?.error || "Unable to fetch businesses right now.");
          return;
        }

        const typed = payload as SearchResponse;
        setResults(typed);
        saveLatestSearch(typed);
        // Refresh history list recorded in D1
        const histRes = await fetch("/api/history");
        if (histRes.ok) {
          const histData = await histRes.json();
          if (Array.isArray(histData.items)) setHistory(histData.items);
        }
      } catch {
        setError("Network error while connecting to the server. Please try again.");
      } finally {
        setLoading(false);
      }
    },
    []
  );

  const handleQuickSearch = (preset: { category: string; city: string; country: string }) => {
    void runSearch({
      ...query,
      category: preset.category,
      city: preset.city,
      country: preset.country,
    });
  };

  const handleExportCsv = (rows: BusinessRecord[], label: string) => {
    if (rows.length === 0) return;
    exportBusinessesToCsv(rows, label);
    notify(`Downloaded ${rows.length} businesses as CSV`);
  };

  const handleArchiveExport = async (
    rows: BusinessRecord[],
    label: string,
    format: "csv" | "json" = "csv"
  ) => {
    if (rows.length === 0) return;
    try {
      const res = await fetch("/api/exports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ label, format, businesses: rows }),
      });
      const payload = await res.json();
      if (!res.ok) {
        notify(payload?.error || "Could not archive export.");
        return;
      }
      if (payload.export) {
        setExportsList((prev) => [payload.export as ExportRecord, ...prev]);
      }
      notify(`Archived ${format.toUpperCase()} export to storage`);
    } catch {
      notify("Network error while archiving export.");
    }
  };

  const handleSaveList = async () => {
    if (!results || results.businesses.length === 0) return;
    const listName = `${results.query.category} in ${results.query.city}`;
    try {
      const res = await fetch("/api/lists", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: listName,
          query: results.query,
          businesses: results.businesses,
        }),
      });
      const payload = await res.json();
      if (!res.ok) {
        notify(payload?.error || "Could not save list.");
        return;
      }
      if (payload.list) {
        setSavedLists((prev) => [payload.list as SavedList, ...prev]);
      }
      notify(`Saved "${listName}"`);
    } catch {
      notify("Network error while saving list.");
    }
  };

  const handleUpdateBusiness = (updated: BusinessRecord) => {
    setSelectedBusiness(updated);
    setResults((prev) => {
      if (!prev) return prev;
      const next: SearchResponse = {
        ...prev,
        businesses: prev.businesses.map((b) => (b.id === updated.id ? updated : b)),
      };
      saveLatestSearch(next);
      return next;
    });
  };

  const handleOpenSavedList = (list: SavedList) => {
    const hydrated: SearchResponse = {
      query: list.query,
      businesses: list.businesses,
      groundingSources: [],
      searchedAt: list.createdAt,
      enrichedCount: list.businesses.filter((b) => b.enriched).length,
    };
    setQuery(list.query);
    setResults(hydrated);
    setError(null);
    setActiveTab("search");
  };

  const handleDeleteList = async (id: string) => {
    try {
      const res = await fetch(`/api/lists/${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        notify("Could not delete list.");
        return;
      }
      setSavedLists((prev) => prev.filter((item) => item.id !== id));
      notify("Removed saved list");
    } catch {
      notify("Network error while deleting list.");
    }
  };

  const handleDeleteExport = async (key: string) => {
    try {
      const res = await fetch(`/api/exports/${encodeURIComponent(key)}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        notify("Could not delete export.");
        return;
      }
      setExportsList((prev) => prev.filter((item) => item.key !== key));
      notify("Removed export file");
    } catch {
      notify("Network error while deleting export.");
    }
  };

  const handleClearHistory = async () => {
    try {
      const res = await fetch("/api/history", { method: "DELETE" });
      if (!res.ok) {
        notify("Could not clear history.");
        return;
      }
      setHistory([]);
      notify("History cleared");
    } catch {
      notify("Network error while clearing history.");
    }
  };

  const canExportTop = Boolean(results && results.businesses.length > 0);

  return (
    <div className="min-h-screen flex flex-col bg-[#f4f6f9] text-slate-900">
      {/* Three-zone top navigation bar */}
      <header className="bg-white border-b border-slate-200/80 sticky top-0 z-30">
        <div className="max-w-[1160px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="#search"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab("search");
            }}
            className="font-display text-xl font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            MapLead
          </a>

          <nav className="flex items-center gap-5 sm:gap-7 text-sm font-medium overflow-x-auto">
            <button
              type="button"
              onClick={() => setActiveTab("search")}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                activeTab === "search"
                  ? "border-[#1d89c7] text-slate-900"
                  : "border-transparent text-slate-500 hover:text-slate-900"
              }`}
            >
              Search
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("saved")}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                activeTab === "saved"
                  ? "border-[#1d89c7] text-slate-900"
                  : "border-transparent text-slate-500 hover:text-slate-900"
              }`}
            >
              Saved Lists
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("exports")}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                activeTab === "exports"
                  ? "border-[#1d89c7] text-slate-900"
                  : "border-transparent text-slate-500 hover:text-slate-900"
              }`}
            >
              Exports
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("history")}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                activeTab === "history"
                  ? "border-[#1d89c7] text-slate-900"
                  : "border-transparent text-slate-500 hover:text-slate-900"
              }`}
            >
              History
            </button>
          </nav>

          <button
            type="button"
            disabled={!canExportTop}
            onClick={() => {
              if (!results) return;
              handleExportCsv(
                results.businesses,
                `${results.query.category}-${results.query.city}-${results.query.country}`
              );
            }}
            className="h-9 px-4 rounded-lg border border-[#1d89c7] text-[#1d89c7] hover:bg-[#1d89c7] hover:text-white disabled:border-slate-200 disabled:text-slate-400 disabled:hover:bg-transparent disabled:cursor-not-allowed text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>
        </div>
      </header>

      <main className="flex-1">
        {activeTab === "search" && (
          <>
            <SearchBar
              query={query}
              loading={loading}
              onChange={setQuery}
              onSubmit={(q) => void runSearch(q)}
            />
            <ResultsSheet
              query={query}
              data={results}
              loading={loading}
              error={error}
              onQuickSearch={handleQuickSearch}
              onRetry={() => void runSearch(query)}
              onSelectBusiness={setSelectedBusiness}
              onExportCsv={handleExportCsv}
              onArchiveCsv={(rows, label) => void handleArchiveExport(rows, label, "csv")}
              onSaveList={() => void handleSaveList()}
              onNotify={notify}
            />
          </>
        )}

        {activeTab === "saved" && (
          <SavedListsView
            lists={savedLists}
            onOpenList={handleOpenSavedList}
            onExportList={(list) => handleExportCsv(list.businesses, list.name)}
            onArchiveList={(list, format) =>
              void handleArchiveExport(list.businesses, list.name, format)
            }
            onDeleteList={(id) => void handleDeleteList(id)}
            onGoSearch={() => setActiveTab("search")}
          />
        )}

        {activeTab === "exports" && (
          <ExportsView
            exports={exportsList}
            onDeleteExport={(key) => void handleDeleteExport(key)}
            onGoSearch={() => setActiveTab("search")}
          />
        )}

        {activeTab === "history" && (
          <HistoryView
            items={history}
            onRerun={(q) => void runSearch(q)}
            onClear={() => void handleClearHistory()}
            onGoSearch={() => setActiveTab("search")}
          />
        )}
      </main>

      <footer className="py-6 px-4 text-center text-xs text-slate-400">
        MapLead · Powered by Cloudflare Workers, D1 SQLite &amp; R2 Storage
      </footer>

      <BusinessDrawer
        business={selectedBusiness}
        onClose={() => setSelectedBusiness(null)}
        onUpdateBusiness={handleUpdateBusiness}
        onNotify={notify}
      />

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-medium shadow-lg"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
