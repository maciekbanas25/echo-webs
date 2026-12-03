import type { Prospect } from "@/outreach/types";

function iso(daysFromNow: number): string {
  const d = new Date();
  d.setDate(d.getDate() + daysFromNow);
  return d.toISOString().slice(0, 10);
}

let n = 0;
const id = () => `sample-${n++}`;

/** A realistic mixed pipeline so the board demonstrates well on first run. Clearable. */
export function sampleProspects(): Prospect[] {
  n = 0;
  return [
    { id: id(), business: "Tony's Cafe", industry: "Cafe", area: "Town centre", currentSite: "none (Facebook only)", opportunity: "No website — losing Google searches to chains", contactName: "Tony", email: "tony@example.com", phone: "", source: "Google Maps", dateAdded: iso(-1), status: "New", lastContact: "", nextAction: "Send cold email", nextActionDate: iso(0), quoted: null, notes: "" },
    { id: id(), business: "Lakeside Barbers", industry: "Barber", area: "High Street", currentSite: "dated Wix site", opportunity: "Slow Wix site, no online booking", contactName: "", email: "", phone: "07700 900123", source: "Walk past", dateAdded: iso(-2), status: "Contacted", lastContact: iso(-2), nextAction: "Follow up #1", nextActionDate: iso(-1), quoted: null, notes: "Left a card" },
    { id: id(), business: "FitZone Gym", industry: "Gym", area: "Retail park", currentSite: "facebook only", opportunity: "No site; could show classes + timetable", contactName: "Sarah", email: "sarah@fitzone.example", phone: "", source: "Instagram", dateAdded: iso(-5), status: "Replied", lastContact: iso(-1), nextAction: "Book discovery call", nextActionDate: iso(0), quoted: 599, notes: "Keen, asked about booking" },
    { id: id(), business: "Bloom Florist", industry: "Retail", area: "Market Square", currentSite: "none", opportunity: "No online presence at all", contactName: "Priya", email: "hello@bloom.example", phone: "", source: "Google Maps", dateAdded: iso(-7), status: "Call booked", lastContact: iso(-1), nextAction: "Discovery call", nextActionDate: iso(1), quoted: 299, notes: "" },
    { id: id(), business: "Apex Detailing", industry: "Car detailer", area: "Industrial estate", currentSite: "old one-pager", opportunity: "Wants online booking + gallery", contactName: "Marcus", email: "marcus@apex.example", phone: "", source: "Referral", dateAdded: iso(-10), status: "Proposal sent", lastContact: iso(-2), nextAction: "Chase proposal", nextActionDate: iso(0), quoted: 798, notes: "Premium + booking" },
    { id: id(), business: "Green Thumb Co", industry: "Tradesman", area: "Outskirts", currentSite: "none", opportunity: "Landscaper, all word-of-mouth", contactName: "Dave", email: "dave@greenthumb.example", phone: "", source: "Walk past", dateAdded: iso(-20), status: "Won", lastContact: iso(-3), nextAction: "Start build", nextActionDate: iso(1), quoted: 599, notes: "50% deposit paid 🎉" },
    { id: id(), business: "Riverside Restaurant", industry: "Restaurant", area: "Waterfront", currentSite: "decent site", opportunity: "Happy with current site for now", contactName: "Elena", email: "", phone: "", source: "Instagram", dateAdded: iso(-25), status: "Lost", lastContact: iso(-12), nextAction: "Revisit in 6 months", nextActionDate: "", quoted: null, notes: "Not now — maybe later" },
  ];
}
