import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";
import type { Prospect, Status } from "@/outreach/types";
import { STATUSES } from "@/outreach/types";

const SCHEMA_VERSION = 1;

function isStatus(v: unknown): v is Status {
  return typeof v === "string" && (STATUSES as readonly string[]).includes(v);
}

function isProspect(v: unknown): v is Prospect {
  if (!v || typeof v !== "object") return false;
  const p = v as Record<string, unknown>;
  return typeof p.id === "string" && typeof p.business === "string" && isStatus(p.status);
}

/*
 * Leads live in Supabase (public.outreach_prospects, one row per lead) so
 * everyone with outreach access shares one board. The board's hook loads
 * synchronously, so the page primes an in-memory copy before rendering;
 * saves are diffed against what the server last confirmed and only the
 * changed / removed leads are written.
 */
const TABLE = "outreach_prospects";

let cache: Prospect[] = [];
let synced = new Map<string, string>(); // id -> JSON the server holds
let writes: Promise<void> = Promise.resolve();
let onSaveError: (msg: string) => void = () => {};

export function setSaveErrorHandler(fn: (msg: string) => void) {
  onSaveError = fn;
}

/** Load the shared board. Call before rendering (and again to refresh). */
export async function primeProspects(): Promise<void> {
  await writes; // never read over a save that's still in flight
  const { data, error } = await supabase.from(TABLE).select("id, data").order("created_at");
  if (error) throw new Error(error.message);
  const list = (data ?? []).map((r) => ({ ...(r.data as object), id: r.id })).filter(isProspect);
  cache = list;
  synced = new Map(list.map((p) => [p.id, JSON.stringify(p)]));
}

export function loadProspects(): Prospect[] {
  return cache;
}

export function saveProspects(items: Prospect[]): void {
  cache = items;
  writes = writes
    .then(async () => {
      const now = new Map(items.map((p) => [p.id, JSON.stringify(p)]));
      const upserts = items.filter((p) => synced.get(p.id) !== now.get(p.id));
      const deletes = [...synced.keys()].filter((id) => !now.has(id));
      if (!upserts.length && !deletes.length) return;
      if (upserts.length) {
        const rows = upserts.map(({ id, ...rest }) => ({ id, data: rest as unknown as Json }));
        for (let i = 0; i < rows.length; i += 200) {
          const { error } = await supabase.from(TABLE).upsert(rows.slice(i, i + 200), { onConflict: "id" });
          if (error) throw new Error(error.message);
        }
        upserts.forEach((p) => synced.set(p.id, now.get(p.id)!));
      }
      if (deletes.length) {
        const { error } = await supabase.from(TABLE).delete().in("id", deletes);
        if (error) throw new Error(error.message);
        deletes.forEach((id) => synced.delete(id));
      }
    })
    .catch((e) => {
      console.warn("[outreach] couldn't save", e);
      onSaveError((e as Error).message || "Couldn't save");
    });
}

/* Full JSON backup. */
export interface BackupFile {
  app: "echo-outreach";
  schemaVersion: number;
  exportedAt: string;
  prospects: Prospect[];
}

export function buildBackup(prospects: Prospect[]): BackupFile {
  return {
    app: "echo-outreach",
    schemaVersion: SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    prospects,
  };
}

export function parseBackup(json: string): Prospect[] {
  const data = JSON.parse(json);
  const list = Array.isArray(data) ? data : data?.prospects;
  if (!Array.isArray(list)) throw new Error("Not a valid backup file.");
  return list.filter(isProspect);
}
