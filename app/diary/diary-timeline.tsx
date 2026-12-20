import { defaultRangeExtractor, useWindowVirtualizer } from '@tanstack/react-virtual';
import { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Timeline } from '@/components/ui/timeline';
import { formatEntryDate } from '@/utils/diary/entry-date';
import { entryControlId } from './diary-entries';
import { EntryGallery } from './entry-gallery';
import { TimelineEntry } from './timeline-entry';
import { useTimelinePages } from './use-timeline-pages';

type TimelineProps = {
  dates: string[];
  journalId: string;
  focusDate?: string;
  onFocused: () => void;
  onJump: (date: string) => void;
  onEdit: (date: string) => void;
};

export function DiaryTimeline(props: TimelineProps) {
  if (props.dates.length) return <VirtualTimeline {...props} />;
  return (
    <section aria-label="Timeline">
      <h2 className="diary-prose text-section leading-tight">One sentence is enough.</h2>
      <p className="mt-3 text-sm text-muted">Write today or pick an earlier date. What you save will appear here.</p>
    </section>
  );
}

function VirtualTimeline({ dates, journalId, focusDate, onFocused, onJump, onEdit }: TimelineProps) {
  const list = useRef<HTMLDivElement>(null);
  const [margin, setMargin] = useState(0);
  const [focused, setFocused] = useState<string>();
  const pinned = focused ? dates.indexOf(focused) : -1;
  const target = focusDate ? dates.indexOf(focusDate) : -1;
  const key = useCallback((index: number) => dates[index], [dates]);
  const virtual = useWindowVirtualizer<HTMLLIElement, string>({
    count: dates.length,
    getItemKey: key,
    estimateSize: () => window.innerHeight * 0.5 + 64,
    overscan: 5,
    scrollMargin: margin,
    rangeExtractor(range) {
      const indexes = defaultRangeExtractor(range);
      if (pinned >= 0 && !indexes.includes(pinned)) indexes.push(pinned);
      return indexes.sort((a, b) => a - b);
    },
  });
  const rows = virtual.getVirtualItems();
  const start = virtual.range?.startIndex ?? 0;
  const end = virtual.range?.endIndex ?? start;
  const { entries, failed, retry } = useTimelinePages(journalId, dates, start, end, pinned);
  const months = useMemo(() => {
    const first = new Map<string, string>();
    for (const date of dates) {
      const month = date.slice(0, 7);
      if (!first.has(month)) first.set(month, date);
    }
    return first;
  }, [dates]);
  const current = (dates[start] ?? dates[0]).slice(0, 7);
  const year = current.slice(0, 4);
  const years = new Set([...months.keys()].map(month => month.slice(0, 4)));

  useLayoutEffect(() => {
    function measure() {
      if (list.current) setMargin(list.current.getBoundingClientRect().top + window.scrollY);
    }
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(document.body);
    function resize() { measure(); virtual.measure(); }
    window.addEventListener('resize', resize);
    return () => { observer.disconnect(); window.removeEventListener('resize', resize); };
  }, [virtual]);

  useLayoutEffect(() => {
    if (target < 0 || !margin) return;
    virtual.scrollToIndex(target, { align: 'start' });
  }, [target, virtual, margin]);

  useLayoutEffect(() => {
    if (!focusDate || !margin || target < start || target > end) return;
    const button = document.getElementById(entryControlId(focusDate));
    const article = button?.closest('article');
    if (!button || !article) return;
    button.focus({ preventScroll: true });
    article.scrollIntoView({ block: article.offsetHeight > window.innerHeight ? 'start' : 'center' });
    onFocused();
  }, [focusDate, margin, start, end, target, entries, onFocused]);

  return (
    <section aria-label="Timeline">
      <nav aria-label="Jump to a saved month" className="mb-5 flex flex-wrap gap-3 text-sm text-muted">
        <label>Month{' '}
          <select className="diary-control" value={current} onChange={event => onJump(months.get(event.target.value)!)}>
            {[...months.keys()].filter(month => month.startsWith(year)).map(month => (
              <option key={month} value={month}>{formatEntryDate(`${month}-01`, { month: 'long' })}</option>
            ))}
          </select>
        </label>
        <label>Year{' '}
          <select className="diary-control" value={year} onChange={event => onJump(dates.find(date => date.startsWith(event.target.value))!)}>
            {[...years].map(value => <option key={value}>{value}</option>)}
          </select>
        </label>
      </nav>
      {failed && <div role="alert" className="sticky top-0 z-10 bg-background">Couldn’t load entries. <Button onClick={retry}>Retry</Button></div>}
      <div ref={list} className="[overflow-anchor:none]" onBlur={event => {
        if (!event.currentTarget.contains(event.relatedTarget)) setFocused(undefined);
      }}>
        <Timeline height={virtual.getTotalSize()}>
          {rows.map(item => {
            const date = dates[item.index];
            const entry = entries.get(date);
            const row = {
              ref: virtual.measureElement,
              'data-index': item.index,
              'aria-setsize': dates.length,
              'aria-posinset': item.index + 1,
              onFocus: () => setFocused(date),
              className: 'absolute left-0 w-full pb-entry',
              style: { top: item.start - margin },
            };
            return entry ? (
              <TimelineEntry key={date} row={row} date={date} sentence={entry.sentence} onEdit={onEdit}>
                {!!entry.photos?.length && <EntryGallery photos={entry.photos} />}
              </TimelineEntry>
            ) : (
              <li key={date} {...row} aria-busy="true">
                <div className="min-h-[50svh] pl-7 text-sm text-muted">
                  {formatEntryDate(date, { dateStyle: 'long' })}
                  <div className="mt-5 h-7 w-2/3 rounded bg-secondary motion-safe:animate-pulse" />
                </div>
              </li>
            );
          })}
        </Timeline>
      </div>
    </section>
  );
}