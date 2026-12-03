// /admin/outreach: the hub's Classic outreach board, on the site.
// Signed-in users with the admin or moderator role only (RLS enforces the
// same rule on the data). Leads are shared through Supabase.
import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import Pipeline from "@/outreach/components/Pipeline";
import { primeProspects, setSaveErrorHandler } from "@/outreach/lib/storage";
import "@/outreach/outreach.css";

type Gate = "checking" | "loading" | "ready" | "error";
const IDLE_MS = 15 * 60 * 1000;

export default function OutreachAdmin() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [gate, setGate] = useState<Gate>("checking");
  const [isAdmin, setIsAdmin] = useState(false);
  const [boardKey, setBoardKey] = useState(0);
  const [syncedAt, setSyncedAt] = useState<Date | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    await primeProspects();
    setSyncedAt(new Date());
    setBoardKey((k) => k + 1); // remount so the board reads the fresh copy
  }, []);

  useEffect(() => {
    document.title = "Outreach · Echo Webs";
    const robots = document.createElement("meta");
    robots.name = "robots";
    robots.content = "noindex, nofollow";
    document.head.appendChild(robots);
    return () => robots.remove();
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        navigate("/auth?next=outreach", { replace: true });
        return;
      }
      const { data: roles } = await supabase.from("user_roles").select("role").eq("user_id", session.user.id);
      const list = (roles ?? []).map((r) => r.role);
      if (!list.includes("admin") && !list.includes("moderator")) {
        toast({ title: "No access", description: "This account can't open outreach.", variant: "destructive" });
        navigate("/", { replace: true });
        return;
      }
      if (cancelled) return;
      setIsAdmin(list.includes("admin"));
      setGate("loading");
      try {
        await load();
        if (!cancelled) setGate("ready");
      } catch {
        if (!cancelled) setGate("error");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [load, navigate, toast]);

  useEffect(() => {
    setSaveErrorHandler((msg) =>
      toast({ title: "Not saved", description: `${msg}. Refresh the board and try again.`, variant: "destructive" })
    );
    return () => setSaveErrorHandler(() => {});
  }, [toast]);

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
    navigate("/auth?next=outreach");
  }, [navigate]);

  // Same idle rule as /admin: an unattended board doesn't stay open.
  useEffect(() => {
    if (gate !== "ready") return;
    let timer: number;
    const reset = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        toast({ title: "Signed out", description: "You were logged out after 15 minutes of inactivity." });
        signOut();
      }, IDLE_MS);
    };
    const events = ["mousemove", "keydown", "click", "scroll", "touchstart"];
    events.forEach((e) => window.addEventListener(e, reset, { passive: true }));
    reset();
    return () => {
      window.clearTimeout(timer);
      events.forEach((e) => window.removeEventListener(e, reset));
    };
  }, [gate, signOut, toast]);

  const refresh = async () => {
    setRefreshing(true);
    try {
      await load();
    } catch {
      toast({ title: "Couldn't refresh", description: "Check the connection and try again.", variant: "destructive" });
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <div className="outreach-root relative flex min-h-screen flex-col overflow-x-hidden bg-background text-foreground">
      <div className="pointer-events-none fixed inset-0 z-0 bg-gradient-glow" />
      <header className="sticky top-0 z-30 border-b border-border/60 bg-background/75 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-brand text-lg font-bold text-white shadow-glow">
              E
            </div>
            <div>
              <p className="font-display text-lg font-semibold leading-tight">Echo Webs · Outreach</p>
              <p className="text-xs text-muted-foreground">
                Shared board · saves as you go
                {syncedAt && ` · loaded ${syncedAt.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}`}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {isAdmin && (
              <Link to="/admin" className="glass glass-hover rounded-xl px-4 py-2 text-sm font-semibold">
                Reviews
              </Link>
            )}
            <button
              onClick={refresh}
              disabled={gate !== "ready" || refreshing}
              className="glass glass-hover rounded-xl px-4 py-2 text-sm font-semibold disabled:opacity-50"
              title="Pull in changes made by the other person"
            >
              {refreshing ? "Refreshing…" : "↻ Refresh"}
            </button>
            <button onClick={signOut} className="glass glass-hover rounded-xl px-4 py-2 text-sm font-semibold">
              Sign out
            </button>
          </div>
        </div>
      </header>
      <main className="relative z-10 mx-auto w-full min-w-0 max-w-7xl px-4 py-8 sm:px-6">
        {gate === "ready" && <Pipeline key={boardKey} />}
        {(gate === "checking" || gate === "loading") && (
          <p className="py-24 text-center text-muted-foreground">Loading the board…</p>
        )}
        {gate === "error" && (
          <div className="glass mx-auto max-w-md rounded-2xl p-6 text-center">
            <p className="font-display text-lg font-semibold">Couldn't load the board</p>
            <p className="mt-2 text-sm text-muted-foreground">Check the connection, then sign in again.</p>
            <button onClick={signOut} className="mt-4 rounded-xl bg-gradient-brand px-4 py-2 text-sm font-semibold text-white">
              Sign in again
            </button>
          </div>
        )}
      </main>
    </div>
  );
}
