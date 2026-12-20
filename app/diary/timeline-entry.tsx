import { PencilEdit02Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { Kalam } from 'next/font/google';

import { Button } from '@/components/ui/button';
import { TimelineLabel } from '@/components/ui/timeline';
import { formatEntryDate } from '@/utils/diary/entry-date';

import { entryControlId } from './diary-entries';
import type { ComponentProps, ReactNode } from 'react';

const kalam = Kalam({
  weight: '400',
  subsets: ['latin'],
  variable: '--font-entry',
});

type TimelineEntryProps = {
  row?: ComponentProps<'li'>;
  children?: ReactNode;
  date: string;
  sentence: string;
  onEdit: (date: string) => void;
  disabled?: boolean;
};

export function TimelineEntry({ date, sentence, onEdit, disabled, row, children }: TimelineEntryProps) {
  return (
    <li {...row}>
      <article className="timeline-entry" aria-labelledby={`date-${date}`}>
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
        <div className="min-w-0 self-center pl-7 [grid-area:sentence] lg:pl-0">
          <p className={`${kalam.variable} diary-sentence`}>{sentence}</p>
          {children}
        </div>
      </article>
    </li>
  );
}
