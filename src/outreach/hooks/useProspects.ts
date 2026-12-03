import { useCallback, useEffect, useState } from "react";
import type { Prospect, Status } from "@/outreach/types";
import { loadProspects, saveProspects } from "@/outreach/lib/storage";

function makeId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `p-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export type NewProspect = Omit<Prospect, "id">;

export function useProspects() {
  const [prospects, setProspects] = useState<Prospect[]>(() => loadProspects());

  useEffect(() => {
    saveProspects(prospects);
  }, [prospects]);

  const add = useCallback((p: NewProspect) => {
    setProspects((prev) => [...prev, { ...p, id: makeId() }]);
  }, []);

  const update = useCallback((id: string, patch: Partial<NewProspect>) => {
    setProspects((prev) => prev.map((p) => (p.id === id ? { ...p, ...patch } : p)));
  }, []);

  const setStatus = useCallback((id: string, status: Status) => {
    setProspects((prev) =>
      prev.map((p) =>
        p.id === id
          ? { ...p, status, lastContact: new Date().toISOString().slice(0, 10) }
          : p
      )
    );
  }, []);

  const remove = useCallback((id: string) => {
    setProspects((prev) => prev.filter((p) => p.id !== id));
  }, []);

  const replaceAll = useCallback((items: Prospect[]) => setProspects(items), []);
  const mergeImport = useCallback(
    (items: Prospect[]) => setProspects((prev) => [...prev, ...items]),
    []
  );

  // Add several new prospects at once (e.g. from the client finder), assigning ids.
  const addMany = useCallback((items: NewProspect[]) => {
    setProspects((prev) => [...prev, ...items.map((p) => ({ ...p, id: makeId() }))]);
  }, []);

  return { prospects, add, update, setStatus, remove, replaceAll, mergeImport, addMany };
}
