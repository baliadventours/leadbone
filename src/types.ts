export type DataSource = "both" | "google_maps" | "tripadvisor";

export interface SocialLinks {
  facebook?: string;
  instagram?: string;
  youtube?: string;
  twitter?: string;
  tiktok?: string;
  linkedin?: string;
  whatsapp?: string;
}

export interface BusinessRecord {
  id: string;
  name: string;
  category: string;
  address: string;
  city: string;
  country: string;
  phone: string;
  email: string;
  extraEmails: string[];
  website: string;
  rating: number | null;
  reviewCount: number | null;
  googleMapsUrl: string;
  tripadvisorUrl: string;
  sources: Array<"google_maps" | "tripadvisor">;
  socials: SocialLinks;
  reviewSnippets: string[];
  enriched: boolean;
  enrichedAt?: string;
  notes?: string;
}

export interface SearchQuery {
  category: string;
  city: string;
  country: string;
  source: DataSource;
  limit: number;
}

export interface SearchResponse {
  query: SearchQuery;
  businesses: BusinessRecord[];
  groundingSources: Array<{ title: string; url: string; origin: "google_maps" | "web" }>;
  searchedAt: string;
  enrichedCount: number;
  warnings?: string[];
}

export interface SavedList {
  id: string;
  name: string;
  query: SearchQuery;
  createdAt: string;
  businesses: BusinessRecord[];
}

export interface SearchHistoryItem {
  id: string;
  query: SearchQuery;
  resultCount: number;
  emailCount: number;
  phoneCount: number;
  searchedAt: string;
}

export interface ExportRecord {
  key: string;
  filename: string;
  format: "csv" | "json";
  label: string;
  rowCount: number;
  sizeBytes: number;
  contentType: string;
  createdAt: string;
}

export type ActiveTab = "search" | "saved" | "exports" | "history";

export type ResultFilter =
  | "all"
  | "google_maps"
  | "tripadvisor"
  | "has_email"
  | "has_phone"
  | "has_socials";
