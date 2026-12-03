import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { INDUSTRIES, SOURCES, STATUSES, type Prospect } from "@/outreach/types";
import type { NewProspect } from "@/outreach/hooks/useProspects";
import { todayISO } from "@/outreach/lib/format";
import { IconX } from "./icons";

interface Props {
  open: boolean;
  initial?: Prospect | null;
  onClose: () => void;
  onSubmit: (p: NewProspect, id?: string) => void;
}

const empty: NewProspect = {
  business: "",
  industry: INDUSTRIES[0],
  area: "",
  currentSite: "none",
  opportunity: "",
  contactName: "",
  email: "",
  phone: "",
  source: SOURCES[0],
  dateAdded: todayISO(),
  status: "New",
  lastContact: "",
  nextAction: "Send cold email",
  nextActionDate: todayISO(),
  quoted: null,
  notes: "",
};

export default function ProspectForm({ open, initial, onClose, onSubmit }: Props) {
  const [form, setForm] = useState<NewProspect>(empty);
  const [quotedStr, setQuotedStr] = useState("");

  useEffect(() => {
    if (!open) return;
    if (initial) {
      const { id: _id, ...rest } = initial;
      void _id;
      setForm(rest);
      setQuotedStr(initial.quoted == null ? "" : String(initial.quoted));
    } else {
      setForm(empty);
      setQuotedStr("");
    }
  }, [open, initial]);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.business.trim()) return;
    const quoted = parseFloat(quotedStr);
    onSubmit({ ...form, quoted: isNaN(quoted) ? null : quoted }, initial?.id);
    onClose();
  }

  const set = (patch: Partial<NewProspect>) => setForm((f) => ({ ...f, ...patch }));

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[60] flex items-center justify-center p-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          <div className="absolute inset-0 bg-[hsl(225_30%_3%/0.75)] backdrop-blur-sm" onClick={onClose} />
          <motion.form
            onSubmit={handleSubmit}
            initial={{ opacity: 0, scale: 0.96, y: 18 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.98, y: 8 }}
            transition={{ type: "spring", stiffness: 320, damping: 28 }}
            className="ob-panel relative z-10 flex max-h-[92dvh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl"
          >
            <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#00cfff]/60 to-transparent" />
            <div className="flex items-start justify-between gap-4 border-b border-white/[0.06] px-6 pb-5 pt-6">
              <div>
                <p className="ob-kicker">{initial ? "Prospect" : "New prospect"}</p>
                <h2 className="mt-1.5 font-display text-2xl font-semibold tracking-tight">
                  {initial ? form.business || "Edit prospect" : "Add prospect"}
                </h2>
              </div>
              <button type="button" onClick={onClose} className="rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-white/5 hover:text-foreground" aria-label="Close">
                <IconX />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-6 py-5">
            <Section title="The business" />
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Field label="Business name" full>
                <input
                  autoFocus
                  required
                  value={form.business}
                  onChange={(e) => set({ business: e.target.value })}
                  className={input}
                  placeholder="Tony's Cafe"
                />
              </Field>
              <Field label="Industry">
                <select value={form.industry} onChange={(e) => set({ industry: e.target.value })} className={input}>
                  {INDUSTRIES.map((i) => (
                    <option key={i}>{i}</option>
                  ))}
                </select>
              </Field>
              <Field label="Area">
                <input value={form.area} onChange={(e) => set({ area: e.target.value })} className={input} placeholder="Town centre" />
              </Field>
              <Field label="Current website">
                <input value={form.currentSite} onChange={(e) => set({ currentSite: e.target.value })} className={input} placeholder="none / a URL" />
              </Field>
              <Field label="Source">
                <select value={form.source} onChange={(e) => set({ source: e.target.value })} className={input}>
                  {SOURCES.map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </Field>
              <Field label="Opportunity / what's wrong" full>
                <input value={form.opportunity} onChange={(e) => set({ opportunity: e.target.value })} className={input} placeholder="No website; losing Google searches" />
              </Field>
            </div>
            <Section title="Contact" />
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Field label="Contact name">
                <input value={form.contactName} onChange={(e) => set({ contactName: e.target.value })} className={input} placeholder="Tony" />
              </Field>
              <Field label="Email">
                <input type="email" value={form.email} onChange={(e) => set({ email: e.target.value })} className={input} placeholder="tony@..." />
              </Field>
              <Field label="Phone">
                <input value={form.phone} onChange={(e) => set({ phone: e.target.value })} className={input} placeholder="07..." />
              </Field>
            </div>
            <Section title="Pipeline" />
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Field label="Quoted (£)">
                <input type="number" min="0" step="1" value={quotedStr} onChange={(e) => setQuotedStr(e.target.value)} className={input} placeholder="299" />
              </Field>
              <Field label="Status">
                <select value={form.status} onChange={(e) => set({ status: e.target.value as Prospect["status"] })} className={input}>
                  {STATUSES.map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </Field>
              <Field label="Last contact">
                <input type="date" value={form.lastContact} onChange={(e) => set({ lastContact: e.target.value })} className={input} />
              </Field>
              <Field label="Next action">
                <input value={form.nextAction} onChange={(e) => set({ nextAction: e.target.value })} className={input} placeholder="Follow up #1" />
              </Field>
              <Field label="Next action date">
                <input type="date" value={form.nextActionDate} onChange={(e) => set({ nextActionDate: e.target.value })} className={input} />
              </Field>
              <Field label="Notes" full>
                <input value={form.notes} onChange={(e) => set({ notes: e.target.value })} className={input} placeholder="Optional" />
              </Field>
            </div>
            </div>

            <div className="flex justify-end gap-2 border-t border-white/[0.06] bg-[hsl(224_16%_7%/0.6)] px-6 py-4">
              <button type="button" onClick={onClose} className="rounded-xl px-4 py-2.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground">
                Cancel
              </button>
              <button type="submit" className="ob-cta px-5 py-2.5">
                {initial ? "Save changes" : "Add prospect"}
              </button>
            </div>
          </motion.form>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

const input = "ob-input";

function Section({ title }: { title: string }) {
  return (
    <div className="mb-3 mt-6 flex items-center gap-3 first:mt-0">
      <span className="ob-kicker shrink-0">{title}</span>
      <span className="h-px flex-1 bg-white/[0.06]" />
    </div>
  );
}

function Field({ label, children, full }: { label: string; children: React.ReactNode; full?: boolean }) {
  return (
    <label className={`flex flex-col gap-1.5 ${full ? "sm:col-span-2" : ""}`}>
      <span className="text-xs font-medium text-foreground/70">{label}</span>
      {children}
    </label>
  );
}
