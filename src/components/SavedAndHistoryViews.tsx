import {
  Archive,
  ArrowRight,
  Download,
  FileSpreadsheet,
  FolderOpen,
  RotateCcw,
  Trash2,
} from "lucide-react";
import { getCountryFlag } from "../data/presets.ts";
import type {
  ExportRecord,
  SavedList,
  SearchHistoryItem,
  SearchQuery,
} from "../types.ts";

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

interface SavedListsViewProps {
  lists: SavedList[];
  onOpenList: (list: SavedList) => void;
  onExportList: (list: SavedList) => void;
  onArchiveList: (list: SavedList, format: "csv" | "json") => void;
  onDeleteList: (id: string) => void;
  onGoSearch: () => void;
}

export function SavedListsView({
  lists,
  onOpenList,
  onExportList,
  onArchiveList,
  onDeleteList,
  onGoSearch,
}: SavedListsViewProps) {
  return (
    <div className="max-w-[1040px] mx-auto px-4 sm:px-6 py-10">
      <div className="bg-white rounded-2xl shadow-[0_14px_40px_-18px_rgba(15,23,42,0.14)] overflow-hidden">
        <div className="px-6 sm:px-8 py-6 border-b border-slate-100 flex items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-xl font-bold text-slate-900">Saved Lists</h1>
            <p className="mt-1 text-sm text-slate-500">
              Stored in Cloudflare D1 (SQLite) for reopening, downloading, or archiving to R2.
            </p>
          </div>
          <span className="text-xs text-slate-400 tabular-nums shrink-0">
            {lists.length} {lists.length === 1 ? "list" : "lists"}
          </span>
        </div>

        {lists.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <FolderOpen className="w-8 h-8 text-slate-300 mx-auto mb-3" />
            <h2 className="text-sm font-semibold text-slate-900">No saved lists yet</h2>
            <p className="mt-1 text-sm text-slate-500">
              Run a search and click Save list to keep leads in the database.
            </p>
            <button
              type="button"
              onClick={onGoSearch}
              className="mt-5 h-9 px-4 rounded-lg bg-[#1d89c7] hover:bg-[#1674ac] text-white text-sm font-medium inline-flex items-center gap-2 transition-colors"
            >
              <span>New search</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {lists.map((list) => {
              const emailCount = list.businesses.filter((b) => Boolean(b.email)).length;
              const phoneCount = list.businesses.filter((b) => Boolean(b.phone)).length;
              const flag = getCountryFlag(list.query.country);
              return (
                <div
                  key={list.id}
                  className="px-6 sm:px-8 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50/70 transition-colors"
                >
                  <div className="min-w-0">
                    <button
                      type="button"
                      onClick={() => onOpenList(list)}
                      className="text-left text-[15px] font-semibold text-slate-900 hover:text-sky-700 transition-colors truncate block max-w-full"
                    >
                      {list.name} {flag && <span aria-hidden="true">{flag}</span>}
                    </button>
                    <p className="mt-0.5 text-xs text-slate-500 tabular-nums">
                      <span>{list.businesses.length} businesses</span>
                      <span className="mx-2 text-slate-300" aria-hidden="true">·</span>
                      <span>{phoneCount} phones</span>
                      <span className="mx-2 text-slate-300" aria-hidden="true">·</span>
                      <span>{emailCount} emails</span>
                      <span className="mx-2 text-slate-300" aria-hidden="true">·</span>
                      <span>{new Date(list.createdAt).toLocaleDateString()}</span>
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0 flex-wrap">
                    <button
                      type="button"
                      onClick={() => onOpenList(list)}
                      className="h-8 px-3 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium transition-colors whitespace-nowrap shrink-0"
                    >
                      Open
                    </button>
                    <button
                      type="button"
                      onClick={() => onArchiveList(list, "csv")}
                      className="h-8 px-3 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
                    >
                      <Archive className="w-3.5 h-3.5" />
                      <span>Save CSV</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onExportList(list)}
                      className="h-8 px-3 rounded-md bg-[#1d89c7] hover:bg-[#1674ac] text-white text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Download</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteList(list.id)}
                      aria-label={`Delete ${list.name}`}
                      className="h-8 w-8 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50 inline-flex items-center justify-center transition-colors shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

interface ExportsViewProps {
  exports: ExportRecord[];
  onDeleteExport: (key: string) => void;
  onGoSearch: () => void;
}

export function ExportsView({ exports, onDeleteExport, onGoSearch }: ExportsViewProps) {
  return (
    <div className="max-w-[1040px] mx-auto px-4 sm:px-6 py-10">
      <div className="bg-white rounded-2xl shadow-[0_14px_40px_-18px_rgba(15,23,42,0.14)] overflow-hidden">
        <div className="px-6 sm:px-8 py-6 border-b border-slate-100 flex items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-xl font-bold text-slate-900">Stored Exports</h1>
            <p className="mt-1 text-sm text-slate-500">
              CSV and JSON lead files archived in Cloudflare R2 object storage.
            </p>
          </div>
          <span className="text-xs text-slate-400 tabular-nums shrink-0">
            {exports.length} {exports.length === 1 ? "file" : "files"}
          </span>
        </div>

        {exports.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <FileSpreadsheet className="w-8 h-8 text-slate-300 mx-auto mb-3" />
            <h2 className="text-sm font-semibold text-slate-900">No stored exports yet</h2>
            <p className="mt-1 text-sm text-slate-500">
              Click Archive CSV after a search to store a downloadable snapshot in R2.
            </p>
            <button
              type="button"
              onClick={onGoSearch}
              className="mt-5 h-9 px-4 rounded-lg bg-[#1d89c7] hover:bg-[#1674ac] text-white text-sm font-medium inline-flex items-center gap-2 transition-colors"
            >
              <span>New search</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {exports.map((exp) => (
              <div
                key={exp.key}
                className="px-6 sm:px-8 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50/70 transition-colors"
              >
                <div className="min-w-0">
                  <div className="text-[14.5px] font-semibold text-slate-900 truncate">
                    {exp.label}
                  </div>
                  <p className="mt-0.5 text-xs text-slate-500 tabular-nums truncate">
                    <span className="font-mono text-slate-600">{exp.filename}</span>
                    <span className="mx-2 text-slate-300" aria-hidden="true">·</span>
                    <span>{exp.rowCount} rows</span>
                    <span className="mx-2 text-slate-300" aria-hidden="true">·</span>
                    <span>{formatBytes(exp.sizeBytes)}</span>
                    <span className="mx-2 text-slate-300" aria-hidden="true">·</span>
                    <span>{new Date(exp.createdAt).toLocaleString()}</span>
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <a
                    href={`/api/exports/${encodeURIComponent(exp.key)}`}
                    download={exp.filename}
                    className="h-8 px-3 rounded-md bg-[#1d89c7] hover:bg-[#1674ac] text-white text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download</span>
                  </a>
                  <button
                    type="button"
                    onClick={() => onDeleteExport(exp.key)}
                    aria-label={`Delete ${exp.filename}`}
                    className="h-8 w-8 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50 inline-flex items-center justify-center transition-colors shrink-0"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

interface HistoryViewProps {
  items: SearchHistoryItem[];
  onRerun: (query: SearchQuery) => void;
  onClear: () => void;
  onGoSearch: () => void;
}

export function HistoryView({ items, onRerun, onClear, onGoSearch }: HistoryViewProps) {
  return (
    <div className="max-w-[1040px] mx-auto px-4 sm:px-6 py-10">
      <div className="bg-white rounded-2xl shadow-[0_14px_40px_-18px_rgba(15,23,42,0.14)] overflow-hidden">
        <div className="px-6 sm:px-8 py-6 border-b border-slate-100 flex items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-xl font-bold text-slate-900">Search History</h1>
            <p className="mt-1 text-sm text-slate-500">
              Recent Google Maps and Tripadvisor lookups recorded in D1 SQLite.
            </p>
          </div>
          {items.length > 0 && (
            <button
              type="button"
              onClick={onClear}
              className="text-xs font-medium text-slate-500 hover:text-rose-600 transition-colors whitespace-nowrap shrink-0"
            >
              Clear history
            </button>
          )}
        </div>

        {items.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <RotateCcw className="w-8 h-8 text-slate-300 mx-auto mb-3" />
            <h2 className="text-sm font-semibold text-slate-900">No searches recorded yet</h2>
            <p className="mt-1 text-sm text-slate-500">
              Completed lookups will appear here automatically.
            </p>
            <button
              type="button"
              onClick={onGoSearch}
              className="mt-5 h-9 px-4 rounded-lg bg-[#1d89c7] hover:bg-[#1674ac] text-white text-sm font-medium inline-flex items-center gap-2 transition-colors"
            >
              <span>Start searching</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {items.map((item) => {
              const flag = getCountryFlag(item.query.country);
              const sourceLabel =
                item.query.source === "both"
                  ? "Maps + Tripadvisor"
                  : item.query.source === "tripadvisor"
                    ? "Tripadvisor"
                    : "Google Maps";
              return (
                <div
                  key={item.id}
                  className="px-6 sm:px-8 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/70 transition-colors"
                >
                  <div className="min-w-0">
                    <div className="text-[14.5px] font-semibold text-slate-900 truncate">
                      {item.query.category} in {item.query.city} ({item.query.country}
                      {flag ? ` ${flag}` : ""})
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500 tabular-nums">
                      <span>{sourceLabel}</span>
                      <span className="mx-2 text-slate-300" aria-hidden="true">·</span>
                      <span>{item.resultCount} found</span>
                      <span className="mx-2 text-slate-300" aria-hidden="true">·</span>
                      <span>{item.emailCount} emails</span>
                      <span className="mx-2 text-slate-300" aria-hidden="true">·</span>
                      <span>{new Date(item.searchedAt).toLocaleString()}</span>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onRerun(item.query)}
                    className="h-8 px-3.5 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Run again</span>
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
