import { Timeline } from "@/components/ui/timeline";
import type { GuestEntry } from "@/utils/diary/guest-diary";

import { ScrapbookEntry } from "./scrapbook-entry";

export function Scrapbook({ entries, onEdit }: { entries: GuestEntry[]; onEdit: (date: string) => void }) {
  return (
    <section aria-label="Scrapbook">
      {!entries.length ? (
        <div>
          <h2 className="diary-prose text-section leading-tight">One sentence is enough.</h2>
          <p className="mt-3 text-sm text-muted">Write today or pick an earlier date. What you save will appear here.</p>
        </div>
      ) : (
        <Timeline>
          {entries.map((entry) => (
            <ScrapbookEntry key={entry.id} date={entry.entryDate} sentence={entry.sentence} onEdit={onEdit} />
          ))}
        </Timeline>
      )}
    </section>
  );
}