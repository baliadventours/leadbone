import fs from "node:fs";
import path from "node:path";
import type {
  ExportRecord,
  SavedList,
  SearchHistoryItem,
} from "../src/types.ts";

interface LocalDbShape {
  lists: SavedList[];
  history: SearchHistoryItem[];
  exports: ExportRecord[];
}

const BASE_DIR = path.resolve(process.cwd(), ".local-storage");
const DB_FILE = path.resolve(BASE_DIR, "store.json");
const EXPORTS_DIR = path.resolve(BASE_DIR, "exports");

const SAFE_EXPORT_KEY_RE = /^exports\/[a-z0-9][a-z0-9_-]{1,100}\.(csv|json)$/;

function ensureDirs(): void {
  fs.mkdirSync(EXPORTS_DIR, { recursive: true });
}

function readDb(): LocalDbShape {
  ensureDirs();
  try {
    if (!fs.existsSync(DB_FILE)) {
      return { lists: [], history: [], exports: [] };
    }
    const raw = fs.readFileSync(DB_FILE, "utf8");
    const parsed = JSON.parse(raw) as Partial<LocalDbShape>;
    return {
      lists: Array.isArray(parsed.lists) ? parsed.lists : [],
      history: Array.isArray(parsed.history) ? parsed.history : [],
      exports: Array.isArray(parsed.exports) ? parsed.exports : [],
    };
  } catch {
    return { lists: [], history: [], exports: [] };
  }
}

function writeDb(data: LocalDbShape): void {
  ensureDirs();
  fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2), "utf8");
}

function resolveExportPath(key: string): string | null {
  if (!SAFE_EXPORT_KEY_RE.test(key)) return null;
  const filename = key.slice("exports/".length);
  const resolved = path.resolve(EXPORTS_DIR, filename);
  if (!resolved.startsWith(EXPORTS_DIR + path.sep)) return null;
  return resolved;
}

export const localStore = {
  getLists(): SavedList[] {
    return readDb().lists;
  },

  addList(list: SavedList): SavedList {
    const db = readDb();
    db.lists = [list, ...db.lists].slice(0, 100);
    writeDb(db);
    return list;
  },

  deleteList(id: string): void {
    const db = readDb();
    db.lists = db.lists.filter((l) => l.id !== id);
    writeDb(db);
  },

  getHistory(): SearchHistoryItem[] {
    return readDb().history;
  },

  addHistory(item: SearchHistoryItem): void {
    const db = readDb();
    db.history = [item, ...db.history].slice(0, 40);
    writeDb(db);
  },

  clearHistory(): void {
    const db = readDb();
    db.history = [];
    writeDb(db);
  },

  getExports(): ExportRecord[] {
    return readDb().exports;
  },

  saveExport(record: ExportRecord, bytes: Uint8Array): ExportRecord {
    const filePath = resolveExportPath(record.key);
    if (!filePath) throw new Error("Invalid export key.");
    ensureDirs();
    fs.writeFileSync(filePath, bytes);
    const db = readDb();
    db.exports = [record, ...db.exports].slice(0, 100);
    writeDb(db);
    return record;
  },

  readExport(key: string): Uint8Array | null {
    const filePath = resolveExportPath(key);
    if (!filePath || !fs.existsSync(filePath)) return null;
    return fs.readFileSync(filePath);
  },

  deleteExport(key: string): void {
    const filePath = resolveExportPath(key);
    if (filePath && fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
    const db = readDb();
    db.exports = db.exports.filter((e) => e.key !== key);
    writeDb(db);
  },
};
