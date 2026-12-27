import { useMemo, useState } from "react";
import {
  AlertCircle,
  Archive,
  Bookmark,
  Check,
  Copy,
  Download,
  ExternalLink,
  RefreshCw,
  Search,
  Star,
} from "lucide-react";
import { getCountryFlag, QUICK_SEARCHES } from "../data/presets.ts";
import type {
  BusinessRecord,
  ResultFilter,
  SearchQuery,
  SearchResponse,
} from "../types.ts";
import { ChannelIcons, hasAnySocial } from "./ChannelIcons.tsx";

interface ResultsSheetProps {
  query: SearchQuery;
  data: SearchResponse | null;
  loading: boolean;
  error: string | null;
  onQuickSearch: (preset: { category: string; city: string; country: string }) => void;
  onRetry: () => void;
  onSelectBusiness: (biz: BusinessRecord) => void;
  onExportCsv: (rows: BusinessRecord[], label: string) => void;
  onArchiveCsv: (rows: BusinessRecord[], label: string) => void;
  onSaveList: () => void;
  onNotify: (msg: string) => void;
}

const FILTER_OPTIONS: Array<{ value: ResultFilter; label: string }> = [
  { value: "all", label: "All" },
  { value: "google_maps", label: "Google Maps" },
  { value: "tripadvisor", label: "Tripadvisor" },
  { value: "has_email", label: "Has email" },
  { value: "has_phone", label: "Has phone" },
  { value: "has_socials", label: "Has socials" },
];

