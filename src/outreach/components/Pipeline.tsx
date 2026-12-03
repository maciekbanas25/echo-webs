import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ACTIVE_STATUSES, STATUSES, type Prospect, type Status } from "@/outreach/types";
import { useProspects } from "@/outreach/hooks/useProspects";
import { sampleProspects } from "@/outreach/lib/sample";
import { formatDate, formatGBP, isDueToday, todayISO } from "@/outreach/lib/format";
import ProspectForm from "./ProspectForm";
import DataMenu from "./DataMenu";
import ClientFinder from "./ClientFinder";
import { IconArrow, IconPlus, IconSearch, IconX } from "./icons";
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
        <div className="ob-panel relative mt-8 overflow-hidden rounded-3xl px-6 py-14 sm:px-12 sm:py-20">
          <div className="pointer-events-none absolute -right-10 top-1/2 hidden -translate-y-1/2 gap-2 opacity-60 md:flex">
            {STATUSES.slice(0, 5).map((s, i) => (
              <div key={s} className="h-40 w-24 rounded-xl border border-white/[0.06] bg-white/[0.02]" style={{ transform: `translateY(${(i % 2) * 18}px)` }}>
                <div className="h-0.5 rounded-t-xl" style={{ background: STATUS_ACCENT[s] }} />
              </div>
            ))}
          </div>
          <p className="ob-kicker">Empty board</p>
          <h2 className="mt-3 max-w-lg font-display text-3xl font-semibold leading-[1.05] tracking-tight sm:text-5xl">
            Find the first businesses to call.
          </h2>
          <p className="mt-4 max-w-md text-muted-foreground">
            Search a town for local businesses with no website, or add one yourself. Then drag each one
            across the board as you contact and close it.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <button onClick={() => setFinderOpen(true)} className="ob-cta px-5 py-3">
              <IconSearch /> Find clients
            </button>
            <button onClick={openAdd} className="ob-btn px-5 py-3">
              <IconPlus /> Add manually
            </button>
            <button onClick={() => replaceAll(sampleProspects())} className="px-2 py-3 text-sm text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline">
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
  const today = new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });
  return (
    <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}>
        <p className="ob-kicker">{today}</p>
        <h1 className="mt-2 font-display text-4xl font-semibold leading-none tracking-tight sm:text-5xl">Pipeline</h1>
      </motion.div>
      <div className="flex flex-wrap items-center gap-2">
        <div className="mr-auto inline-flex items-center gap-0.5 rounded-xl border border-white/[0.07] bg-white/[0.02] p-1 lg:mr-2">
          {(["board", "table"] as const).map((v) => (
            <button
              key={v}
              onClick={() => setView(v)}
              className={`relative rounded-lg px-3.5 py-1.5 text-sm font-medium capitalize transition-colors ${
                view === v ? "text-foreground" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {view === v && (
                <motion.span layoutId="view-pill" className="absolute inset-0 rounded-lg bg-white/[0.08] ring-1 ring-white/10" transition={{ type: "spring", stiffness: 400, damping: 32 }} />
              )}
              <span className="relative z-10">{v}</span>
            </button>
          ))}
        </div>
        <DataMenu prospects={prospects} onReplaceAll={onReplaceAll} onMergeImport={onMergeImport} />
        <button onClick={onFind} className="ob-btn flex-1 sm:flex-none">
          <IconSearch /> Find clients
        </button>
        <button onClick={onAdd} className="ob-cta flex-1 sm:flex-none">
          <IconPlus /> Add prospect
        </button>
      </div>
    </div>
  );
}

function StatsBar({ stats }: { stats: { total: number; active: number; due: number; pipelineValue: number; wonValue: number } }) {
  const small = [
    { label: "Prospects", value: String(stats.total), accent: "text-foreground" },
    { label: "Active", value: String(stats.active), accent: "text-foreground" },
    { label: "Won", value: formatGBP(stats.wonValue), accent: "text-income" },
  ];
  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.55, delay: 0.05, ease: [0.22, 1, 0.36, 1] }}
      className="ob-panel mt-7 grid grid-cols-2 overflow-hidden rounded-2xl sm:grid-cols-[1.4fr_1fr] lg:grid-cols-[1.5fr_1.1fr_repeat(3,1fr)]"
    >
      <div className="relative px-5 py-5 sm:px-6">
        <div className="pointer-events-none absolute -left-10 -top-16 h-40 w-56 rounded-full bg-[hsl(205_96%_55%/0.14)] blur-3xl" />
        <p className="ob-kicker">Pipeline value</p>
        <p className="mt-2 font-display text-3xl font-semibold leading-none tracking-tight tabular text-gradient sm:text-[2.75rem]">
          {formatGBP(stats.pipelineValue)}
        </p>
      </div>
      <div className="border-l border-white/[0.06] px-5 py-5 sm:px-6">
        <p className="ob-kicker flex items-center gap-2">
          {stats.due > 0 && <span className="ob-pulse h-1.5 w-1.5 rounded-full bg-[hsl(38_95%_60%)]" />}
          Follow-ups due
        </p>
        <p className={`mt-2 font-display text-3xl font-semibold leading-none tabular sm:text-4xl ${stats.due > 0 ? "ob-due" : "text-muted-foreground"}`}>
          {stats.due}
        </p>
      </div>
      <div className="col-span-full grid grid-cols-3 border-t border-white/[0.06] lg:col-span-3 lg:border-t-0">
        {small.map((c, i) => (
          <div key={c.label} className={`px-5 py-4 sm:px-6 lg:py-5 ${i > 0 ? "border-l border-white/[0.06]" : "lg:border-l lg:border-white/[0.06]"}`}>
            <p className="ob-kicker">{c.label}</p>
            <p className={`mt-2 font-display text-2xl font-semibold leading-none tabular ${c.accent}`}>{c.value}</p>
          </div>
        ))}
      </div>
    </motion.div>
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
    <div className="ob-scroll -mx-4 mt-6 flex gap-3 overflow-x-auto px-4 pb-4 sm:-mx-8 sm:px-8">
      {STATUSES.map((status, colIndex) => {
        const items = prospects.filter((p) => p.status === status);
        const isOver = overCol === status;
        return (
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.12 + colIndex * 0.045, ease: [0.22, 1, 0.36, 1] }}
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
            className={`relative flex w-[17rem] shrink-0 flex-col rounded-2xl border p-2 transition-[border-color,background-color,box-shadow] duration-200 ${
              isOver
                ? "border-[hsl(213_94%_62%/0.6)] bg-[hsl(213_94%_62%/0.06)] shadow-[0_0_0_4px_hsl(213_94%_62%/0.08)]"
                : "border-white/[0.06] bg-white/[0.015]"
            }`}
          >
            <div
              className="pointer-events-none absolute inset-x-4 top-0 h-px"
              style={{ background: `linear-gradient(90deg, transparent, ${STATUS_ACCENT[status]}, transparent)` }}
            />
            <div className="flex items-center justify-between px-2 pb-2.5 pt-2">
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-[3px]" style={{ background: STATUS_ACCENT[status], boxShadow: `0 0 10px ${STATUS_ACCENT[status]}` }} />
                <span className="text-[13px] font-semibold tracking-tight">{status}</span>
              </div>
              <span className="font-display text-sm tabular text-muted-foreground">{String(items.length).padStart(2, "0")}</span>
            </div>
            <div className="flex min-h-[72px] flex-col gap-2">
              {items.length === 0 && (
                <div className="flex h-[72px] items-center justify-center rounded-xl border border-dashed border-white/[0.07] text-[11px] text-muted-foreground/60">
                  Drop here
                </div>
              )}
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
          </motion.div>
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
        className="ob-card group cursor-grab p-3 pl-3.5 active:cursor-grabbing"
      >
        <span className="absolute inset-y-2.5 left-0 w-[2px] rounded-r" style={{ background: STATUS_ACCENT[p.status] }} />
        <div className="flex items-start justify-between gap-2">
          <p className="text-[13.5px] font-semibold leading-snug tracking-tight">{p.business}</p>
          <div className="flex shrink-0 items-center gap-1.5">
            {p.quoted != null && (
              <span className="font-display text-[13px] font-semibold tabular text-[hsl(205_96%_70%)]">{formatGBP(p.quoted)}</span>
            )}
            <button
              onClick={(e) => {
                e.stopPropagation();
                if (window.confirm(`Delete "${p.business}"?`)) onDelete();
              }}
              className="-mr-1 rounded-md p-0.5 text-muted-foreground opacity-0 transition-[opacity,color] hover:text-expense focus-visible:opacity-100 group-hover:opacity-100"
              title="Delete"
              aria-label={`Delete ${p.business}`}
            >
              <IconX className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
        {(p.industry || p.area) && (
          <div className="mt-2 flex flex-wrap gap-1">
            {p.industry && <span className="ob-tag">{p.industry}</span>}
            {p.area && <span className="ob-tag">{p.area}</span>}
          </div>
        )}
        {p.opportunity && <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-muted-foreground">{p.opportunity}</p>}
        {p.nextAction && (
          <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-white/[0.05] pt-2 text-[11px]">
            <span className={`flex min-w-0 items-center gap-1 ${due ? "text-foreground/90" : "text-muted-foreground"}`}>
              <IconArrow className="h-3 w-3 shrink-0 opacity-60" />
              <span className="truncate">{p.nextAction}</span>
            </span>
            {p.nextActionDate && (
              <span className={`shrink-0 tabular ${due ? "ob-due-chip" : "text-muted-foreground"}`}>
                {due ? "Due " : ""}
                {formatDate(p.nextActionDate)}
              </span>
            )}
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
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
      className="ob-panel mt-6 overflow-hidden rounded-2xl"
    >
      <div className="max-h-[620px] overflow-auto">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead className="ob-thead sticky top-0 z-10 bg-[hsl(224_15%_10%/0.95)] backdrop-blur">
            <tr>
              <th className="px-5 py-3.5 font-medium">Business</th>
              <th className="px-5 py-3.5 font-medium">Status</th>
              <th className="px-5 py-3.5 font-medium">Next action</th>
              <th className="px-5 py-3.5 font-medium">Due</th>
              <th className="px-5 py-3.5 text-right font-medium">Quoted</th>
              <th className="px-5 py-3.5" />
            </tr>
          </thead>
          <tbody>
            {sorted.map((p) => {
              const due = ACTIVE_STATUSES.includes(p.status) && p.nextActionDate && p.nextActionDate <= today;
              return (
                <tr key={p.id} className="group cursor-pointer border-t border-white/[0.05] transition-colors hover:bg-[hsl(213_94%_62%/0.04)]" onClick={() => onEdit(p)}>
                  <td className="relative px-5 py-3.5">
                    <span className="absolute inset-y-2 left-0 w-[2px] rounded-r opacity-0 transition-opacity group-hover:opacity-100" style={{ background: STATUS_ACCENT[p.status] }} />
                    <div className="font-semibold tracking-tight">{p.business}</div>
                    <div className="mt-0.5 text-xs text-muted-foreground">{[p.industry, p.area].filter(Boolean).join(" · ")}</div>
                  </td>
                  <td className="px-5 py-3.5">
                    <span className="inline-flex items-center gap-2 whitespace-nowrap text-xs">
                      <span className="h-2 w-2 rounded-[3px]" style={{ background: STATUS_ACCENT[p.status] }} />
                      {p.status}
                    </span>
                  </td>
                  <td className="px-5 py-3.5 text-muted-foreground">{p.nextAction || "—"}</td>
                  <td className="whitespace-nowrap px-5 py-3.5 tabular">
                    {due ? <span className="ob-due-chip text-xs">{formatDate(p.nextActionDate)}</span> : <span className="text-muted-foreground">{formatDate(p.nextActionDate)}</span>}
                  </td>
                  <td className="px-5 py-3.5 text-right font-display font-medium tabular">{p.quoted != null ? formatGBP(p.quoted) : <span className="text-muted-foreground">—</span>}</td>
                  <td className="px-5 py-3.5 text-right">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        if (window.confirm(`Delete "${p.business}"?`)) onDelete(p.id);
                      }}
                      className="rounded-md p-1 text-muted-foreground opacity-0 transition-[opacity,color] hover:text-expense focus-visible:opacity-100 group-hover:opacity-100"
                      aria-label={`Delete ${p.business}`}
                    >
                      <IconX className="h-3.5 w-3.5" />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </motion.div>
  );
}
