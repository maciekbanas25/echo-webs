import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ACTIVE_STATUSES, STATUSES, type Prospect, type Status } from "@/outreach/types";
import { useProspects } from "@/outreach/hooks/useProspects";
import { sampleProspects } from "@/outreach/lib/sample";
import { formatDate, formatGBP, isDueToday, todayISO } from "@/outreach/lib/format";
import ProspectForm from "./ProspectForm";
import DataMenu from "./DataMenu";
import ClientFinder from "./ClientFinder";
import type { NewProspect } from "@/outreach/hooks/useProspects";

const STATUS_ACCENT: Record<Status, string> = {
  New: "hsl(220 13% 65%)",
  Contacted: "hsl(217 91% 60%)",
  "Followed up": "hsl(199 89% 55%)",
  Replied: "hsl(189 94% 43%)",
  "Call booked": "hsl(174 72% 50%)",
  "Proposal sent": "hsl(160 84% 45%)",
  Won: "hsl(150 80% 45%)",
  Lost: "hsl(350 84% 62%)",
};

export default function Pipeline() {
  const { prospects, add, update, setStatus, remove, replaceAll, mergeImport, addMany } = useProspects();

  const [view, setView] = useState<"board" | "table">("board");
  const [formOpen, setFormOpen] = useState(false);
  const [finderOpen, setFinderOpen] = useState(false);
  const [editing, setEditing] = useState<Prospect | null>(null);

  const existingNames = useMemo(
    () => new Set(prospects.map((p) => p.business.toLowerCase().trim())),
    [prospects]
  );

  const stats = useMemo(() => {
    const active = prospects.filter((p) => ACTIVE_STATUSES.includes(p.status));
    const due = prospects.filter(
      (p) => ACTIVE_STATUSES.includes(p.status) && isDueToday(p.nextActionDate)
    );
    const pipelineValue = active.reduce((s, p) => s + (p.quoted ?? 0), 0);
    const wonValue = prospects.filter((p) => p.status === "Won").reduce((s, p) => s + (p.quoted ?? 0), 0);
    return { total: prospects.length, active: active.length, due: due.length, pipelineValue, wonValue };
  }, [prospects]);

  function openAdd() {
    setEditing(null);
    setFormOpen(true);
  }
  function openEdit(p: Prospect) {
    setEditing(p);
    setFormOpen(true);
  }
  function submit(p: NewProspect, id?: string) {
    if (id) update(id, p);
    else add(p);
  }

  if (prospects.length === 0) {
    return (
      <>
        <Header onAdd={openAdd} onFind={() => setFinderOpen(true)} prospects={prospects} onReplaceAll={replaceAll} onMergeImport={mergeImport} view={view} setView={setView} />
        <div className="glass mt-8 flex flex-col items-center rounded-2xl px-6 py-20 text-center">
          <div className="mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-brand text-2xl shadow-glow">🎯</div>
          <h2 className="font-display text-2xl font-bold">Build your pipeline</h2>
          <p className="mt-2 max-w-md text-muted-foreground">
            Auto-find local businesses with no website, or add them yourself — then drag them across
            the board as you contact and close them.
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button onClick={() => setFinderOpen(true)} className="rounded-xl bg-gradient-brand px-5 py-3 font-bold text-white shadow-glow transition-transform hover:scale-[1.03]">
              🔍 Find clients
            </button>
            <button onClick={openAdd} className="glass glass-hover rounded-xl px-5 py-3 font-semibold">
              + Add manually
            </button>
            <button onClick={() => replaceAll(sampleProspects())} className="glass glass-hover rounded-xl px-5 py-3 font-semibold">
              Load sample data
            </button>
          </div>
        </div>
        <ProspectForm open={formOpen} initial={editing} onClose={() => setFormOpen(false)} onSubmit={submit} />
        <ClientFinder open={finderOpen} existingNames={existingNames} onClose={() => setFinderOpen(false)} onAddMany={addMany} />
      </>
    );
  }

  return (
    <>
      <Header onAdd={openAdd} onFind={() => setFinderOpen(true)} prospects={prospects} onReplaceAll={replaceAll} onMergeImport={mergeImport} view={view} setView={setView} />

      <StatsBar stats={stats} />

      {view === "board" ? (
        <Board prospects={prospects} onMove={setStatus} onEdit={openEdit} onDelete={remove} />
      ) : (
        <Table prospects={prospects} onEdit={openEdit} onDelete={remove} />
      )}

      <ProspectForm open={formOpen} initial={editing} onClose={() => setFormOpen(false)} onSubmit={submit} />
      <ClientFinder open={finderOpen} existingNames={existingNames} onClose={() => setFinderOpen(false)} onAddMany={addMany} />
    </>
  );
}