function SkeletonRows() {
  return (
    <div className="divide-y divide-slate-100" aria-busy="true" aria-label="Loading businesses">
      {Array.from({ length: 8 }).map((_, idx) => (
        <div
          key={idx}
          className="grid grid-cols-1 md:grid-cols-[1.55fr_0.9fr_1.15fr_1.1fr] gap-3 md:gap-4 items-center px-5 sm:px-7 py-4"
        >
          <div className="skeleton-line h-4 w-3/4 rounded" />
          <div className="skeleton-line h-4 w-28 rounded" />
          <div className="skeleton-line h-4 w-44 rounded" />
          <div className="flex items-center gap-1.5">
            <div className="skeleton-line w-6 h-6 rounded-full" />
            <div className="skeleton-line w-6 h-6 rounded-full" />
            <div className="skeleton-line w-6 h-6 rounded-full" />
            <div className="skeleton-line w-6 h-6 rounded-full" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function ResultsSheet({
  query,
  data,
  loading,
  error,
  onQuickSearch,
  onRetry,
  onSelectBusiness,
  onExportCsv,
  onArchiveCsv,
  onSaveList,
  onNotify,
}: ResultsSheetProps) {
  const [filter, setFilter] = useState<ResultFilter>("all");
  const [tableSearch, setTableSearch] = useState("");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const businesses = data?.businesses ?? [];

  const stats = useMemo(() => {
    let withEmail = 0;
    let withPhone = 0;
    let withSocials = 0;
    let onMaps = 0;
    let onTa = 0;
    for (const b of businesses) {
      if (b.email) withEmail += 1;
      if (b.phone) withPhone += 1;
      if (hasAnySocial(b)) withSocials += 1;
      if (b.sources.includes("google_maps") || b.googleMapsUrl) onMaps += 1;
      if (b.sources.includes("tripadvisor") || b.tripadvisorUrl) onTa += 1;
    }
    return { total: businesses.length, withEmail, withPhone, withSocials, onMaps, onTa };
  }, [businesses]);

  const filtered = useMemo(() => {
    const term = tableSearch.trim().toLowerCase();
    return businesses.filter((b) => {
      if (filter === "google_maps" && !b.sources.includes("google_maps") && !b.googleMapsUrl) {
        return false;
      }
      if (filter === "tripadvisor" && !b.sources.includes("tripadvisor") && !b.tripadvisorUrl) {
        return false;
      }
      if (filter === "has_email" && !b.email) return false;
      if (filter === "has_phone" && !b.phone) return false;
      if (filter === "has_socials" && !hasAnySocial(b)) return false;

      if (!term) return true;
      return (
        b.name.toLowerCase().includes(term) ||
        b.email.toLowerCase().includes(term) ||
        b.phone.toLowerCase().includes(term) ||
        b.address.toLowerCase().includes(term)
      );
    });
  }, [businesses, filter, tableSearch]);

  const copyText = (e: React.MouseEvent, text: string, key: string, label: string) => {
    e.stopPropagation();
    if (!text) return;
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedKey(key);
    onNotify(`Copied ${label}`);
    window.setTimeout(() => {
      setCopiedKey((prev) => (prev === key ? null : prev));
    }, 1500);
  };

  const activeQuery = data?.query ?? query;
  const flag = getCountryFlag(activeQuery.country);
  const headingLabel =
    activeQuery.category && activeQuery.city && activeQuery.country
      ? `${activeQuery.category} in ${activeQuery.city} (${activeQuery.country}`
      : "Search local businesses";

  return (
    <div className="relative max-w-[1040px] mx-auto px-4 sm:px-6 -mt-20 pb-14">
      <div className="bg-white rounded-2xl shadow-[0_14px_40px_-18px_rgba(15,23,42,0.18)] overflow-hidden">
        {/* Title header */}
        <div className="px-5 sm:px-8 pt-8 pb-5 text-center border-b border-slate-100">
          <h1 className="font-display text-xl sm:text-2xl font-bold text-slate-900 tracking-tight text-balance">
            {headingLabel}
            {activeQuery.category && activeQuery.city && activeQuery.country && (
              <>
                {flag && (
                  <span className="ml-1.5" aria-hidden="true">
                    {flag}
                  </span>
                )}
                <span>)</span>
              </>
            )}
          </h1>

          {loading ? (
            <p className="mt-2 text-sm text-slate-500">
              Searching Google Maps and Tripadvisor listings and checking business websites…
            </p>
          ) : data && stats.total > 0 ? (
            <p className="mt-2 text-sm text-slate-500 tabular-nums">
              <span>{stats.total} businesses</span>
              <span className="mx-2 text-slate-300" aria-hidden="true">·</span>
              <span>{stats.withPhone} with phone</span>
              <span className="mx-2 text-slate-300" aria-hidden="true">·</span>
              <span>{stats.withEmail} with email</span>
              <span className="mx-2 text-slate-300" aria-hidden="true">·</span>
              <span>{stats.withSocials} with socials</span>
            </p>
          ) : (
            <p className="mt-2 text-sm text-slate-500">
              Find phones, public emails, websites, ratings, and social links in one clean list.
            </p>
          )}
        </div>

        {/* Filter & actions bar (when populated) */}
        {!loading && data && stats.total > 0 && (
          <div className="px-5 sm:px-7 py-3.5 bg-slate-50/70 border-b border-slate-100 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex items-center gap-1 overflow-x-auto pb-1 lg:pb-0">
              {FILTER_OPTIONS.map((opt) => {
                const active = filter === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setFilter(opt.value)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
                      active
                        ? "bg-slate-900 text-white"
                        : "text-slate-600 hover:text-slate-900 hover:bg-slate-200/70"
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <div className="relative flex-1 sm:flex-none">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={tableSearch}
                  onChange={(e) => setTableSearch(e.target.value)}
                  placeholder="Filter results…"
                  aria-label="Filter results"
                  className="h-8 pl-8 pr-3 w-full sm:w-44 rounded-md border border-slate-200 bg-white text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
              </div>
              <button
                type="button"
                onClick={onSaveList}
                className="h-8 px-3 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
              >
                <Bookmark className="w-3.5 h-3.5" />
                <span>Save list</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  onArchiveCsv(
                    filtered,
                    `${activeQuery.category} in ${activeQuery.city}`
                  )
                }
                disabled={filtered.length === 0}
                className="h-8 px-3 rounded-md border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-50 text-slate-700 text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
              >
                <Archive className="w-3.5 h-3.5" />
                <span>Archive</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  onExportCsv(
                    filtered,
                    `${activeQuery.category}-${activeQuery.city}-${activeQuery.country}`
                  )
                }
                disabled={filtered.length === 0}
                className="h-8 px-3 rounded-md bg-[#1d89c7] hover:bg-[#1674ac] disabled:opacity-50 text-white text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export CSV</span>
              </button>
            </div>
          </div>
        )}

        {/* Warnings */}
        {!loading && data?.warnings && data.warnings.length > 0 && (
          <div className="px-5 sm:px-7 py-2.5 bg-amber-50 border-b border-amber-100 text-xs text-amber-800 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{data.warnings[0]}</span>
          </div>
        )}

        {/* Error state */}
        {!loading && error && (
          <div className="px-6 py-16 text-center">
            <div className="w-10 h-10 rounded-full bg-rose-50 text-rose-600 flex items-center justify-center mx-auto mb-3">
              <AlertCircle className="w-5 h-5" />
            </div>
            <h2 className="text-base font-semibold text-slate-900">Search could not be completed</h2>
            <p className="mt-1.5 text-sm text-slate-600 max-w-md mx-auto">{error}</p>
            <button
              type="button"
              onClick={onRetry}
              className="mt-5 h-9 px-4 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-sm font-medium inline-flex items-center gap-2 transition-colors"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Try again</span>
            </button>
          </div>
        )}

        {/* Loading state */}
        {loading && <SkeletonRows />}

        {/* Empty initial state */}
        {!loading && !error && !data && (
          <div className="px-6 py-14 text-center">
            <p className="text-sm text-slate-600 max-w-md mx-auto">
              Enter a category, city, and country above—or run one of these searches to pull live Google Maps and Tripadvisor business listings.
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
              {QUICK_SEARCHES.map((preset) => (
                <button
                  key={`${preset.category}-${preset.city}`}
                  type="button"
                  onClick={() => onQuickSearch(preset)}
                  className="px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 hover:border-slate-300 text-sm text-slate-700 font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
                >
                  {preset.category} · {preset.city}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Empty result after search */}
        {!loading && !error && data && stats.total === 0 && (
          <div className="px-6 py-14 text-center">
            <h2 className="text-base font-semibold text-slate-900">No businesses found</h2>
            <p className="mt-1.5 text-sm text-slate-500 max-w-md mx-auto">
              Try broadening the category name, switching the source filter, or checking the city spelling.
            </p>
          </div>
        )}

        {/* Populated table */}
        {!loading && !error && data && stats.total > 0 && (
          <>
            {/* Desktop column headers */}
            <div className="hidden md:grid md:grid-cols-[1.55fr_0.9fr_1.15fr_1.1fr] gap-4 px-7 py-2.5 border-b border-slate-100 text-xs font-medium text-slate-400">
              <span>Business</span>
              <span>Phone</span>
              <span>Email</span>
              <span>Channels</span>
            </div>

            {filtered.length === 0 ? (
              <div className="px-6 py-12 text-center text-sm text-slate-500">
                No rows match your current filter.{" "}
                <button
                  type="button"
                  onClick={() => {
                    setFilter("all");
                    setTableSearch("");
                  }}
                  className="text-sky-700 font-medium hover:underline"
                >
                  Reset filters
                </button>
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {filtered.map((biz, idx) => (
                  <div
                    key={biz.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => onSelectBusiness(biz)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        onSelectBusiness(biz);
                      }
                    }}
                    className={`grid grid-cols-1 md:grid-cols-[1.55fr_0.9fr_1.15fr_1.1fr] gap-2 md:gap-4 items-center px-5 sm:px-7 py-3.5 text-left cursor-pointer transition-colors hover:bg-sky-50/45 focus-visible:outline-none focus-visible:bg-sky-50/60 ${
                      idx % 2 === 1 ? "bg-slate-50/55" : "bg-white"
                    }`}
                  >
                    {/* Business name + rating */}
                    <div className="min-w-0">
                      <div className="text-[14px] font-semibold text-slate-900 truncate">
                        {biz.name}
                      </div>
                      <div className="flex items-center gap-2 text-xs text-slate-500 mt-0.5 tabular-nums">
                        {biz.rating !== null && (
                          <span className="inline-flex items-center gap-1 text-slate-700 font-medium">
                            <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                            {biz.rating.toFixed(1)}
                            {biz.reviewCount !== null && (
                              <span className="text-slate-400 font-normal">
                                ({biz.reviewCount})
                              </span>
                            )}
                          </span>
                        )}
                        {biz.rating !== null && (
                          <span className="text-slate-300" aria-hidden="true">
                            ·
                          </span>
                        )}
                        <span className="truncate">
                          {biz.sources
                            .map((s) => (s === "tripadvisor" ? "Tripadvisor" : "Google Maps"))
                            .join(" / ")}
                        </span>
                      </div>
                    </div>

                    {/* Phone */}
                    <div className="min-w-0 flex items-center gap-1.5">
                      {biz.phone ? (
                        <button
                          type="button"
                          onClick={(e) => copyText(e, biz.phone, `phone-${biz.id}`, "phone")}
                          title="Click to copy phone"
                          className="group inline-flex items-center gap-1.5 font-mono text-[12.5px] text-slate-600 hover:text-slate-900 tabular-nums truncate focus-visible:outline-none focus-visible:underline"
                        >
                          <span className="truncate">{biz.phone}</span>
                          {copiedKey === `phone-${biz.id}` ? (
                            <Check className="w-3 h-3 text-emerald-600 shrink-0" />
                          ) : (
                            <Copy className="w-3 h-3 text-slate-300 opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
                          )}
                        </button>
                      ) : (
                        <span className="text-xs text-slate-300">—</span>
                      )}
                    </div>

                    {/* Email */}
                    <div className="min-w-0 flex items-center gap-1.5">
                      {biz.email ? (
                        <button
                          type="button"
                          onClick={(e) => copyText(e, biz.email, `email-${biz.id}`, "email")}
                          title="Click to copy email"
                          className="group inline-flex items-center gap-1.5 text-[13px] text-slate-600 hover:text-slate-900 truncate max-w-full focus-visible:outline-none focus-visible:underline"
                        >
                          <span className="truncate">{biz.email}</span>
                          {copiedKey === `email-${biz.id}` ? (
                            <Check className="w-3 h-3 text-emerald-600 shrink-0" />
                          ) : (
                            <Copy className="w-3 h-3 text-slate-300 opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
                          )}
                        </button>
                      ) : (
                        <span className="text-xs text-slate-300">—</span>
                      )}
                    </div>

                    {/* Channel icons */}
                    <div className="min-w-0">
                      <ChannelIcons business={biz} />
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Grounded source links footer */}
            {data.groundingSources.length > 0 && (
              <details className="border-t border-slate-100 px-5 sm:px-7 py-3 bg-slate-50/40">
                <summary className="text-xs text-slate-500 hover:text-slate-800 cursor-pointer select-none font-medium">
                  Sources referenced ({data.groundingSources.length})
                </summary>
                <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1.5 pb-1">
                  {data.groundingSources.map((src) => (
                    <a
                      key={src.url}
                      href={src.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs text-sky-700 hover:underline max-w-[260px] truncate"
                    >
                      <span className="truncate">{src.title}</span>
                      <ExternalLink className="w-3 h-3 shrink-0" />
                    </a>
                  ))}
                </div>
              </details>
            )}
          </>
        )}
      </div>
    </div>
  );
}
