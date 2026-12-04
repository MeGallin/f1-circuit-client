import { useState } from "react";
import { countryFlagAssets } from "./countryFlags";
import "../design-system/country-flag.css";

// Known countries use the same bundled images; unknown countries stay explicit.
const COUNTRY_CODES = {
  australia: "AU",
  belgium: "BE",
  azerbaijan: "AZ",
  bahrain: "BH",
  qatar: "QA",
  uae: "AE",
  southkorea: "KR",
  argentina: "AR",
  australian: "AU",
  austria: "AT",
  austrian: "AT",
  belgian: "BE",
  brazil: "BR",
  brazilian: "BR",
  britain: "GB",
  british: "GB",
  canada: "CA",
  canadian: "CA",
  chile: "CL",
  chilean: "CL",
  china: "CN",
  chinese: "CN",
  colombia: "CO",
  colombian: "CO",
  czechia: "CZ",
  czech: "CZ",
  danish: "DK",
  denmark: "DK",
  dutch: "NL",
  estonian: "EE",
  finland: "FI",
  finnish: "FI",
  france: "FR",
  french: "FR",
  germany: "DE",
  german: "DE",
  greatbritain: "GB",
  uk: "GB",
  hungarian: "HU",
  hungary: "HU",
  india: "IN",
  indian: "IN",
  indonesia: "ID",
  indonesian: "ID",
  ireland: "IE",
  irish: "IE",
  italy: "IT",
  italian: "IT",
  japan: "JP",
  japanese: "JP",
  malaysia: "MY",
  malaysian: "MY",
  mexico: "MX",
  mexican: "MX",
  monaco: "MC",
  monegasque: "MC",
  netherlands: "NL",
  newzealand: "NZ",
  newzealander: "NZ",
  norwegian: "NO",
  poland: "PL",
  polish: "PL",
  portugal: "PT",
  portuguese: "PT",
  romania: "RO",
  romanian: "RO",
  russia: "RU",
  russian: "RU",
  saudiarabia: "SA",
  saudiarabian: "SA",
  serbia: "RS",
  serbian: "RS",
  singapore: "SG",
  singaporean: "SG",
  slovakia: "SK",
  slovakian: "SK",
  southafrica: "ZA",
  southafrican: "ZA",
  spain: "ES",
  spanish: "ES",
  sweden: "SE",
  swedish: "SE",
  switzerland: "CH",
  swiss: "CH",
  thailand: "TH",
  thai: "TH",
  turkey: "TR",
  turkish: "TR",
  unitedarabemirates: "AE",
  unitedkingdom: "GB",
  uruguay: "UY",
  uruguayan: "UY",
  usa: "US",
  us: "US",
  unitedstates: "US",
  american: "US",
  venezuela: "VE",
  venezuelan: "VE",
};

