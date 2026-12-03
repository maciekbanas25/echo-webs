import { supabase } from "@/integrations/supabase/client";
// Free, no-key client finder using OpenStreetMap:
//  - Nominatim for geocoding a town -> lat/lon
//  - Overpass API for local businesses by category within a radius
// Both are public OSM services with CORS enabled. Be polite: low volume, one
// geocode + one Overpass query per search. Data is OSM (ODbL) and incomplete —
// results are leads to verify, not a guarantee.

export interface FinderGroup {
  label: string;
  industry: string; // maps to our INDUSTRIES
  selectors: string[]; // Overpass tag filters, e.g. '"amenity"="cafe"'
  googleQuery: string; // text-search phrase for Google Places
}

export const FINDER_GROUPS: FinderGroup[] = [
  { label: "Cafes", industry: "Cafe", selectors: ['"amenity"="cafe"'], googleQuery: "cafes" },
  { label: "Restaurants & takeaways", industry: "Restaurant", selectors: ['"amenity"="restaurant"', '"amenity"="fast_food"'], googleQuery: "restaurants and takeaways" },
  { label: "Barbers & hairdressers", industry: "Barber", selectors: ['"shop"="hairdresser"', '"shop"="barber"'], googleQuery: "barbers and hairdressers" },
  { label: "Beauty & nails", industry: "Beauty", selectors: ['"shop"="beauty"', '"shop"="nails"', '"leisure"="spa"'], googleQuery: "beauty salons and nail bars" },
  { label: "Gyms & fitness", industry: "Gym", selectors: ['"leisure"="fitness_centre"', '"leisure"="sports_centre"'], googleQuery: "gyms and fitness studios" },
  { label: "Photographers", industry: "Photographer", selectors: ['"shop"="photo"', '"craft"="photographer"'], googleQuery: "photographers" },
  { label: "Car services & detailing", industry: "Car detailer", selectors: ['"shop"="car_repair"', '"amenity"="car_wash"', '"shop"="car"'], googleQuery: "car valeting and detailing" },
  { label: "Tradesmen (builders, plumbers…)", industry: "Tradesman", selectors: ['"craft"="plumber"', '"craft"="electrician"', '"craft"="carpenter"', '"craft"="builder"', '"craft"="painter"', '"craft"="roofer"'], googleQuery: "builders plumbers and electricians" },
  { label: "Florists", industry: "Retail", selectors: ['"shop"="florist"'], googleQuery: "florists" },
];

export interface FoundBusiness {
  id: string;
  name: string;
  industry: string;
  hasWebsite: boolean;
  website?: string;
  phone?: string;
  address?: string;
  rating?: number;
  ratingCount?: number;
  placeId?: string;
  primaryType?: string;
  businessStatus?: string;
  googleMapsUrl?: string;
  lat?: number;
  lng?: number;
}

interface GeoResult {
  lat: number;
  lon: number;
  display: string;
}

export async function geocode(place: string): Promise<GeoResult> {
  const url =
    "https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=gb&accept-language=en-GB&q=" +
    encodeURIComponent(place);
  const res = await fetch(url, { headers: { Accept: "application/json" } });
  if (!res.ok) throw new Error(`Couldn't look up "${place}" (geocoding failed).`);
  const data = (await res.json()) as Array<{ lat: string; lon: string; display_name: string }>;
  if (!data.length) throw new Error(`No location found for "${place}". Try adding the county or postcode.`);
  return { lat: parseFloat(data[0].lat), lon: parseFloat(data[0].lon), display: data[0].display_name };
}

function classify(tags: Record<string, string>): string {
  const { amenity: a, shop: s, craft: c, leisure: l } = tags;
  if (a === "cafe") return "Cafe";
  if (a === "restaurant" || a === "fast_food") return "Restaurant";
  if (s === "hairdresser" || s === "barber") return "Barber";
  if (s === "beauty" || s === "nails" || l === "spa") return "Beauty";
  if (l === "fitness_centre" || l === "sports_centre") return "Gym";
  if (s === "photo" || c === "photographer") return "Photographer";
  if (s === "car_repair" || a === "car_wash" || s === "car") return "Car detailer";
  if (s === "florist") return "Retail";
  if (c) return "Tradesman";
  return "Other";
}

function buildAddress(tags: Record<string, string>): string {
  const street = [tags["addr:housenumber"], tags["addr:street"]].filter(Boolean).join(" ");
  return [street, tags["addr:postcode"]].filter(Boolean).join(", ");
}

interface OverpassElement {
  type: string;
  id: number;
  tags?: Record<string, string>;
}

// The free Overpass servers get overloaded (504/429). Try several mirrors, twice,
// so a transient busy moment doesn't surface as a hard failure.
const OVERPASS_ENDPOINTS = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
  "https://overpass.private.coffee/api/interpreter",
];

async function runOverpass(query: string): Promise<OverpassElement[]> {
  let lastErr = "no response";
  for (let pass = 0; pass < 2; pass++) {
    for (const url of OVERPASS_ENDPOINTS) {
      try {
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), 40000);
        const res = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: "data=" + encodeURIComponent(query),
          signal: ctrl.signal,
        });
        clearTimeout(timer);
        if (res.status === 429 || res.status === 503 || res.status === 504) {
          lastErr = `busy (${res.status})`;
          continue;
        }
        if (!res.ok) {
          lastErr = `HTTP ${res.status}`;
          continue;
        }
        const data = (await res.json()) as { elements?: OverpassElement[]; remark?: string };
        if (Array.isArray(data.elements)) return data.elements;
        lastErr = data.remark || "empty response";
      } catch (e) {
        lastErr = (e as Error).name === "AbortError" ? "timed out" : (e as Error).message;
      }
    }
    if (pass === 0) await new Promise((r) => setTimeout(r, 2500));
  }
  throw new Error(
    `OpenStreetMap's free servers are overloaded right now (${lastErr}). Wait ~30s and try again, or narrow the search — fewer trades or a smaller radius.`
  );
}

