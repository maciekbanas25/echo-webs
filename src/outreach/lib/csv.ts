import type { Prospect, Status } from "@/outreach/types";
import { STATUSES } from "@/outreach/types";

// Column order matches PROSPECTS_TRACKER.csv exactly.
const HEADERS = [
  "Business name",
  "Industry",
  "Area",
  "Current website",
  "Opportunity / what's wrong",
  "Contact name",
  "Email",
  "Phone",
  "Source",
  "Date added",
  "Status",
  "Last contact",
  "Next action",
  "Next action date",
  "Quoted (£)",
  "Notes",
] as const;

function esc(v: string): string {
  return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
}

export function prospectsToCsv(items: Prospect[]): string {
  const rows = items.map((p) =>
    [
      p.business,
      p.industry,
      p.area,
      p.currentSite,
      p.opportunity,
      p.contactName,
      p.email,
      p.phone,
      p.source,
      p.dateAdded,
      p.status,
      p.lastContact,
      p.nextAction,
      p.nextActionDate,
      p.quoted == null ? "" : String(p.quoted),
      p.notes,
    ]
      .map((c) => esc(String(c)))
      .join(",")
  );
  return [HEADERS.join(","), ...rows].join("\r\n");
}

function parseLine(line: string): string[] {
  const out: string[] = [];
  let cur = "";
  let q = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (q) {
      if (ch === '"') {
        if (line[i + 1] === '"') {
          cur += '"';
          i++;
        } else q = false;
      } else cur += ch;
    } else if (ch === '"') q = true;
    else if (ch === ",") {
      out.push(cur);
      cur = "";
    } else cur += ch;
  }
  out.push(cur);
  return out;
}

let counter = 0;
function makeId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `csv-${Date.now()}-${counter++}`;
}

function coerceStatus(v: string): Status {
  const found = (STATUSES as readonly string[]).find((s) => s.toLowerCase() === v.trim().toLowerCase());
  return (found as Status) ?? "New";
}

export function csvToProspects(csv: string): Prospect[] {
  const lines = csv.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length === 0) return [];
  const start = /business/i.test(lines[0]) ? 1 : 0;
  const out: Prospect[] = [];
  for (let i = start; i < lines.length; i++) {
    const c = parseLine(lines[i]);
    if (!c[0] || !c[0].trim()) continue;
    if (/EXAMPLE ROW/i.test(c[15] ?? "")) continue; // skip template examples
    const quoted = parseFloat(c[14] ?? "");
    out.push({
      id: makeId(),
      business: c[0] ?? "",
      industry: c[1] ?? "",
      area: c[2] ?? "",
      currentSite: c[3] ?? "",
      opportunity: c[4] ?? "",
      contactName: c[5] ?? "",
      email: c[6] ?? "",
      phone: c[7] ?? "",
      source: c[8] ?? "",
      dateAdded: c[9] || new Date().toISOString().slice(0, 10),
      status: coerceStatus(c[10] ?? "New"),
      lastContact: c[11] ?? "",
      nextAction: c[12] ?? "",
      nextActionDate: c[13] ?? "",
      quoted: isNaN(quoted) ? null : quoted,
      notes: c[15] ?? "",
    });
  }
  return out;
}

export function downloadFile(filename: string, content: string, mime: string): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
