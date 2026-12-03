// /admin/outreach: the hub's Classic outreach board, on the site.
// Signed-in users with the admin or moderator role only (RLS enforces the
// same rule on the data). Leads are shared through Supabase.
import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import Pipeline from "@/outreach/components/Pipeline";
import { primeProspects, setSaveErrorHandler } from "@/outreach/lib/storage";
import { IconLogout, IconRefresh } from "@/outreach/components/icons";
import { MotionConfig } from "motion/react";
import logo from "@/assets/ew-logo.png";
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
    <MotionConfig reducedMotion="user">
    <div className="outreach-root relative flex min-h-screen flex-col overflow-x-hidden text-foreground">
      <div className="ob-atmos pointer-events-none fixed inset-0 z-0" />
      <div className="ob-grain pointer-events-none fixed inset-0 z-0" />
      <header className="sticky top-0 z-30 border-b border-white/[0.06] bg-[hsl(225_15%_5%/0.72)] backdrop-blur-xl">
        <div className="mx-auto flex max-w-[88rem] items-center justify-between gap-3 px-4 py-3 sm:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <img src={logo} alt="Echo Webs" className="h-8 w-8 shrink-0 object-contain" />
            <div className="hidden h-6 w-px bg-white/10 sm:block" />
            <div className="min-w-0">
              <p className="font-display text-base font-semibold leading-tight tracking-tight">Outreach</p>
              <p className="flex items-center gap-1.5 truncate text-[11px] text-muted-foreground">
                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[hsl(160_84%_45%)]" />
                <span className="truncate">
                  Shared board
                  <span className="hidden sm:inline"> · saves as you go</span>
                  {syncedAt && ` · ${syncedAt.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}`}
                </span>
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {isAdmin && (
              <Link to="/admin" className="ob-btn hidden sm:inline-flex">
                Reviews
              </Link>
            )}
            <button
              onClick={refresh}
              disabled={gate !== "ready" || refreshing}
              className="ob-btn"
              title="Pull in changes made by the other person"
              aria-label="Refresh"
            >
              <IconRefresh className={refreshing ? "animate-spin" : ""} />
              <span className="hidden sm:inline">{refreshing ? "Refreshing…" : "Refresh"}</span>
            </button>
            <button onClick={signOut} className="ob-btn" aria-label="Sign out" title="Sign out">
              <IconLogout />
              <span className="hidden sm:inline">Sign out</span>
            </button>
          </div>
        </div>
      </header>
      <main className="relative mx-auto w-full min-w-0 max-w-[88rem] px-4 pb-16 pt-8 sm:px-8 sm:pt-10">
        {gate === "ready" && <Pipeline key={boardKey} />}
        {(gate === "checking" || gate === "loading") && (
          <div aria-label="Loading the board" className="space-y-6">
            <div className="ob-skeleton h-10 w-56 rounded-xl" />
            <div className="ob-skeleton h-24 rounded-2xl" />
            <div className="flex gap-3 overflow-hidden">
              {[0, 1, 2, 3, 4].map((i) => (
                <div key={i} className="ob-skeleton h-72 w-[17rem] shrink-0 rounded-2xl" />
              ))}
            </div>
          </div>
        )}
        {gate === "error" && (
          <div className="ob-panel mx-auto mt-16 max-w-md rounded-2xl p-8 text-center">
            <p className="font-display text-xl font-semibold">Couldn't load the board</p>
            <p className="mt-2 text-sm text-muted-foreground">Check the connection, then sign in again.</p>
            <button onClick={signOut} className="ob-cta mt-6">
              Sign in again
            </button>
          </div>
        )}
      </main>
    </div>
    </MotionConfig>
  );
}
