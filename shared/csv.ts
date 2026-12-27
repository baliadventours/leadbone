import type { BusinessRecord } from "../src/types.ts";

function csvCell(value: string | number | null | undefined): string {
  const str = value == null ? "" : String(value);
  const safe = /^[=@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function slugifyExportLabel(base: string): string {
  return (
    base
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 60) || "maplead-export"
  );
}

export function serializeBusinessesToCsv(businesses: BusinessRecord[]): string {
  const headers = [
    "Name",
    "Category",
    "Address",
    "City",
    "Country",
    "Phone",
    "Email",
    "Additional Emails",
    "Website",
    "Rating",
    "Reviews",
    "Sources",
    "Google Maps URL",
    "Tripadvisor URL",
    "Facebook",
    "Instagram",
    "YouTube",
    "Twitter/X",
    "TikTok",
    "LinkedIn",
    "WhatsApp",
    "Notes",
  ];

  const rows = businesses.map((b) => [
    csvCell(b.name),
    csvCell(b.category),
    csvCell(b.address),
    csvCell(b.city),
    csvCell(b.country),
    csvCell(b.phone),
    csvCell(b.email),
    csvCell(b.extraEmails.join("; ")),
    csvCell(b.website),
    csvCell(b.rating),
    csvCell(b.reviewCount),
    csvCell(b.sources.join(", ")),
    csvCell(b.googleMapsUrl),
    csvCell(b.tripadvisorUrl),
    csvCell(b.socials.facebook),
    csvCell(b.socials.instagram),
    csvCell(b.socials.youtube),
    csvCell(b.socials.twitter),
    csvCell(b.socials.tiktok),
    csvCell(b.socials.linkedin),
    csvCell(b.socials.whatsapp),
    csvCell(b.notes),
  ]);

  return (
    "\uFEFF" +
    [headers.map(csvCell).join(","), ...rows.map((r) => r.join(","))].join("\r\n")
  );
}

export function serializeBusinessesToJson(businesses: BusinessRecord[]): string {
  return JSON.stringify(businesses, null, 2);
}
