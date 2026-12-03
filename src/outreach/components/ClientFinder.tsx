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
          <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} />
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 8 }}
            transition={{ type: "spring", stiffness: 320, damping: 28 }}
            className="glass relative z-10 flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl"
          >
            <div className="border-b border-border p-6">
              <h2 className="font-display text-2xl font-bold">Find clients</h2>
              <p className="mt-0.5 text-sm text-muted-foreground">
                Finds local businesses and flags the ones with no website.
              </p>

              {/* Source toggle */}
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <span className="text-xs font-medium text-muted-foreground">Source:</span>
                <div className="inline-flex rounded-full glass p-1 text-sm font-semibold">
                  <button
                    onClick={() => googleReady && setSource("google")}
                    disabled={!googleReady}
                    title={googleReady ? "" : "Google search isn't set up on the server yet"}
                    className={`rounded-full px-3 py-1 transition-colors ${
                      source === "google" ? "bg-gradient-brand text-white" : "text-muted-foreground hover:text-foreground"
                    } ${!googleReady ? "cursor-not-allowed opacity-40" : ""}`}
                  >
                    Google ⚡
                  </button>
                  <button
                    onClick={() => setSource("osm")}
                    className={`rounded-full px-3 py-1 transition-colors ${
                      source === "osm" ? "bg-white/10 text-white ring-1 ring-white/15" : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    OpenStreetMap (free)
                  </button>
                </div>
                {source === "google" ? (
                  <span className="text-[11px] text-income">
                    reliable data
                    {usage && usage.cap > 0 ? ` · ${usage.used}/${usage.cap} calls this month (free)` : ""}
                  </span>
                ) : !googleReady ? (
                  <span className="text-[11px] text-muted-foreground">Google search isn't set up yet</span>
                ) : null}
              </div>

              <div className="mt-4 flex flex-wrap items-end gap-3">
                <label className="flex flex-1 flex-col gap-1.5">
                  <span className="text-xs font-medium text-muted-foreground">Town / area (UK)</span>
                  <input
                    value={town}
                    onChange={(e) => setTown(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && search()}
                    placeholder="e.g. Harrogate"
                    className="w-full rounded-xl border border-border bg-background/60 px-3 py-2 text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary"
                  />
                </label>
                {source === "osm" && (
                  <label className="flex flex-col gap-1.5">
                    <span className="text-xs font-medium text-muted-foreground">Radius</span>
                    <select value={radius} onChange={(e) => setRadius(Number(e.target.value))} className="rounded-xl border border-border bg-background/60 px-3 py-2 text-sm outline-none focus:border-primary">
                      {RADII.map((r) => (
                        <option key={r.m} value={r.m}>{r.label}</option>
                      ))}
                    </select>
                  </label>
                )}
                <button
                  onClick={search}
                  disabled={loading || !town.trim() || groups.size === 0}
                  className="rounded-xl bg-gradient-brand px-5 py-2 text-sm font-bold text-white shadow-glow transition-transform hover:scale-[1.03] disabled:opacity-40"
                >
                  {loading ? "Searching…" : "Search"}
                </button>
              </div>

              <div className="mt-3 flex flex-wrap gap-1.5">
                {FINDER_GROUPS.map((g) => {
                  const on = groups.has(g.label);
                  return (
                    <button
                      key={g.label}
                      onClick={() => toggleGroup(g.label)}
                      className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                        on ? "bg-primary/20 text-primary ring-1 ring-primary/40" : "bg-white/5 text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      {g.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Results */}
            <div className="flex-1 overflow-y-auto p-6">
              {error && (
                <div className="rounded-xl border border-expense/40 bg-expense/10 p-3 text-sm text-expense">{error}</div>
              )}
              {!error && loading && (
                <div className="py-12 text-center text-muted-foreground">
                  Searching {source === "google" ? "Google" : "OpenStreetMap"}…
                </div>
              )}
              {!loading && !error && !results && (
                <div className="py-12 text-center text-sm text-muted-foreground">
                  Enter a town, pick the trades you want, and hit Search.
                </div>
              )}
              {!loading && results && (
                <>
                  <div className="mb-3 flex items-center justify-between">
                    <p className="text-sm text-muted-foreground">
                      Found <span className="font-semibold text-foreground">{results.length}</span> ·{" "}
                      <span className="font-semibold text-income">{noSiteCount}</span> with no website
                    </p>
                    <label className="flex items-center gap-2 text-xs text-muted-foreground">
                      <input type="checkbox" checked={onlyNoSite} onChange={(e) => setOnlyNoSite(e.target.checked)} />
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
                            <label className={`flex items-start gap-3 rounded-xl border p-3 transition-colors ${dupe ? "border-border/40 opacity-50" : "border-border/70 hover:border-primary/40"}`}>
                              <input
                                type="checkbox"
                                className="mt-1"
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
                                  <span className="rounded-full bg-white/5 px-2 py-0.5">{r.industry}</span>
                                  {r.hasWebsite ? (
                                    <span className="rounded-full bg-white/5 px-2 py-0.5">has a website</span>
                                  ) : (
                                    <span className="rounded-full bg-income/15 px-2 py-0.5 font-semibold text-income">no website</span>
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
            <div className="flex items-center justify-between border-t border-border p-4">
              <span className="text-sm text-muted-foreground">{picked.size} selected</span>
              <div className="flex gap-2">
                <button onClick={onClose} className="rounded-xl px-4 py-2.5 text-sm font-semibold text-muted-foreground hover:text-foreground">
                  Close
                </button>
                <button
                  onClick={addSelected}
                  disabled={picked.size === 0}
                  className="rounded-xl bg-gradient-brand px-5 py-2.5 text-sm font-bold text-white shadow-glow transition-transform hover:scale-[1.03] disabled:opacity-40"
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
