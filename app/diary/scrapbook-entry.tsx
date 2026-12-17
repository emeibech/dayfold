import { PencilEdit02Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { PT_Serif } from 'next/font/google';

import { Button } from '@/components/ui/button';
import { TimelineLabel } from '@/components/ui/timeline';
import { formatEntryDate } from '@/utils/diary/entry-date';

import { entryControlId } from './diary-entries';

const ptSerif = PT_Serif({
  weight: '400',
  subsets: ['latin'],
  variable: '--font-entry',
});

type ScrapbookEntryProps = {
  date: string;
  sentence: string;
  onEdit: (date: string) => void;
  disabled?: boolean;
};

export function ScrapbookEntry({ date, sentence, onEdit, disabled }: ScrapbookEntryProps) {
  return (
    <li>
      <article className="scrapbook-entry" aria-labelledby={`date-${date}`}>
        <TimelineLabel>
          <time id={`date-${date}`} dateTime={date} className="block wrap-anywhere">
            <span className="diary-prose block text-sm leading-tight">
              <span className="lg:max-2xl:hidden">
                {formatEntryDate(date, { dateStyle: 'long' })}
              </span>
              <span className="hidden lg:max-2xl:inline">
                {formatEntryDate(date, { dateStyle: 'medium' })}
              </span>
            </span>
            <span className="diary-eyebrow mt-2 block tracking-normal normal-case">
              <span className="lg:max-2xl:hidden">
                {formatEntryDate(date, { weekday: 'long' })}
              </span>
              <span className="hidden lg:max-2xl:inline">
                {formatEntryDate(date, { weekday: 'short' })}
              </span>
            </span>
          </time>
        </TimelineLabel>
        <Button
          id={entryControlId(date)}
          type="button"
          variant="ghost"
          className="[grid-area:edit] self-start justify-self-end text-xs text-muted hover:text-foreground"
          disabled={disabled}
          aria-label={`Edit entry for ${formatEntryDate(date, { dateStyle: 'full' })}`}
          onClick={() => onEdit(date)}
        >
          <HugeiconsIcon
            icon={PencilEdit02Icon}
            data-icon="inline-start"
            className="size-3.5"
            aria-hidden="true"
          />
          Edit
        </Button>
        <p className={`${ptSerif.variable} diary-sentence self-center pl-7 lg:pl-0`}>{sentence}</p>
      </article>
    </li>
  );
}