function Header({
  onAdd,
  onFind,
  prospects,
  onReplaceAll,
  onMergeImport,
  view,
  setView,
}: {
  onAdd: () => void;
  onFind: () => void;
  prospects: Prospect[];
  onReplaceAll: (i: Prospect[]) => void;
  onMergeImport: (i: Prospect[]) => void;
  view: "board" | "table";
  setView: (v: "board" | "table") => void;
}) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="inline-flex items-center gap-1 rounded-full glass p-1">
        {(["board", "table"] as const).map((v) => (
          <button
            key={v}
            onClick={() => setView(v)}
            className={`relative rounded-full px-4 py-1.5 text-sm font-semibold capitalize transition-colors ${
              view === v ? "text-white" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {view === v && (
              <motion.span layoutId="view-pill" className="absolute inset-0 rounded-full bg-white/10 ring-1 ring-white/15" transition={{ type: "spring", stiffness: 400, damping: 32 }} />
            )}
            <span className="relative z-10">{v}</span>
          </button>
        ))}
      </div>
      <div className="flex items-center gap-2">
        <DataMenu prospects={prospects} onReplaceAll={onReplaceAll} onMergeImport={onMergeImport} />
        <button onClick={onFind} className="glass glass-hover rounded-xl px-4 py-2.5 text-sm font-semibold">
          🔍 Find clients
        </button>
        <button onClick={onAdd} className="rounded-xl bg-gradient-brand px-4 py-2.5 text-sm font-bold text-white shadow-glow transition-transform hover:scale-[1.03]">
          + Add prospect
        </button>
      </div>
    </div>
  );
}

function StatsBar({ stats }: { stats: { total: number; active: number; due: number; pipelineValue: number; wonValue: number } }) {
  const cards = [
    { label: "Prospects", value: String(stats.total), accent: "text-foreground" },
    { label: "Active", value: String(stats.active), accent: "text-primary" },
    { label: "Follow-ups due", value: String(stats.due), accent: stats.due > 0 ? "text-amber-400" : "text-muted-foreground" },
    { label: "Pipeline value", value: formatGBP(stats.pipelineValue), accent: "text-gradient" },
    { label: "Won", value: formatGBP(stats.wonValue), accent: "text-income" },
  ];
  return (
    <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
      {cards.map((c, i) => (
        <motion.div
          key={c.label}
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: i * 0.05 }}
          className="glass rounded-xl p-4"
        >
          <p className="text-xs font-medium text-muted-foreground">{c.label}</p>
          <p className={`mt-1 font-display text-2xl font-bold tabular ${c.accent}`}>{c.value}</p>
        </motion.div>
      ))}
    </div>
  );
}

function Board({
  prospects,
  onMove,
  onEdit,
  onDelete,
}: {
  prospects: Prospect[];
  onMove: (id: string, s: Status) => void;
  onEdit: (p: Prospect) => void;
  onDelete: (id: string) => void;
}) {
  const [dragId, setDragId] = useState<string | null>(null);
  const [overCol, setOverCol] = useState<Status | null>(null);

  return (
    <div className="mt-5 flex gap-3 overflow-x-auto pb-4">
      {STATUSES.map((status) => {
        const items = prospects.filter((p) => p.status === status);
        const isOver = overCol === status;
        return (
          <div
            key={status}
            onDragOver={(e) => {
              e.preventDefault();
              setOverCol(status);
            }}
            onDragLeave={() => setOverCol((c) => (c === status ? null : c))}
            onDrop={(e) => {
              e.preventDefault();
              const id = e.dataTransfer.getData("text/plain") || dragId;
              if (id) onMove(id, status);
              setDragId(null);
              setOverCol(null);
            }}
            className={`flex w-64 shrink-0 flex-col rounded-2xl border p-2 transition-colors ${
              isOver ? "border-primary/60 bg-primary/5" : "border-border/50 bg-card/40"
            }`}
          >
            <div className="flex items-center justify-between px-2 py-2">
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full" style={{ background: STATUS_ACCENT[status] }} />
                <span className="text-sm font-semibold">{status}</span>
              </div>
              <span className="rounded-full bg-white/5 px-2 py-0.5 text-xs text-muted-foreground">{items.length}</span>
            </div>
            <div className="flex min-h-[60px] flex-col gap-2">
              <AnimatePresence initial={false}>
                {items.map((p) => (
                  <Card
                    key={p.id}
                    p={p}
                    onDragStart={(e) => {
                      e.dataTransfer.setData("text/plain", p.id);
                      setDragId(p.id);
                    }}
                    onDragEnd={() => {
                      setDragId(null);
                      setOverCol(null);
                    }}
                    onEdit={() => onEdit(p)}
                    onDelete={() => onDelete(p.id)}
                  />
                ))}
              </AnimatePresence>
            </div>
          </div>
        );
      })}
    </div>
  );
}

function Card({
  p,
  onDragStart,
  onDragEnd,
  onEdit,
  onDelete,
}: {
  p: Prospect;
  onDragStart: (e: React.DragEvent) => void;
  onDragEnd: () => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const due = ACTIVE_STATUSES.includes(p.status) && isDueToday(p.nextActionDate);
  return (
    <motion.div layout initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.96 }}>
      <div
        draggable
        onDragStart={onDragStart}
        onDragEnd={onDragEnd}
        onClick={onEdit}
        className={`group cursor-grab rounded-xl border bg-card p-3 shadow-card active:cursor-grabbing ${
          due ? "border-amber-400/60" : "border-border/70"
        } hover:border-primary/50`}
      >
        <div className="flex items-start justify-between gap-2">
        <p className="text-sm font-semibold leading-tight">{p.business}</p>
        <button
          onClick={(e) => {
            e.stopPropagation();
            if (window.confirm(`Delete "${p.business}"?`)) onDelete();
          }}
          className="opacity-0 transition-opacity group-hover:opacity-100 text-muted-foreground hover:text-expense"
          title="Delete"
        >
          ✕
        </button>
      </div>
      <div className="mt-1.5 flex flex-wrap gap-1">
        {p.industry && <span className="rounded-full bg-white/5 px-2 py-0.5 text-[11px] text-muted-foreground">{p.industry}</span>}
        {p.area && <span className="rounded-full bg-white/5 px-2 py-0.5 text-[11px] text-muted-foreground">{p.area}</span>}
        {p.quoted != null && <span className="rounded-full bg-primary/15 px-2 py-0.5 text-[11px] font-semibold text-primary">{formatGBP(p.quoted)}</span>}
      </div>
      {p.opportunity && <p className="mt-2 line-clamp-2 text-xs text-muted-foreground">{p.opportunity}</p>}
      {p.nextAction && (
        <div className={`mt-2 flex items-center justify-between text-[11px] ${due ? "text-amber-400" : "text-muted-foreground"}`}>
          <span className="truncate">↳ {p.nextAction}</span>
          {p.nextActionDate && <span className="shrink-0 font-medium">{due ? "Due " : ""}{formatDate(p.nextActionDate)}</span>}
        </div>
      )}
      </div>
    </motion.div>
  );
}

function Table({ prospects, onEdit, onDelete }: { prospects: Prospect[]; onEdit: (p: Prospect) => void; onDelete: (id: string) => void }) {
  const sorted = [...prospects].sort((a, b) => STATUSES.indexOf(a.status) - STATUSES.indexOf(b.status) || a.business.localeCompare(b.business));
  const today = todayISO();
  return (
    <div className="glass mt-5 overflow-hidden rounded-2xl">
      <div className="max-h-[560px] overflow-auto">
        <table className="w-full text-left text-sm">
          <thead className="sticky top-0 z-10 bg-card/95 backdrop-blur text-xs uppercase tracking-wide text-muted-foreground">
            <tr>
              <th className="px-4 py-3 font-semibold">Business</th>
              <th className="px-4 py-3 font-semibold">Status</th>
              <th className="px-4 py-3 font-semibold">Next action</th>
              <th className="px-4 py-3 font-semibold">Due</th>
              <th className="px-4 py-3 text-right font-semibold">Quoted</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody>
            {sorted.map((p) => {
              const due = ACTIVE_STATUSES.includes(p.status) && p.nextActionDate && p.nextActionDate <= today;
              return (
                <tr key={p.id} className="group cursor-pointer border-t border-border/60 hover:bg-white/[0.03]" onClick={() => onEdit(p)}>
                  <td className="px-4 py-3">
                    <div className="font-medium">{p.business}</div>
                    <div className="text-xs text-muted-foreground">{[p.industry, p.area].filter(Boolean).join(" · ")}</div>
                  </td>
                  <td className="px-4 py-3">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-white/5 px-2 py-0.5 text-xs">
                      <span className="h-2 w-2 rounded-full" style={{ background: STATUS_ACCENT[p.status] }} />
                      {p.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">{p.nextAction || "—"}</td>
                  <td className={`px-4 py-3 ${due ? "font-semibold text-amber-400" : "text-muted-foreground"}`}>{formatDate(p.nextActionDate)}</td>
                  <td className="px-4 py-3 text-right tabular">{p.quoted != null ? formatGBP(p.quoted) : "—"}</td>
                  <td className="px-4 py-3 text-right">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        if (window.confirm(`Delete "${p.business}"?`)) onDelete(p.id);
                      }}
                      className="opacity-0 transition-opacity group-hover:opacity-100 text-muted-foreground hover:text-expense"
                    >
                      ✕
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