export async function findBusinesses(
  lat: number,
  lon: number,
  radiusMeters: number,
  selectors: string[]
): Promise<FoundBusiness[]> {
  if (selectors.length === 0) return [];
  const parts = selectors.map((sel) => `nwr[${sel}](around:${radiusMeters},${lat},${lon});`).join("");
  const query = `[out:json][timeout:30];(${parts});out tags center 300;`;

  const elements = await runOverpass(query);

  const seen = new Set<string>();
  const out: FoundBusiness[] = [];
  for (const el of elements) {
    const tags = el.tags;
    if (!tags || !tags.name) continue;
    const key = tags.name.toLowerCase().trim();
    if (seen.has(key)) continue;
    seen.add(key);

    const website = tags.website || tags["contact:website"] || tags.url;
    const phone = tags.phone || tags["contact:phone"] || tags["contact:mobile"];
    out.push({
      id: `${el.type}/${el.id}`,
      name: tags.name,
      industry: classify(tags),
      hasWebsite: !!website,
      website,
      phone,
      address: buildAddress(tags) || undefined,
    });
  }
  // Leads first (no website), then alphabetical.
  out.sort((a, b) => Number(a.hasWebsite) - Number(b.hasWebsite) || a.name.localeCompare(b.name));
  return out;
}

/* ---- Google Places (New) source — reliable website/phone/address. ----
   Calls go through the local launcher server (/api/places) which holds the key. */

interface GooglePlace {
  id?: string;
  displayName?: { text?: string };
  formattedAddress?: string;
  nationalPhoneNumber?: string;
  internationalPhoneNumber?: string;
  websiteUri?: string;
  location?: { latitude?: number; longitude?: number };
  primaryType?: string;
  businessStatus?: string;
  googleMapsUri?: string;
  rating?: number;
  userRatingCount?: number;
}

export interface GoogleStatus {
  google: boolean;
  used: number;
  cap: number;
}

/** Whether Google search is set up on the server + this month's usage. */
export async function getGoogleStatus(): Promise<GoogleStatus> {
  const { data, error } = await supabase.functions.invoke("outreach-places", { body: { action: "status" } });
  if (error || !data) return { google: false, used: 0, cap: 0 };
  const d = data as { google?: boolean; used?: number; cap?: number };
  return { google: !!d.google, used: d.used ?? 0, cap: d.cap ?? 0 };
}

/** The function's JSON error, if any (invoke() hides it behind a generic message). */
async function invokeError(error: unknown): Promise<string> {
  const ctx = (error as { context?: Response })?.context;
  if (ctx && typeof ctx.json === "function") {
    const body = (await ctx.json().catch(() => null)) as { error?: unknown } | null;
    const e = body?.error;
    if (typeof e === "string") return e;
    if (e && typeof (e as { message?: unknown }).message === "string") return (e as { message: string }).message;
  }
  return "Google search failed. Try again, or switch to OpenStreetMap.";
}

export async function findBusinessesGoogle(
  town: string,
  selected: FinderGroup[],
  near?: { lat: number; lng: number; radius: number }
): Promise<FoundBusiness[]> {
  const seen = new Set<string>();
  const out: FoundBusiness[] = [];

  for (const g of selected) {
    let pageToken: string | undefined;
    for (let page = 0; page < 3; page++) {
      const { data: raw, error } = await supabase.functions.invoke("outreach-places", {
        body: { action: "search", textQuery: `${g.googleQuery} in ${town}`, pageToken, ...(near ?? {}) },
      });
      if (error) throw new Error(await invokeError(error));
      const data = (raw ?? {}) as { places?: GooglePlace[]; nextPageToken?: string };
      for (const pl of data.places ?? []) {
        const name = pl.displayName?.text;
        if (!name) continue;
        // Closed businesses are never leads.
        if (pl.businessStatus && pl.businessStatus !== "OPERATIONAL") continue;
        const key = name.toLowerCase().trim();
        if (seen.has(key)) continue;
        seen.add(key);
        out.push({
          id: pl.id || `${g.industry}-${key}`,
          name,
          industry: g.industry,
          hasWebsite: !!pl.websiteUri,
          website: pl.websiteUri,
          phone: pl.nationalPhoneNumber || pl.internationalPhoneNumber,
          address: pl.formattedAddress,
          rating: pl.rating,
          ratingCount: pl.userRatingCount,
          placeId: pl.id,
          primaryType: pl.primaryType,
          businessStatus: pl.businessStatus,
          googleMapsUrl: pl.googleMapsUri,
          lat: pl.location?.latitude,
          lng: pl.location?.longitude,
        });
      }
      pageToken = data.nextPageToken;
      if (!pageToken) break;
    }
  }

  out.sort((a, b) => Number(a.hasWebsite) - Number(b.hasWebsite) || a.name.localeCompare(b.name));
  return out;
}
