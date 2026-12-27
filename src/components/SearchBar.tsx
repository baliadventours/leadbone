import { useMemo, useState } from "react";
import { ChevronDown, Loader2, Search, X } from "lucide-react";
import { CATEGORY_SUGGESTIONS, CITY_SUGGESTIONS, COUNTRIES } from "../data/presets.ts";
import type { DataSource, SearchQuery } from "../types.ts";

interface SearchBarProps {
  query: SearchQuery;
  loading: boolean;
  onChange: (next: SearchQuery) => void;
  onSubmit: (query: SearchQuery) => void;
}

const SOURCE_OPTIONS: Array<{ value: DataSource; label: string }> = [
  { value: "both", label: "Maps + Tripadvisor" },
  { value: "google_maps", label: "Google Maps" },
  { value: "tripadvisor", label: "Tripadvisor" },
];

function NetworkBackdrop() {
  return (
    <svg
      className="absolute inset-0 w-full h-full pointer-events-none opacity-35"
      viewBox="0 0 1440 420"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      <g stroke="#4b7399" strokeWidth="0.9" fill="none" opacity="0.5">
        <line x1="80" y1="70" x2="210" y2="155" />
        <line x1="210" y1="155" x2="115" y2="270" />
        <line x1="210" y1="155" x2="360" y2="95" />
        <line x1="115" y1="270" x2="290" y2="335" />
        <line x1="40" y1="210" x2="210" y2="155" />
        <line x1="1080" y1="90" x2="1220" y2="165" />
        <line x1="1220" y1="165" x2="1365" y2="85" />
        <line x1="1220" y1="165" x2="1310" y2="295" />
        <line x1="1310" y1="295" x2="1145" y2="265" />
        <line x1="1145" y1="265" x2="1080" y2="90" />
        <line x1="1310" y1="295" x2="1410" y2="230" />
      </g>
      <g fill="#6fa3cc" opacity="0.7">
        <circle cx="80" cy="70" r="2.2" />
        <circle cx="210" cy="155" r="2.6" />
        <circle cx="115" cy="270" r="2" />
        <circle cx="360" cy="95" r="2.2" />
        <circle cx="290" cy="335" r="2.2" />
        <circle cx="1080" cy="90" r="2.2" />
        <circle cx="1220" cy="165" r="2.8" />
        <circle cx="1365" cy="85" r="2" />
        <circle cx="1310" cy="295" r="2.6" />
        <circle cx="1145" cy="265" r="2" />
      </g>
      <g stroke="#2a9d8f" strokeWidth="1" fill="none" opacity="0.32">
        <circle cx="1285" cy="275" r="26" />
        <circle cx="1285" cy="275" r="46" opacity="0.55" />
        <circle cx="145" cy="220" r="18" />
      </g>
      <circle cx="1285" cy="275" r="6" fill="#2a9d8f" opacity="0.35" />
    </svg>
  );
}

