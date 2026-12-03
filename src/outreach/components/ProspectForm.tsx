import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { INDUSTRIES, SOURCES, STATUSES, type Prospect } from "@/outreach/types";
import type { NewProspect } from "@/outreach/hooks/useProspects";
import { todayISO } from "@/outreach/lib/format";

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
          <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} />
          <motion.form
            onSubmit={handleSubmit}
            initial={{ opacity: 0, scale: 0.95, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 8 }}
            transition={{ type: "spring", stiffness: 320, damping: 28 }}
            className="glass relative z-10 max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl p-6"
          >
            <h2 className="font-display text-2xl font-bold">
              {initial ? "Edit prospect" : "Add prospect"}
            </h2>

            <div className="mt-4 grid grid-cols-2 gap-3">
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
              <Field label="Contact name">
                <input value={form.contactName} onChange={(e) => set({ contactName: e.target.value })} className={input} placeholder="Tony" />
              </Field>
              <Field label="Email">
                <input type="email" value={form.email} onChange={(e) => set({ email: e.target.value })} className={input} placeholder="tony@..." />
              </Field>
              <Field label="Phone">
                <input value={form.phone} onChange={(e) => set({ phone: e.target.value })} className={input} placeholder="07..." />
              </Field>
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

            <div className="mt-6 flex justify-end gap-2">
              <button type="button" onClick={onClose} className="rounded-xl px-4 py-2.5 text-sm font-semibold text-muted-foreground hover:text-foreground">
                Cancel
              </button>
              <button type="submit" className="rounded-xl bg-gradient-brand px-5 py-2.5 text-sm font-bold text-white shadow-glow transition-transform hover:scale-[1.03]">
                {initial ? "Save changes" : "Add prospect"}
              </button>
            </div>
          </motion.form>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

const input =
  "w-full rounded-xl border border-border bg-background/60 px-3 py-2 text-sm text-foreground outline-none transition-colors focus:border-primary focus:ring-1 focus:ring-primary";

function Field({ label, children, full }: { label: string; children: React.ReactNode; full?: boolean }) {
  return (
    <label className={`flex flex-col gap-1.5 ${full ? "col-span-2" : ""}`}>
      <span className="text-xs font-medium text-muted-foreground">{label}</span>
      {children}
    </label>
  );
}
