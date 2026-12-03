import { useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import type { Prospect } from "@/outreach/types";
import { buildBackup, parseBackup } from "@/outreach/lib/storage";
import { csvToProspects, downloadFile, prospectsToCsv } from "@/outreach/lib/csv";

interface Props {
  prospects: Prospect[];
  onReplaceAll: (items: Prospect[]) => void;
  onMergeImport: (items: Prospect[]) => void;
}

const stamp = () => new Date().toISOString().slice(0, 10);

export default function DataMenu({ prospects, onReplaceAll, onMergeImport }: Props) {
  const [open, setOpen] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const jsonInput = useRef<HTMLInputElement>(null);
  const csvInput = useRef<HTMLInputElement>(null);

  function flash(t: string) {
    setMsg(t);
    setTimeout(() => setMsg(null), 3500);
  }

  function exportJson() {
    downloadFile(`echowebs-prospects-${stamp()}.backup.json`, JSON.stringify(buildBackup(prospects), null, 2), "application/json");
    setOpen(false);
  }
  function exportCsv() {
    downloadFile(`echowebs-prospects-${stamp()}.csv`, prospectsToCsv(prospects), "text/csv");
    setOpen(false);
  }
  async function importJson(file: File) {
    try {
      const items = parseBackup(await file.text());
      onReplaceAll(items);
      flash(`Restored ${items.length} prospects.`);
    } catch (e) {
      flash(`Import failed: ${(e as Error).message}`);
    }
    setOpen(false);
  }
  async function importCsv(file: File) {
    try {
      const items = csvToProspects(await file.text());
      if (items.length === 0) flash("No valid rows found in that CSV.");
      else {
        onMergeImport(items);
        flash(`Imported ${items.length} prospects from CSV.`);
      }
    } catch (e) {
      flash(`Import failed: ${(e as Error).message}`);
    }
    setOpen(false);
  }
  function clearAll() {
    if (!window.confirm("Clear ALL prospects? Export a backup first if unsure — this can't be undone.")) return;
    onReplaceAll([]);
    flash("All prospects cleared.");
    setOpen(false);
  }

  return (
    <div className="relative">
      <button onClick={() => setOpen((v) => !v)} className="glass glass-hover rounded-xl px-4 py-2.5 text-sm font-semibold">
        Data ▾
      </button>

      <AnimatePresence>
        {open && (
          <>
            <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
            <motion.div
              initial={{ opacity: 0, y: -8, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.97 }}
              transition={{ duration: 0.18 }}
              className="glass absolute right-0 z-50 mt-2 w-64 overflow-hidden rounded-xl p-1.5 shadow-intense"
            >
              <Item onClick={exportJson}>Export JSON (backup)</Item>
              <Item onClick={() => jsonInput.current?.click()}>Import JSON (restore)</Item>
              <div className="my-1 border-t border-border" />
              <Item onClick={exportCsv}>Export CSV (PROSPECTS_TRACKER format)</Item>
              <Item onClick={() => csvInput.current?.click()}>Import CSV (merge)</Item>
              <div className="my-1 border-t border-border" />
              <button onClick={clearAll} className="block w-full rounded-lg px-3 py-2 text-left text-sm font-medium text-expense transition-colors hover:bg-expense/10">
                Clear all data…
              </button>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      <input ref={jsonInput} type="file" accept="application/json,.json" className="hidden" onChange={(e) => e.target.files?.[0] && importJson(e.target.files[0])} />
      <input ref={csvInput} type="file" accept=".csv,text/csv" className="hidden" onChange={(e) => e.target.files?.[0] && importCsv(e.target.files[0])} />

      <AnimatePresence>
        {msg && (
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 10 }} className="glass fixed bottom-6 right-6 z-[70] max-w-xs rounded-xl px-4 py-3 text-sm shadow-intense">
            {msg}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function Item({ children, onClick }: { children: React.ReactNode; onClick: () => void }) {
  return (
    <button onClick={onClick} className="block w-full rounded-lg px-3 py-2 text-left text-sm font-medium text-muted-foreground transition-colors hover:bg-white/5 hover:text-foreground">
      {children}
    </button>
  );
}
