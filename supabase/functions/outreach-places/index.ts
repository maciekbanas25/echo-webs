// Google Places search for the outreach board (/admin/outreach).
// The Google key never reaches the browser: it lives in the function secret
// GOOGLE_PLACES_API_KEY. Callers must be signed in with the admin or
// moderator role. Monthly cap: OUTREACH_PLACES_CAP (default 1000), counted
// atomically in public.outreach_places_usage.
//   POST { action: "status" }  -> { google, used, cap }
//   POST { action: "search", textQuery, pageToken?, lat?, lng?, radius? } -> Google's JSON
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.38.4";

const ALLOWED_ORIGINS = ["https://echowebs.co.uk", "https://www.echowebs.co.uk"];
const FIELD_MASK = [
  "places.id",
  "places.displayName",
  "places.formattedAddress",
  "places.location",
  "places.primaryType",
  "places.businessStatus",
  "places.googleMapsUri",
  "places.nationalPhoneNumber",
  "places.internationalPhoneNumber",
  "places.websiteUri",
  "places.rating",
  "places.userRatingCount",
  "nextPageToken",
].join(",");

function cors(req: Request): Record<string, string> {
  const origin = req.headers.get("origin") ?? "";
  const ok = ALLOWED_ORIGINS.includes(origin) || /^http:\/\/localhost:\d+$/.test(origin);
  return {
    "Access-Control-Allow-Origin": ok ? origin : ALLOWED_ORIGINS[0],
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    Vary: "Origin",
  };
}

const month = () => new Date().toISOString().slice(0, 7);

Deno.serve(async (req) => {
  const headers = { ...cors(req), "Content-Type": "application/json", "Cache-Control": "no-store" };
  const reply = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers });
  if (req.method === "OPTIONS") return new Response(null, { headers });
  if (req.method !== "POST") return reply(405, { error: "Method not allowed" });

  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

  // Who is calling, and may they use outreach?
  const token = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!token) return reply(401, { error: "Please sign in again." });
  const { data: userData, error: userErr } = await admin.auth.getUser(token);
  if (userErr || !userData?.user) return reply(401, { error: "Please sign in again." });
  const { data: allowed, error: roleErr } = await admin.rpc("has_outreach_access", { _user_id: userData.user.id });
  if (roleErr) return reply(500, { error: "Couldn't check access." });
  if (allowed !== true) return reply(403, { error: "No outreach access on this account." });

  const apiKey = Deno.env.get("GOOGLE_PLACES_API_KEY") ?? "";
  const capRaw = Number(Deno.env.get("OUTREACH_PLACES_CAP") ?? "1000");
  const cap = Number.isFinite(capRaw) && capRaw >= 0 ? Math.floor(capRaw) : 1000;

  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") return reply(400, { error: "Bad request" });

  if (body.action === "status") {
    const { data } = await admin.from("outreach_places_usage").select("count").eq("month", month()).maybeSingle();
    return reply(200, { google: apiKey.length > 0, used: data?.count ?? 0, cap });
  }

  if (body.action !== "search") return reply(400, { error: "Bad request" });
  if (!apiKey) return reply(503, { error: "Google search isn't set up yet. Use OpenStreetMap for now." });

  const { textQuery, pageToken, lat, lng, radius } = body as Record<string, unknown>;
  if (typeof textQuery !== "string" || !textQuery.trim() || textQuery.length > 200) {
    return reply(400, { error: "Bad search" });
  }
  const payload: Record<string, unknown> = { textQuery, pageSize: 20, regionCode: "GB" };
  if (pageToken !== undefined) {
    if (typeof pageToken !== "string" || pageToken.length > 2000) return reply(400, { error: "Bad search" });
    payload.pageToken = pageToken;
  }
  if (
    typeof lat === "number" && typeof lng === "number" && typeof radius === "number" &&
    [lat, lng, radius].every(Number.isFinite) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180
  ) {
    payload.locationBias = {
      circle: { center: { latitude: lat, longitude: lng }, radius: Math.min(Math.max(radius, 100), 50000) },
    };
  }

  const { data: taken, error: capErr } = await admin.rpc("outreach_take_places_call", { p_month: month(), p_cap: cap });
  if (capErr) return reply(500, { error: "Couldn't check the monthly limit." });
  if (taken === null) {
    return reply(429, {
      error: `Monthly limit of ${cap} Google searches reached. It resets on the 1st; use OpenStreetMap until then.`,
    });
  }

  try {
    const g = await fetch("https://places.googleapis.com/v1/places:searchText", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Goog-Api-Key": apiKey, "X-Goog-FieldMask": FIELD_MASK },
      body: JSON.stringify(payload),
    });
    const text = await g.text();
    if (!g.ok) {
      console.error("places error", g.status, text.slice(0, 500));
      return reply(502, { error: "Google search failed. Check the key has Places API (New) enabled." });
    }
    return new Response(text, { status: 200, headers });
  } catch (e) {
    console.error("places fetch failed", e);
    return reply(502, { error: "Couldn't reach Google. Try again in a minute." });
  }
});
