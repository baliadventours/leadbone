import { Globe, Mail, MapPin, Phone } from "lucide-react";
import type { BusinessRecord } from "../types.ts";

interface ChannelIconsProps {
  business: BusinessRecord;
  onStopPropagation?: boolean;
}

export function hasAnySocial(business: BusinessRecord): boolean {
  const s = business.socials;
  return Boolean(
    s.facebook || s.instagram || s.youtube || s.twitter || s.tiktok || s.linkedin || s.whatsapp
  );
}

export function ChannelIcons({ business, onStopPropagation = true }: ChannelIconsProps) {
  const stop = (e: React.MouseEvent) => {
    if (onStopPropagation) e.stopPropagation();
  };

  const iconCls =
    "inline-flex items-center justify-center w-6 h-6 rounded-full text-white transition-transform duration-150 hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-1 focus-visible:ring-sky-500 shrink-0";

  return (
    <div className="flex items-center gap-1.5 flex-wrap">
      {business.email && (
        <a
          href={`mailto:${business.email}`}
          onClick={stop}
          title={`Email: ${business.email}`}
          aria-label={`Email ${business.name}`}
          className={`${iconCls} bg-[#d9532f]`}
        >
          <Mail className="w-3.5 h-3.5" strokeWidth={2.2} />
        </a>
      )}

      {business.phone && (
        <a
          href={`tel:${business.phone.replace(/\s+/g, "")}`}
          onClick={stop}
          title={`Call: ${business.phone}`}
          aria-label={`Call ${business.name}`}
          className={`${iconCls} bg-[#64748b]`}
        >
          <Phone className="w-3 h-3" strokeWidth={2.2} />
        </a>
      )}

      {business.socials.whatsapp && (
        <a
          href={business.socials.whatsapp}
          target="_blank"
          rel="noopener noreferrer"
          onClick={stop}
          title="WhatsApp"
          aria-label={`${business.name} on WhatsApp`}
          className={`${iconCls} bg-[#25d366]`}
        >
          <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 fill-current" aria-hidden="true">
            <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91C21.95 6.45 17.5 2 12.04 2zm5.79 14.12c-.24.67-1.39 1.28-1.93 1.36-.5.08-1.13.11-1.82-.11-.42-.14-.96-.31-1.65-.61-2.9-1.25-4.79-4.17-4.94-4.37-.14-.19-1.18-1.57-1.18-2.99s.74-2.12 1.01-2.41c.26-.29.58-.36.77-.36h.55c.18 0 .42-.07.65.49.24.58.82 2 .89 2.14.07.14.12.31.02.5-.1.19-.14.31-.29.48-.14.17-.3.38-.43.51-.14.14-.29.3-.12.58.17.29.74 1.22 1.6 1.98 1.1.98 2.02 1.28 2.31 1.42.29.14.46.12.63-.07.17-.19.72-.84.91-1.13.19-.29.38-.24.65-.14.26.1 1.68.79 1.97.94.29.14.48.22.55.34.07.12.07.7-.17 1.37z" />
          </svg>
        </a>
      )}

      {business.socials.facebook && (
        <a
          href={business.socials.facebook}
          target="_blank"
          rel="noopener noreferrer"
          onClick={stop}
          title="Facebook"
          aria-label={`${business.name} on Facebook`}
          className={`${iconCls} bg-[#3b5998]`}
        >
          <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 fill-current" aria-hidden="true">
            <path d="M13.5 21v-7.5h2.5l.4-3h-2.9V8.6c0-.9.3-1.5 1.5-1.5h1.6V4.4c-.3 0-1.2-.1-2.3-.1-2.3 0-3.8 1.4-3.8 3.9v2.3H8v3h2.5V21h3z" />
          </svg>
        </a>
      )}

      {business.socials.instagram && (
        <a
          href={business.socials.instagram}
          target="_blank"
          rel="noopener noreferrer"
          onClick={stop}
          title="Instagram"
          aria-label={`${business.name} on Instagram`}
          className={`${iconCls} bg-[#e1306c]`}
        >
          <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 fill-none stroke-current" strokeWidth="2.1" aria-hidden="true">
            <rect x="4" y="4" width="16" height="16" rx="4.5" />
            <circle cx="12" cy="12" r="3.5" />
            <circle cx="17" cy="7" r="0.8" className="fill-current stroke-none" />
          </svg>
        </a>
      )}

      {business.socials.youtube && (
        <a
          href={business.socials.youtube}
          target="_blank"
          rel="noopener noreferrer"
          onClick={stop}
          title="YouTube"
          aria-label={`${business.name} on YouTube`}
          className={`${iconCls} bg-[#dc2626]`}
        >
          <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 fill-current" aria-hidden="true">
            <path d="M21.6 7.2a2.7 2.7 0 0 0-1.9-1.9C18 4.8 12 4.8 12 4.8s-6 0-7.7.5a2.7 2.7 0 0 0-1.9 1.9C2 8.9 2 12 2 12s0 3.1.4 4.8a2.7 2.7 0 0 0 1.9 1.9c1.7.5 7.7.5 7.7.5s6 0 7.7-.5a2.7 2.7 0 0 0 1.9-1.9c.4-1.7.4-4.8.4-4.8s0-3.1-.4-4.8zM10 15.2V8.8l5.2 3.2L10 15.2z" />
          </svg>
        </a>
      )}

      {business.socials.twitter && (
        <a
          href={business.socials.twitter}
          target="_blank"
          rel="noopener noreferrer"
          onClick={stop}
          title="X / Twitter"
          aria-label={`${business.name} on X`}
          className={`${iconCls} bg-[#1da1f2]`}
        >
          <svg viewBox="0 0 24 24" className="w-3 h-3 fill-current" aria-hidden="true">
            <path d="M18.2 3H21l-6.1 7 7.2 9.5h-5.6l-4.4-5.8-5 5.8H4.3l6.5-7.5L3.9 3h5.8l4 5.3L18.2 3zm-1 14.8h1.5L8.9 4.6H7.2l10 13.2z" />
          </svg>
        </a>
      )}

      {business.socials.tiktok && (
        <a
          href={business.socials.tiktok}
          target="_blank"
          rel="noopener noreferrer"
          onClick={stop}
          title="TikTok"
          aria-label={`${business.name} on TikTok`}
          className={`${iconCls} bg-[#111827]`}
        >
          <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 fill-current" aria-hidden="true">
            <path d="M16.5 3c.3 2.1 1.6 3.5 3.7 3.8v2.6a6.4 6.4 0 0 1-3.6-1.1v5.9a5.2 5.2 0 1 1-5.2-5.2c.3 0 .6 0 .9.1v2.7a2.6 2.6 0 1 0 1.7 2.4V3h2.5z" />
          </svg>
        </a>
      )}

      {business.socials.linkedin && (
        <a
          href={business.socials.linkedin}
          target="_blank"
          rel="noopener noreferrer"
          onClick={stop}
          title="LinkedIn"
          aria-label={`${business.name} on LinkedIn`}
          className={`${iconCls} bg-[#0a66c2]`}
        >
          <svg viewBox="0 0 24 24" className="w-3 h-3 fill-current" aria-hidden="true">
            <path d="M6.5 9H3.8v11h2.7V9zM5.1 4.5a1.6 1.6 0 1 0 0 3.2 1.6 1.6 0 0 0 0-3.2zM20.2 13.7c0-3.2-1.7-4.9-4.2-4.9-1.9 0-2.8 1-3.2 1.8V9h-2.7v11h2.7v-6c0-1.6.7-2.6 2.2-2.6 1.4 0 2 1 2 2.6v6h2.7v-6.3z" />
          </svg>
        </a>
      )}

      {business.website && (
        <a
          href={business.website}
          target="_blank"
          rel="noopener noreferrer"
          onClick={stop}
          title={`Website: ${business.website}`}
          aria-label={`Visit ${business.name} website`}
          className={`${iconCls} bg-[#0284c7]`}
        >
          <Globe className="w-3.5 h-3.5" strokeWidth={2.2} />
        </a>
      )}

      {business.googleMapsUrl && (
        <a
          href={business.googleMapsUrl}
          target="_blank"
          rel="noopener noreferrer"
          onClick={stop}
          title="Open on Google Maps"
          aria-label={`View ${business.name} on Google Maps`}
          className={`${iconCls} bg-[#16a34a]`}
        >
          <MapPin className="w-3.5 h-3.5" strokeWidth={2.2} />
        </a>
      )}

      {business.tripadvisorUrl && (
        <a
          href={business.tripadvisorUrl}
          target="_blank"
          rel="noopener noreferrer"
          onClick={stop}
          title="Open on Tripadvisor"
          aria-label={`View ${business.name} on Tripadvisor`}
          className={`${iconCls} bg-[#00aa6c]`}
        >
          <span className="text-[10px] font-bold leading-none">TA</span>
        </a>
      )}
    </div>
  );
}
