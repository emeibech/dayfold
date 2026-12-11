import type { GuestEntry } from "@/utils/diary/guest-diary";

export function groupEntriesByMonth(entries: GuestEntry[]) {
  const months = new Map<string, GuestEntry[]>();
  for (const entry of entries) {
    const month = entry.entryDate.slice(0, 7);
    const group = months.get(month);
    if (group) group.push(entry);
    else months.set(month, [entry]);
  }
  return months;
}

export function entryControlId(entryDate: string) {
  return `diary-entry-${entryDate}`;
}