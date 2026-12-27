import {
  serializeBusinessesToCsv,
  serializeBusinessesToJson,
  slugifyExportLabel,
} from "../../shared/csv.ts";
import type { BusinessRecord } from "../types.ts";

function makeFilename(base: string, ext: string): string {
  const date = new Date().toISOString().slice(0, 10);
  return `${slugifyExportLabel(base)}-${date}.${ext}`;
}

export function exportBusinessesToCsv(businesses: BusinessRecord[], label: string): void {
  const csvContent = serializeBusinessesToCsv(businesses);
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = makeFilename(label, "csv");
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportBusinessesToJson(businesses: BusinessRecord[], label: string): void {
  const jsonContent = serializeBusinessesToJson(businesses);
  const blob = new Blob([jsonContent], { type: "application/json;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = makeFilename(label, "json");
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
