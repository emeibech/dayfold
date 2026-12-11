import { formatEntryDate } from "@/utils/diary/entry-date";
import type { GuestEntry } from "@/utils/diary/guest-diary";

import { entryControlId, groupEntriesByMonth } from "./diary-entries";

type DiaryIndexProps = {
  entries: GuestEntry[];
  todayYear: string;
  year: string;
  onYearChange: (year: string) => void;
  onEdit: (date: string) => void;
};

export function DiaryIndex({ entries, todayYear, year, onYearChange, onEdit }: DiaryIndexProps) {
  const years = [...new Set([todayYear, year, ...entries.map((entry) => entry.entryDate.slice(0, 4))])].sort().reverse();
  const months = groupEntriesByMonth(entries.filter((entry) => entry.entryDate.startsWith(`${year}-`)));

  return (
    <section aria-labelledby="diary-index-title" className="rounded-2xl border border-line bg-surface p-5 sm:p-7">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
        <h2 id="diary-index-title" className="diary-prose text-3xl">Index</h2>
        <label className="flex items-center gap-2 text-sm text-muted">
          Year
          <select value={year} onChange={(event) => onYearChange(event.target.value)} className="diary-control">
            {years.map((option) => <option key={option}>{option}</option>)}
          </select>
        </label>
      </header>
      {!months.size ? (
        <p className="py-7 text-sm text-muted">No entries for {year} yet. Use Go to date to write for an earlier day.</p>
      ) : (
        <div className="grid gap-6 pt-5 sm:grid-cols-[10rem_minmax(0,1fr)]">
          <nav aria-label="Months in this year">
            <ul className="flex flex-wrap gap-x-4 gap-y-2 text-sm sm:flex-col">
              {[...months].map(([month, monthEntries]) => (
                <li key={month}>
                  <a href={`#index-${month}`} className="rounded-sm underline decoration-line underline-offset-4 hover:decoration-current focus-visible:outline-2">
                    {formatEntryDate(`${month}-01`, { month: "long" })} <span className="text-muted">· {monthEntries.length}</span>
                  </a>
                </li>
              ))}
            </ul>
          </nav>
          <div className="min-w-0 space-y-5">
            {[...months].map(([month, monthEntries]) => (
              <section key={month} aria-labelledby={`index-${month}`}>
                <h3 id={`index-${month}`} tabIndex={-1} className="diary-eyebrow scroll-mt-4">
                  {formatEntryDate(`${month}-01`, { month: "long" })}
                </h3>
                <ul className="mt-2 divide-y divide-line">
                  {monthEntries.map((entry) => (
                    <li key={entry.id}>
                      <button id={entryControlId(entry.entryDate)} type="button" onClick={() => onEdit(entry.entryDate)} className="grid w-full grid-cols-[5rem_minmax(0,1fr)] items-baseline gap-2 rounded-md px-2 py-3 text-left hover:bg-secondary focus-visible:outline-2 focus-visible:outline-offset-2">
                        <time dateTime={entry.entryDate} className="text-sm text-muted">{formatEntryDate(entry.entryDate, { month: "short", day: "numeric" })}</time>
                        <span className="diary-prose truncate text-lg">{entry.sentence}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}