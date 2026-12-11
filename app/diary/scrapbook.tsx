import { Button } from "@/components/ui/button";
import { formatEntryDate } from "@/utils/diary/entry-date";
import type { GuestEntry } from "@/utils/diary/guest-diary";

import { entryControlId, groupEntriesByMonth } from "./diary-entries";

export function Scrapbook({ entries, onEdit }: { entries: GuestEntry[]; onEdit: (date: string) => void }) {
  return (
    <section aria-label="Scrapbook" className="space-y-9">
      {!entries.length && (
        <div className="rounded-2xl border border-dashed border-control-border px-6 py-12 text-center">
          <h2 className="diary-prose text-3xl">One sentence is enough.</h2>
          <p className="mt-3 text-sm text-muted">Write today or pick an earlier date. What you save will appear here.</p>
        </div>
      )}
      {[...groupEntriesByMonth(entries)].map(([month, monthEntries]) => (
        <section key={month} aria-labelledby={`scrapbook-${month}`}>
          <div className="mb-4 flex items-center gap-4">
            <h2 id={`scrapbook-${month}`} className="diary-eyebrow">
              {formatEntryDate(`${month}-01`, { month: "long", year: "numeric" })}
            </h2>
            <hr className="flex-1 border-line" />
          </div>
          <ul className="grid gap-3">
            {monthEntries.map((entry) => {
              const dateLabel = formatEntryDate(entry.entryDate, { dateStyle: "full" });
              return (
                <li key={entry.id}>
                  <article className="rounded-xl border border-line border-l-4 border-l-accent/70 bg-surface px-5 py-5 sm:px-7">
                    <div className="flex items-center justify-between gap-2">
                      <time dateTime={entry.entryDate} className="diary-eyebrow">{dateLabel}</time>
                      <Button id={entryControlId(entry.entryDate)} type="button" variant="ghost" size="sm" aria-label={`Edit entry for ${dateLabel}`} onClick={() => onEdit(entry.entryDate)}>
                        Edit
                      </Button>
                    </div>
                    <p className="diary-prose mt-3 text-2xl leading-snug wrap-break-word sm:text-3xl">{entry.sentence}</p>
                  </article>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </section>
  );
}