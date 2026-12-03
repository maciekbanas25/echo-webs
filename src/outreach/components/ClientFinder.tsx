import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  FINDER_GROUPS,
  findBusinesses,
  findBusinessesGoogle,
  geocode,
  getGoogleStatus,
  type FoundBusiness,
} from "@/outreach/lib/finder";
import type { NewProspect } from "@/outreach/hooks/useProspects";
import { todayISO } from "@/outreach/lib/format";
import { IconSearch, IconX } from "./icons";

type Source = "google" | "osm";

interface Props {
  open: boolean;
  existingNames: Set<string>;
  onClose: () => void;
  onAddMany: (items: NewProspect[]) => void;
}

const RADII = [
  { label: "1 km", m: 1000 },
  { label: "3 km", m: 3000 },
  { label: "5 km", m: 5000 },
  { label: "10 km", m: 10000 },
];

export default function ClientFinder({ open, existingNames, onClose, onAddMany }: Props) {
  const [town, setTown] = useState("");
  const [radius, setRadius] = useState(3000);
  const [groups, setGroups] = useState<Set<string>>(
    () => new Set(["Cafes", "Restaurants & takeaways", "Barbers & hairdressers"])
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [results, setResults] = useState<FoundBusiness[] | null>(null);
  const [onlyNoSite, setOnlyNoSite] = useState(true);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [source, setSource] = useState<Source>("osm");
  const [googleReady, setGoogleReady] = useState(false);
  const [usage, setUsage] = useState<{ used: number; cap: number } | null>(null);

  // When opened, check whether a Google key is configured and prefer it.
  useEffect(() => {
    if (!open) return;
    getGoogleStatus().then((s) => {
      setGoogleReady(s.google);
      setSource(s.google ? "google" : "osm");
      setUsage({ used: s.used, cap: s.cap });
    });
  }, [open]);

  function toggleGroup(label: string) {
    setGroups((prev) => {
      const next = new Set(prev);
      if (next.has(label)) next.delete(label);
      else next.add(label);
      return next;
    });
  }

  const visible = useMemo(() => {
    if (!results) return [];
    return onlyNoSite ? results.filter((r) => !r.hasWebsite) : results;
  }, [results, onlyNoSite]);

  const noSiteCount = results ? results.filter((r) => !r.hasWebsite).length : 0;

  async function search() {
    if (!town.trim() || groups.size === 0) return;
    setLoading(true);
    setError(null);
    setResults(null);
    setPicked(new Set());
    try {
      const selected = FINDER_GROUPS.filter((g) => groups.has(g.label));
      let found: FoundBusiness[];
      if (source === "google") {
        found = await findBusinessesGoogle(town.trim(), selected);
      } else {
        const geo = await geocode(town.trim());
        found = await findBusinesses(geo.lat, geo.lon, radius, selected.flatMap((g) => g.selectors));
      }
      setResults(found);
      // Pre-tick the strong leads (no website) that aren't already in the pipeline.
      const pre = new Set(
        found.filter((r) => !r.hasWebsite && !existingNames.has(r.name.toLowerCase().trim())).map((r) => r.id)
      );
      setPicked(pre);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
      // Refresh the monthly usage counter after a search.
      getGoogleStatus().then((s) => setUsage({ used: s.used, cap: s.cap }));
    }
  }

  function togglePick(id: string) {
    setPicked((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function addSelected() {
    if (!results) return;
    const chosen = results.filter((r) => picked.has(r.id));
    const items: NewProspect[] = chosen
      .filter((r) => !existingNames.has(r.name.toLowerCase().trim()))
      .map((r) => ({
        business: r.name,
        industry: r.industry,
        area: town.trim(),
        currentSite: r.hasWebsite ? r.website ?? "" : "none",
        opportunity: r.hasWebsite
          ? "Has a site — check if it's any good / mobile-friendly"
          : "No website found — losing Google searches",
        contactName: "",
        email: "",
        phone: r.phone ?? "",
        source: source === "google" ? "Google Places" : "OpenStreetMap",
        dateAdded: todayISO(),
        status: "New",
        lastContact: "",
        nextAction: "Research + send cold email",
        nextActionDate: todayISO(),
        quoted: null,
        notes: r.address ?? "",
      }));
    onAddMany(items);
    onClose();
  }

  const isDupe = (r: FoundBusiness) => existingNames.has(r.name.toLowerCase().trim());

  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-[60] flex items-center justify-center p-4" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <div className="absolute inset-0 bg-[hsl(225_30%_3%/0.75)] backdrop-blur-sm" onClick={onClose} />
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 18 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.98, y: 8 }}
            transition={{ type: "spring", stiffness: 320, damping: 28 }}
            className="ob-panel relative z-10 flex max-h-[92dvh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl"
          >
            <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#00cfff]/60 to-transparent" />
            <div className="border-b border-white/[0.06] p-5 sm:p-6">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="ob-kicker">Prospecting</p>
                  <h2 className="mt-1.5 font-display text-2xl font-semibold tracking-tight">Find clients</h2>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Finds local businesses and flags the ones with no website.
                  </p>
                </div>
                <button onClick={onClose} className="rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-white/5 hover:text-foreground" aria-label="Close finder">
                  <IconX />
                </button>
              </div>

              {/* Source toggle */}
              <div className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-2">
                <div className="inline-flex rounded-xl border border-white/[0.07] bg-white/[0.02] p-1 text-[13px] font-medium">
                  <button
                    onClick={() => googleReady && setSource("google")}
                    disabled={!googleReady}
                    title={googleReady ? "" : "Google search isn't set up on the server yet"}
                    className={`rounded-lg px-3 py-1.5 transition-colors ${
                      source === "google" ? "bg-white/[0.08] text-foreground ring-1 ring-white/10" : "text-muted-foreground hover:text-foreground"
                    } ${!googleReady ? "cursor-not-allowed opacity-40" : ""}`}
                  >
                    Google
                  </button>
                  <button
                    onClick={() => setSource("osm")}
                    className={`rounded-lg px-3 py-1.5 transition-colors ${
                      source === "osm" ? "bg-white/[0.08] text-foreground ring-1 ring-white/10" : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    OpenStreetMap (free)
                  </button>
                </div>
                {source === "google" ? (
                  <span className="flex items-center gap-2 text-[11px] text-muted-foreground">
                    <span className="h-1.5 w-1.5 rounded-full bg-[hsl(160_84%_45%)]" />
                    Reliable data
                    {usage && usage.cap > 0 && (
                      <span className="flex items-center gap-1.5">
                        · <span className="tabular text-foreground/80">{usage.used}/{usage.cap}</span> this month
                        <span className="relative inline-block h-1 w-14 overflow-hidden rounded-full bg-white/[0.07]">
                          <span className="absolute inset-y-0 left-0 rounded-full bg-gradient-to-r from-[#3d8bfa] to-[#00cfff]" style={{ width: `${Math.min(100, (usage.used / usage.cap) * 100)}%` }} />
                        </span>
                      </span>
                    )}
                  </span>
                ) : !googleReady ? (
                  <span className="text-[11px] text-muted-foreground">Google search isn't set up yet</span>
                ) : null}
              </div>

              <div className="mt-4 flex flex-wrap items-end gap-2.5">
                <label className="flex min-w-[12rem] flex-1 flex-col gap-1.5">
                  <span className="text-xs font-medium text-foreground/70">Town / area (UK)</span>
                  <div className="relative">
                    <IconSearch className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                    <input
                      value={town}
                      onChange={(e) => setTown(e.target.value)}
                      onKeyDown={(e) => e.key === "Enter" && search()}
                      placeholder="e.g. Harrogate"
                      className="ob-input"
                      style={{ paddingLeft: "2.25rem" }}
                    />
                  </div>
                </label>
                {source === "osm" && (
                  <label className="flex flex-col gap-1.5">
                    <span className="text-xs font-medium text-foreground/70">Radius</span>
                    <select value={radius} onChange={(e) => setRadius(Number(e.target.value))} className="ob-input" style={{ width: "auto" }}>
                      {RADII.map((r) => (
                        <option key={r.m} value={r.m}>{r.label}</option>
                      ))}
                    </select>
                  </label>
                )}
                <button
                  onClick={search}
                  disabled={loading || !town.trim() || groups.size === 0}
                  className="ob-cta px-5 py-[0.6rem]"
                >
                  {loading ? "Searching…" : "Search"}
                </button>
              </div>

              <div className="mt-4 flex flex-wrap gap-1.5">
                {FINDER_GROUPS.map((g) => {
                  const on = groups.has(g.label);
                  return (
                    <button
                      key={g.label}
                      onClick={() => toggleGroup(g.label)}
                      aria-pressed={on}
                      className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
                        on
                          ? "border-[hsl(205_96%_60%/0.45)] bg-[hsl(205_96%_60%/0.12)] text-[hsl(200_95%_78%)]"
                          : "border-white/[0.06] bg-white/[0.02] text-muted-foreground hover:border-white/15 hover:text-foreground"
                      }`}
                    >
                      {g.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Results */}
            <div className="min-h-[10rem] flex-1 overflow-y-auto p-5 sm:p-6">
              {error && (
                <div className="rounded-xl border border-expense/40 bg-expense/10 p-3 text-sm text-expense">{error}</div>
              )}
              {!error && loading && (
                <div className="space-y-2" aria-label={`Searching ${source === "google" ? "Google" : "OpenStreetMap"}`}>
                  {[0, 1, 2, 3].map((i) => (
                    <div key={i} className="ob-skeleton h-[60px] rounded-xl" style={{ opacity: 1 - i * 0.2 }} />
                  ))}
                </div>
              )}
              {!loading && !error && !results && (
                <div className="flex flex-col items-center py-10 text-center">
                  <span className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl border border-white/[0.07] bg-white/[0.02] text-muted-foreground">
                    <IconSearch />
                  </span>
                  <p className="max-w-xs text-sm text-muted-foreground">Enter a town, pick the trades you want, and hit Search.</p>
                </div>
              )}
              {!loading && results && (
                <>
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm text-muted-foreground">
                      Found <span className="font-display font-semibold tabular text-foreground">{results.length}</span> ·{" "}
                      <span className="font-display font-semibold tabular text-income">{noSiteCount}</span> with no website
                    </p>
                    <label className="flex cursor-pointer items-center gap-2 text-xs text-muted-foreground">
                      <input type="checkbox" className="accent-[#3d8bfa]" checked={onlyNoSite} onChange={(e) => setOnlyNoSite(e.target.checked)} />
                      Only show ones with no website
                    </label>
                  </div>
                  {visible.length === 0 ? (
                    <p className="py-8 text-center text-sm text-muted-foreground">
                      Nothing to show. Try a wider radius, more trades, or untick the filter.
                    </p>
                  ) : (
                    <ul className="space-y-1.5">
                      {visible.map((r) => {
                        const dupe = isDupe(r);
                        return (
                          <li key={r.id}>
                            <label
                              className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition-colors ${
                                dupe
                                  ? "cursor-default border-white/[0.04] opacity-45"
                                  : picked.has(r.id)
                                    ? "border-[hsl(205_96%_60%/0.4)] bg-[hsl(205_96%_60%/0.06)]"
                                    : "border-white/[0.06] bg-white/[0.015] hover:border-white/15"
                              }`}
                            >
                              <input
                                type="checkbox"
                                className="mt-1 accent-[#3d8bfa]"
                                disabled={dupe}
                                checked={picked.has(r.id)}
                                onChange={() => togglePick(r.id)}
                              />
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-2">
                                  <span className="font-medium">{r.name}</span>
                                  {dupe && <span className="text-[11px] text-muted-foreground">(already in pipeline)</span>}
                                </div>
                                <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
                                  <span className="ob-tag">{r.industry}</span>
                                  {r.hasWebsite ? (
                                    <span className="ob-tag">has a website</span>
                                  ) : (
                                    <span className="rounded-md bg-income/15 px-1.5 py-0.5 font-semibold text-income">no website</span>
                                  )}
                                  {r.rating != null && <span>★ {r.rating}{r.ratingCount ? ` (${r.ratingCount})` : ""}</span>}
                                  {r.phone && <span>{r.phone}</span>}
                                  {r.address && <span className="truncate">· {r.address}</span>}
                                </div>
                              </div>
                            </label>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </>
              )}
            </div>

            {/* Footer */}
            <div className="flex items-center justify-between gap-3 border-t border-white/[0.06] bg-[hsl(224_16%_7%/0.6)] px-5 py-4 sm:px-6">
              <span className="text-sm text-muted-foreground">
                <span className="font-display font-semibold tabular text-foreground">{picked.size}</span> selected
              </span>
              <div className="flex gap-2">
                <button onClick={onClose} className="rounded-xl px-4 py-2.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground">
                  Close
                </button>
                <button
                  onClick={addSelected}
                  disabled={picked.size === 0}
                  className="ob-cta px-5 py-2.5"
                >
                  Add {picked.size || ""} to pipeline
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
