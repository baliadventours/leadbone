import { useState } from "react";
import {
  Check,
  Copy,
  ExternalLink,
  Globe,
  Loader2,
  Mail,
  MapPin,
  Phone,
  RefreshCw,
  Star,
  X,
} from "lucide-react";
import type { BusinessRecord, SocialLinks } from "../types.ts";
import { ChannelIcons } from "./ChannelIcons.tsx";

interface BusinessDrawerProps {
  business: BusinessRecord | null;
  onClose: () => void;
  onUpdateBusiness: (updated: BusinessRecord) => void;
  onNotify: (msg: string) => void;
}

export function BusinessDrawer({
  business,
  onClose,
  onUpdateBusiness,
  onNotify,
}: BusinessDrawerProps) {
  const [enriching, setEnriching] = useState(false);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  if (!business) return null;

  const copy = (value: string, field: string) => {
    navigator.clipboard?.writeText(value).catch(() => {});
    setCopiedField(field);
    onNotify(`Copied ${field}`);
    window.setTimeout(() => {
      setCopiedField((prev) => (prev === field ? null : prev));
    }, 1500);
  };

  const handleEnrich = async () => {
    if (!business.website) return;
    setEnriching(true);
    try {
      const res = await fetch("/api/enrich", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ website: business.website }),
      });
      const payload = await res.json();
      if (!res.ok) {
        onNotify(payload.error || "Could not fetch website details");
        return;
      }

      const emailSet = new Set<string>();
      if (business.email) emailSet.add(business.email.toLowerCase());
      for (const e of business.extraEmails) emailSet.add(e.toLowerCase());
      if (Array.isArray(payload.emails)) {
        for (const e of payload.emails) {
          if (typeof e === "string") emailSet.add(e.toLowerCase());
        }
      }
      const mergedEmails = Array.from(emailSet);
      const mergedSocials: SocialLinks = { ...business.socials };
      if (payload.socials && typeof payload.socials === "object") {
        for (const [k, v] of Object.entries(payload.socials)) {
          const key = k as keyof SocialLinks;
          if (!mergedSocials[key] && typeof v === "string" && v) {
            mergedSocials[key] = v;
          }
        }
      }

      const updated: BusinessRecord = {
        ...business,
        email: mergedEmails[0] ?? "",
        extraEmails: mergedEmails.slice(1),
        phone:
          business.phone ||
          (Array.isArray(payload.phones) && payload.phones[0] ? payload.phones[0] : ""),
        socials: mergedSocials,
        enriched: Boolean(payload.reached),
        enrichedAt: payload.enrichedAt,
      };
      onUpdateBusiness(updated);
      onNotify(
        payload.reached
          ? "Website contact info refreshed"
          : "Website did not respond to contact scan"
      );
    } catch {
      onNotify("Network error while scanning website");
    } finally {
      setEnriching(false);
    }
  };

  const allEmails = [business.email, ...business.extraEmails].filter(Boolean);
  const socialEntries = Object.entries(business.socials).filter(([, url]) => Boolean(url)) as Array<
    [string, string]
  >;

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label={business.name}>
      <div
        className="fixed inset-0 bg-slate-900/35 backdrop-blur-[1px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside className="relative w-full max-w-md bg-white h-full shadow-2xl flex flex-col overflow-hidden">
        <div className="px-6 py-5 border-b border-slate-100 flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h2 className="font-display text-lg font-bold text-slate-900 leading-snug">
              {business.name}
            </h2>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500 tabular-nums">
              <span>{business.category}</span>
              {business.rating !== null && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 text-slate-700 font-medium">
                    <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                    {business.rating.toFixed(1)}
                    {business.reviewCount !== null && (
                      <span className="text-slate-400 font-normal">
                        ({business.reviewCount} reviews)
                      </span>
                    )}
                  </span>
                </>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close details"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
          {business.notes && (
            <p className="text-sm text-slate-600 leading-relaxed">{business.notes}</p>
          )}

          {/* Contact details */}
          <div className="space-y-3">
            <h3 className="text-xs font-semibold text-slate-400">Contact details</h3>

            {business.address && (
              <div className="flex items-start gap-3 text-sm">
                <MapPin className="w-4 h-4 text-slate-400 mt-0.5 shrink-0" />
                <span className="text-slate-700">{business.address}</span>
              </div>
            )}

            <div className="flex items-center justify-between gap-2 text-sm">
              <div className="flex items-center gap-3 min-w-0">
                <Phone className="w-4 h-4 text-slate-400 shrink-0" />
                {business.phone ? (
                  <a
                    href={`tel:${business.phone.replace(/\s+/g, "")}`}
                    className="font-mono text-[13px] text-slate-800 hover:text-sky-700 tabular-nums truncate"
                  >
                    {business.phone}
                  </a>
                ) : (
                  <span className="text-slate-400 text-xs">Not listed</span>
                )}
              </div>
              {business.phone && (
                <button
                  type="button"
                  onClick={() => copy(business.phone, "phone")}
                  className="text-xs text-slate-500 hover:text-slate-900 inline-flex items-center gap-1 shrink-0"
                >
                  {copiedField === "phone" ? (
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span>Copy</span>
                </button>
              )}
            </div>

            {allEmails.length > 0 ? (
              allEmails.map((email) => (
                <div key={email} className="flex items-center justify-between gap-2 text-sm">
                  <div className="flex items-center gap-3 min-w-0">
                    <Mail className="w-4 h-4 text-slate-400 shrink-0" />
                    <a
                      href={`mailto:${email}`}
                      className="text-slate-800 hover:text-sky-700 truncate"
                    >
                      {email}
                    </a>
                  </div>
                  <button
                    type="button"
                    onClick={() => copy(email, "email")}
                    className="text-xs text-slate-500 hover:text-slate-900 inline-flex items-center gap-1 shrink-0"
                  >
                    {copiedField === "email" ? (
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    <span>Copy</span>
                  </button>
                </div>
              ))
            ) : (
              <div className="flex items-center gap-3 text-sm">
                <Mail className="w-4 h-4 text-slate-400 shrink-0" />
                <span className="text-slate-400 text-xs">No public email found</span>
              </div>
            )}

            <div className="flex items-center gap-3 text-sm">
              <Globe className="w-4 h-4 text-slate-400 shrink-0" />
              {business.website ? (
                <a
                  href={business.website}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-sky-700 hover:underline truncate inline-flex items-center gap-1"
                >
                  <span className="truncate">{business.website}</span>
                  <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                </a>
              ) : (
                <span className="text-slate-400 text-xs">No website listed</span>
              )}
            </div>
          </div>

          {/* Directory links */}
          <div className="pt-4 border-t border-slate-100 space-y-3">
            <h3 className="text-xs font-semibold text-slate-400">Listings</h3>
            <div className="flex flex-wrap gap-2">
              {business.googleMapsUrl && (
                <a
                  href={business.googleMapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="h-9 px-3.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-sm font-medium text-slate-800 inline-flex items-center gap-2 transition-colors"
                >
                  <MapPin className="w-4 h-4 text-emerald-600" />
                  <span>Google Maps</span>
                  <ExternalLink className="w-3.5 h-3.5 text-slate-400" />
                </a>
              )}
              {business.tripadvisorUrl && (
                <a
                  href={business.tripadvisorUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="h-9 px-3.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-sm font-medium text-slate-800 inline-flex items-center gap-2 transition-colors"
                >
                  <span className="w-4 h-4 rounded-full bg-[#00aa6c] text-white text-[9px] font-bold inline-flex items-center justify-center">
                    TA
                  </span>
                  <span>Tripadvisor</span>
                  <ExternalLink className="w-3.5 h-3.5 text-slate-400" />
                </a>
              )}
              {!business.googleMapsUrl && !business.tripadvisorUrl && (
                <span className="text-xs text-slate-400">No direct listing link returned.</span>
              )}
            </div>
          </div>

          {/* Social channels */}
          <div className="pt-4 border-t border-slate-100 space-y-3">
            <h3 className="text-xs font-semibold text-slate-400">Channels &amp; socials</h3>
            <ChannelIcons business={business} onStopPropagation={false} />
            {socialEntries.length > 0 && (
              <div className="space-y-1.5 pt-1">
                {socialEntries.map(([network, url]) => (
                  <a
                    key={network}
                    href={url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-between gap-2 text-xs text-slate-600 hover:text-sky-700 py-1 border-b border-slate-50 last:border-b-0"
                  >
                    <span className="capitalize font-medium text-slate-700">{network}</span>
                    <span className="truncate max-w-[240px]">{url.replace(/^https?:\/\/(www\.)?/, "")}</span>
                  </a>
                ))}
              </div>
            )}
          </div>

          {/* Grounded review snippets */}
          {business.reviewSnippets.length > 0 && (
            <div className="pt-4 border-t border-slate-100 space-y-2.5">
              <h3 className="text-xs font-semibold text-slate-400">Review highlights</h3>
              <div className="space-y-2">
                {business.reviewSnippets.map((snippet, idx) => (
                  <p
                    key={idx}
                    className="text-xs text-slate-600 leading-relaxed bg-slate-50 rounded-lg p-3"
                  >
                    “{snippet}”
                  </p>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer actions */}
        <div className="px-6 py-4 border-t border-slate-100 bg-slate-50/70 flex items-center justify-between gap-3">
          {business.website ? (
            <button
              type="button"
              onClick={handleEnrich}
              disabled={enriching}
              className="h-9 px-3.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-xs font-medium inline-flex items-center gap-2 transition-colors disabled:opacity-60"
            >
              {enriching ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <RefreshCw className="w-3.5 h-3.5" />
              )}
              <span>Scan website for contacts</span>
            </button>
          ) : (
            <span className="text-xs text-slate-400">No website to scan</span>
          )}
          <button
            type="button"
            onClick={() => {
              const lines = [
                business.name,
                business.phone && `Phone: ${business.phone}`,
                business.email && `Email: ${business.email}`,
                business.website && `Website: ${business.website}`,
                business.address && `Address: ${business.address}`,
              ].filter(Boolean);
              copy(lines.join("\n"), "contact card");
            }}
            className="h-9 px-4 rounded-lg bg-[#1d89c7] hover:bg-[#1674ac] text-white text-xs font-medium transition-colors"
          >
            Copy contact
          </button>
        </div>
      </aside>
    </div>
  );
}
