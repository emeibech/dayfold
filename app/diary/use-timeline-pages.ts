import { useEffect, useState } from 'react';
import { readGuestDates, type GuestEntry } from '@/utils/diary/guest-diary';

const pageSize = 30;
const prefetch = 8;
const maxPages = 5;

type Cache = {
  dates: string[];
  pages: Map<number, GuestEntry[]>;
};

export function useTimelinePages(journalId: string, dates: string[], start: number, end: number, pinned: number) {
  const [cache, setCache] = useState<Cache>(() => ({ dates, pages: new Map() }));
  const [retry, setRetry] = useState(0);
  const [failure, setFailure] = useState<{ dates: string[]; first: number; last: number; extra: number }>();
  const first = Math.floor(Math.max(0, start - prefetch) / pageSize);
  const last = Math.floor(Math.min(dates.length - 1, end + prefetch) / pageSize);
  const extra = Math.floor(pinned / pageSize);

  useEffect(() => {
    const needed = new Set<number>();
    for (let i = first; i <= last; i++) needed.add(i);
    if (extra >= 0) needed.add(extra);
    // A new date index is also a foreground invalidation, even if the dates match.
    const pages = new Map(cache.dates === dates ? cache.pages : []);
    const missing = [...needed].filter(page => !pages.has(page));
    if (!missing.length) return;
    let current = true;
    void Promise.all(missing.map(async page => {
      const batch = dates.slice(page * pageSize, (page + 1) * pageSize);
      pages.set(page, await readGuestDates(journalId, batch));
    })).then(() => {
      if (!current) return;
      for (const page of pages.keys()) {
        if (pages.size <= maxPages) break;
        if (!needed.has(page)) pages.delete(page);
      }
      setFailure(undefined);
      setCache({ dates, pages });
    }, () => {
      if (current) setFailure({ dates, first, last, extra });
    });
    return () => { current = false; };
  }, [journalId, dates, first, last, extra, retry, cache.dates, cache.pages]);

  const entries = new Map<string, GuestEntry>();
  for (const page of cache.pages.values()) {
    for (const entry of page) entries.set(entry.entryDate, entry);
  }
  const failed = failure?.dates === dates && failure.first === first && failure.last === last && failure.extra === extra;
  return { entries, failed, retry: () => setRetry(n => n + 1) };
}