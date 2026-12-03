// Pipeline stages, in board order. Won = success, Lost = closed-out.
export const STATUSES = [
  "New",
  "Contacted",
  "Followed up",
  "Replied",
  "Call booked",
  "Proposal sent",
  "Won",
  "Lost",
] as const;

export type Status = (typeof STATUSES)[number];

export interface Prospect {
  id: string;
  business: string;
  industry: string;
  area: string;
  currentSite: string; // "none" or a URL
  opportunity: string; // what's wrong / the angle
  contactName: string;
  email: string;
  phone: string;
  source: string;
  dateAdded: string; // ISO yyyy-mm-dd
  status: Status;
  lastContact: string; // ISO or ""
  nextAction: string;
  nextActionDate: string; // ISO or ""
  quoted: number | null;
  notes: string;
}

export const INDUSTRIES = [
  "Cafe",
  "Restaurant",
  "Barber",
  "Beauty",
  "Gym",
  "Photographer",
  "Car detailer",
  "Tradesman",
  "Retail",
  "Other",
] as const;

export const SOURCES = [
  "Google Maps",
  "Walk past",
  "Instagram",
  "Facebook",
  "Referral",
  "Other",
] as const;

// Statuses that count as "in the pipeline" (not yet won or lost).
export const ACTIVE_STATUSES: Status[] = [
  "New",
  "Contacted",
  "Followed up",
  "Replied",
  "Call booked",
  "Proposal sent",
];