export function SearchBar({ query, loading, onChange, onSubmit }: SearchBarProps) {
  const [countryOpen, setCountryOpen] = useState(false);

  const cityList = useMemo(
    () => CITY_SUGGESTIONS[query.country] ?? [],
    [query.country]
  );

  const selectedCountryFlag = useMemo(() => {
    const match = COUNTRIES.find(
      (c) => c.name.toLowerCase() === query.country.trim().toLowerCase()
    );
    return match?.flag ?? "🌐";
  }, [query.country]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.category.trim() || !query.city.trim() || !query.country.trim()) return;
    setCountryOpen(false);
    onSubmit(query);
  };

  return (
    <section className="hero-grid-bg relative pt-10 pb-28 sm:pt-12 sm:pb-32">
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <NetworkBackdrop />
      </div>

      <div className="relative max-w-[1040px] mx-auto px-4 sm:px-6">
        <div className="flex flex-wrap items-center justify-center gap-2 mb-5">
          <div
            role="tablist"
            aria-label="Business directory source"
            className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-900/55 border border-slate-700/70"
          >
            {SOURCE_OPTIONS.map((opt) => {
              const active = query.source === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => onChange({ ...query, source: opt.value })}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
                    active
                      ? "bg-white text-slate-900 shadow-sm"
                      : "text-slate-200 hover:text-white hover:bg-white/10"
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        <form
          onSubmit={handleSubmit}
          className="max-w-[780px] mx-auto bg-slate-800/75 border border-slate-600/50 rounded-xl p-2 shadow-xl shadow-slate-950/25"
        >
          <div className="flex flex-col sm:flex-row items-stretch gap-2">
            {/* Category input */}
            <div className="relative flex-[1.15] min-w-0">
              <label htmlFor="category-input" className="sr-only">
                Business category
              </label>
              <input
                id="category-input"
                type="text"
                list="category-suggestions"
                value={query.category}
                onChange={(e) => onChange({ ...query, category: e.target.value })}
                placeholder="Category (e.g. Tour agency)"
                required
                className="w-full h-12 pl-4 pr-9 rounded-lg bg-white text-slate-900 placeholder:text-slate-400 text-[15px] font-medium focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
              {query.category && (
                <button
                  type="button"
                  aria-label="Clear category"
                  onClick={() => onChange({ ...query, category: "" })}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
              <datalist id="category-suggestions">
                {CATEGORY_SUGGESTIONS.map((item) => (
                  <option key={item} value={item} />
                ))}
              </datalist>
            </div>

            {/* City / Region input */}
            <div className="relative flex-1 min-w-0">
              <label htmlFor="city-input" className="sr-only">
                City or region
              </label>
              <input
                id="city-input"
                type="text"
                list="city-suggestions"
                value={query.city}
                onChange={(e) => onChange({ ...query, city: e.target.value })}
                placeholder="City or region"
                required
                className="w-full h-12 pl-4 pr-9 rounded-lg bg-white text-slate-900 placeholder:text-slate-400 text-[15px] font-medium focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
              {query.city && (
                <button
                  type="button"
                  aria-label="Clear city"
                  onClick={() => onChange({ ...query, city: "" })}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
              <datalist id="city-suggestions">
                {cityList.map((city) => (
                  <option key={city} value={city} />
                ))}
              </datalist>
            </div>

            {/* Country picker */}
            <div className="relative flex-[0.95] min-w-0">
              <button
                type="button"
                aria-label="Select country"
                aria-expanded={countryOpen}
                onClick={() => setCountryOpen((prev) => !prev)}
                className="w-full h-12 pl-3.5 pr-3 rounded-lg bg-white text-slate-900 text-[15px] font-medium flex items-center justify-between gap-2 focus:outline-none focus:ring-2 focus:ring-sky-500"
              >
                <span className="flex items-center gap-2 min-w-0">
                  <span aria-hidden="true" className="text-base leading-none shrink-0">
                    {selectedCountryFlag}
                  </span>
                  <span className="truncate">{query.country || "Country"}</span>
                </span>
                <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
              </button>

              {countryOpen && (
                <>
                  <div
                    className="fixed inset-0 z-20"
                    onClick={() => setCountryOpen(false)}
                    aria-hidden="true"
                  />
                  <div className="absolute left-0 right-0 sm:left-auto sm:w-56 top-[calc(100%+6px)] z-30 bg-white rounded-lg border border-slate-200 shadow-lg max-h-64 overflow-y-auto py-1">
                    {COUNTRIES.map((country) => (
                      <button
                        key={country.code}
                        type="button"
                        onClick={() => {
                          onChange({ ...query, country: country.name });
                          setCountryOpen(false);
                        }}
                        className={`w-full px-3.5 py-2 text-left text-sm flex items-center gap-2.5 hover:bg-slate-50 transition-colors ${
                          query.country === country.name
                            ? "bg-sky-50 text-sky-900 font-semibold"
                            : "text-slate-700"
                        }`}
                      >
                        <span aria-hidden="true" className="text-base leading-none">
                          {country.flag}
                        </span>
                        <span className="truncate">{country.name}</span>
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>

            {/* Search submit button */}
            <button
              type="submit"
              disabled={loading || !query.category.trim() || !query.city.trim()}
              aria-label="Search businesses"
              className="h-12 px-5 rounded-lg bg-[#1d89c7] hover:bg-[#1674ac] disabled:opacity-60 disabled:cursor-not-allowed text-white font-semibold flex items-center justify-center gap-2 transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-800 focus-visible:ring-sky-400"
            >
              {loading ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : (
                <Search className="w-5 h-5" strokeWidth={2.3} />
              )}
              <span className="sm:hidden text-sm">Search</span>
            </button>
          </div>
        </form>
      </div>
    </section>
  );
}