function normalizeCountry(value) {
  return String(value || "")
    .trim()
    .toLowerCase()
    .replace(/[.'’`-]/g, "")
    .replace(/\s+/g, "");
}

export function countryCode(value) {
  const normalized = normalizeCountry(value);
  if (normalized === "uk") return "GB";
  if (/^[a-z]{2}$/.test(normalized)) return normalized.toUpperCase();
  return COUNTRY_CODES[normalized] || null;
}

export function countryFlagEmoji(value) {
  const code = countryCode(value);
  if (!code) return null;
  return [...code]
    .map((letter) => String.fromCodePoint(127397 + letter.charCodeAt(0)))
    .join("");
}

export function layoutApplicability(layout, year) {
  if (!layout) return "unknown";
  const targetYear = Number(year);
  if (!Number.isInteger(targetYear)) return "unknown";
  const from = layout.validFrom
    ? Number(String(layout.validFrom).slice(0, 4))
    : -Infinity;
  const to = layout.validTo
    ? Number(String(layout.validTo).slice(0, 4))
    : Infinity;
  return targetYear >= from && targetYear <= to
    ? "verified"
    : "historical-fallback";
}

export function layoutApplicabilityLabel(value) {
  if (value === "verified") return "Layout applies to this event year.";
  if (value === "historical-fallback")
    return "Historical layout shown; the exact event-year layout was not supplied.";
  return "Layout applicability is not supplied.";
}

export function selectLayout(layouts, year) {
  if (!Array.isArray(layouts) || !layouts.length) return null;
  const targetYear = Number(year);
  const inRange = layouts.filter(
    (layout) => layoutApplicability(layout, targetYear) === "verified",
  );
  const selected = (inRange.length ? inRange : layouts).find(
    (layout) => layout?.assetUrl,
  );
  return selected
    ? { ...selected, applicability: layoutApplicability(selected, targetYear) }
    : null;
}

export function countryForCircuit(event, profileData, snapshotId) {
  const circuit = event?.circuit;
  if (circuit?.country) return circuit.country;
  return circuit?.id &&
    profileData?.profile?.id === circuit.id &&
    ["complete", "partial"].includes(profileData?.meta?.coverage) &&
    (!snapshotId || profileData?.meta?.snapshotId === snapshotId)
    ? profileData.profile.country
    : null;
}

export function CountryFlag({
  country,
  label = "Country",
  className = "",
  showFallback = false,
  image = true,
  size = "default",
}) {
  const [failed, setFailed] = useState(null);
  const name = String(country || "").trim();
  const code = countryCode(country);
  const classes =
    `country-flag${size === "compact" ? " country-flag--compact" : ""} ${className}`.trim();
  if (!name && !showFallback) return null;
  if (!name)
    return (
      <span
        className={`${classes} country-flag--missing`}
        aria-label={`${label} not supplied`}
      >
        Flag not supplied
      </span>
    );
  if (!code)
    return (
      <span
        className={`${classes} country-flag--fallback`}
        aria-label={`${label}: ${name}`}
      >
        {name}
      </span>
    );
  if (image) {
    const src = countryFlagAssets[code];
    return src && failed !== src ? (
      <img
        className={`${classes} country-flag--image`}
        src={src}
        alt={`${name} flag`}
        onError={() => setFailed(src)}
      />
    ) : (
      <span className={`${classes} country-flag--fallback`}>{name}</span>
    );
  }
  return (
    <span
      className={classes}
      role="img"
      aria-label={`${name} flag`}
      title={name}
    >
      {code}
    </span>
  );
}

function safeAssetUrl(value) {
  if (typeof value !== "string" || !/^https?:\/\//i.test(value)) return null;
  try {
    return new URL(value).toString();
  } catch {
    return null;
  }
}

export function CircuitSilhouette({
  layout,
  assetUrl,
  circuitName = "Circuit",
  country,
  size = "default",
  theme = "auto",
  applicability,
  attribution,
  licence,
  fallback = "hidden",
  showFallback = false,
  fallbackLabel,
  compactLabel = false,
  className = "",
}) {
  const [failed, setFailed] = useState(false);
  const source = safeAssetUrl(assetUrl || layout?.assetUrl);
  const classes =
    `circuit-silhouette circuit-silhouette--${size} circuit-silhouette--theme-${theme} ${className}`.trim();
  const effectiveFallback = showFallback ? "message" : fallback;
  if (!source || failed)
    return effectiveFallback === "message" ? (
      <div
        className={`${classes} circuit-silhouette--fallback`}
        role="img"
        aria-label={`${circuitName} track layout ${failed ? "unavailable" : "not supplied"}`}
      >
        {fallbackLabel ||
          (failed ? "Track layout unavailable" : "Track layout not supplied")}
      </div>
    ) : null;
  const sourceAttribution = attribution || layout?.attribution;
  const sourceLicence = licence || layout?.licence;
  const evidenceId = layout?.evidenceId;
  const layoutStatus = applicability || layout?.applicability;
  const name = `${circuitName}${country ? `, ${country}` : ""}`;
  return (
    <figure className={classes}>
      <img
        src={source}
        alt={`${name} track layout`}
        // F1DB white-outline SVGs use a 500x500 canvas (including Lusail).
        // The same square box reserves space when a source omits dimensions;
        // shared width/max-height/object-fit CSS owns the rendered size.
        width={500}
        height={500}
        onError={() => setFailed(true)}
      />
      {layoutStatus && (
        <p className="circuit-silhouette-applicability">
          {compactLabel
            ? layoutStatus === "verified"
              ? "Verified layout"
              : layoutStatus === "historical-fallback"
                ? "Historical layout"
                : "Applicability unknown"
            : layoutApplicabilityLabel(layoutStatus)}
        </p>
      )}
      {(sourceAttribution ||
        sourceLicence ||
        evidenceId ||
        (compactLabel && layoutStatus)) && (
        <>
          <figcaption className="sr-only">
            Source: {sourceAttribution || "Layout source supplied"}
            {sourceLicence ? ` · Licence: ${sourceLicence}` : ""}
          </figcaption>
          <details className="circuit-silhouette-source">
            <summary>Layout source</summary>
            {compactLabel && layoutStatus && (
              <p>{layoutApplicabilityLabel(layoutStatus)}</p>
            )}
            <p>
              {sourceAttribution || "Layout source supplied"}
              {sourceLicence ? ` · ${sourceLicence}` : ""}
            </p>
            {evidenceId && (
              <a href={`/evidence/${encodeURIComponent(evidenceId)}`}>
                View layout evidence
              </a>
            )}
          </details>
        </>
      )}
    </figure>
  );
}
