'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type SubmitEvent } from 'react';

import { Button } from '@/components/ui/button';
import { formatEntryDate, isWritableEntryDate, localEntryDate } from '@/utils/diary/entry-date';
import {
  listGuestDates,
  getGuestEntry,
  saveGuestEntry,
  type GuestEntry,
  type GuestJournal,
} from '@/utils/diary/guest-diary';

import { Desk } from './desk';
import { entryControlId } from './diary-entries';
import { DiaryIndex } from './diary-index';
import { EntryDatePicker } from './entry-date-picker';
import { DiaryTimeline } from './diary-timeline';
import { setTimelineOrder, useTimelineOrder } from './timeline-order';
import type { PhotoDraft } from '@/utils/diary/photos';

export function Diary({ journal }: { journal: GuestJournal }) {
  const journalId = journal.id;
  const [dates, setDates] = useState<string[]>();
  const [loadFailed, setLoadFailed] = useState(false);
  const [today, setToday] = useState('');
  const [view, setView] = useState<'timeline' | 'index'>('timeline');
  const order = useTimelineOrder();
  const orderedDates = useMemo(() => order === 'asc' ? dates?.slice().reverse() : dates, [dates, order]);
  const [indexYear, setIndexYear] = useState<string>();
  const [dateInput, setDateInput] = useState('');
  const [emptyDate, setEmptyDate] = useState<string>();
  const [desk, setDesk] = useState<{ date: string; entry?: GuestEntry; returnFocus: string }>();
  const [notice, setNotice] = useState('');
  const [focusRequest, setFocusRequest] = useState<{ id: string; date?: string }>();
  const clearFocus = useCallback(() => setFocusRequest(undefined), []);
  const lookup = useRef(0);
  const refreshGeneration = useRef(0);

  const loadEntries = useCallback(() => {
    const generation = ++refreshGeneration.current;

    return listGuestDates(journalId).then(
      (savedDates) => {
        if (generation !== refreshGeneration.current) return;
        setDates(savedDates);
        setLoadFailed(false);
        setToday(localEntryDate());
      },
      () => {
        if (generation !== refreshGeneration.current) return;
        setLoadFailed(true);
        setToday(localEntryDate());
      },
    );
  }, [journalId]);

  const refreshDiary = useCallback(() => {
    setLoadFailed(false);
    void loadEntries();
  }, [loadEntries]);

  useEffect(() => {
    void loadEntries();

    function refreshOnForeground() {
      if (document.visibilityState === 'visible') refreshDiary();
    }

    document.addEventListener('visibilitychange', refreshOnForeground);
    return () => {
      refreshGeneration.current += 1;
      document.removeEventListener('visibilitychange', refreshOnForeground);
    };
  }, [loadEntries, refreshDiary]);

  useEffect(() => {
    if (!focusRequest || focusRequest.date) return;
    document.getElementById(focusRequest.id)?.focus();
    clearFocus();
  }, [focusRequest, clearFocus]);

  async function openDesk(date: string, returnFocus: string) {
    const request = ++lookup.current;
    try {
      const entry = await getGuestEntry(journalId, date);
      if (request !== lookup.current) return;
      clearFocus();
      setNotice('');
      setDesk({ date, entry, returnFocus });
    } catch {
      if (request === lookup.current) setNotice('Couldn’t open this date. Please try again.');
    }
  }

  async function goToDate(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!isWritableEntryDate(dateInput)) {
      setEmptyDate(undefined);
      setNotice('Choose today or an earlier date.');
      return;
    }

    setNotice('');
    const request = ++lookup.current;
    let existing: GuestEntry | undefined;
    try {
      existing = await getGuestEntry(journalId, dateInput);
    } catch {
      if (request === lookup.current) setNotice('Couldn’t check this date. Please try again.');
      return;
    }
    if (request !== lookup.current) return;
    if (!existing) {
      setEmptyDate(dateInput);
      setFocusRequest({ id: 'write-for-date' });
      return;
    }

    setEmptyDate(undefined);
    if (view === 'index') setIndexYear(dateInput.slice(0, 4));
    if (!dates?.includes(dateInput)) rememberDate(dateInput);
    requestEntry(dateInput);
  }

  function requestEntry(date: string) {
    setFocusRequest({ id: entryControlId(date), date });
  }

  function rememberDate(date: string) {
    refreshGeneration.current++;
    setDates(previous => [...new Set([...(previous ?? []), date])].sort().reverse());
  }

  async function saveFromDesk(date: string, sentence: string, photos: PhotoDraft[]) {
    await saveGuestEntry(journalId, date, sentence, { photos, previous: desk?.entry?.photos ?? [] });
    rememberDate(date);
    setLoadFailed(false);
    setEmptyDate(undefined);
    if (view === 'index') setIndexYear(date.slice(0, 4));
    setDesk(undefined);
    setNotice('Saved on this device.');
    requestEntry(date);
  }

  if (desk) {
    return (
      <Desk
        key={desk.date}
        journalTitle={journal.title}
        entryDate={desk.date}
        entry={desk.entry}
        onSave={saveFromDesk}
        onCancel={() => {
          setDesk(undefined);
          if (desk.returnFocus === entryControlId(desk.date)) requestEntry(desk.date);
          else setFocusRequest({ id: desk.returnFocus });
        }}
      />
    );
  }

  const todayYear = today.slice(0, 4);
  const selectedYear = indexYear ?? dates?.[0]?.slice(0, 4) ?? todayYear;

  function switchView(next: 'timeline' | 'index') {
    lookup.current++;
    clearFocus();
    setView(next);
  }

  return (
    <div>
      <section aria-labelledby="diary-title" className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:gap-x-entry">
        <div>
          <p className="diary-eyebrow flex items-center gap-2">
            <span aria-hidden="true" className="size-2 rounded-full bg-accent" /> Guest · this browser
          </p>
          <h1
            id="diary-title"
            className="diary-prose mt-3 text-title leading-tight tracking-tight wrap-anywhere"
          >
            {journal.title}
          </h1>
          <p className="mt-2 text-sm text-muted">Your day in a sentence.</p>
        </div>
        <aside className="max-w-[58ch] text-sm leading-relaxed lg:row-span-2 lg:justify-self-end">
          <p className="font-medium">Saved in this browser only</p>
          <p className="mt-1 text-muted">
            Your guest diary is stored unencrypted in this browser on this device, not in Dayfold’s
            database. You can’t open it from another browser or device. Dayfold doesn’t expire guest
            entries, but clearing this site’s data can delete them.
          </p>
          <p className="mt-1 text-muted">
            Access across devices will require an account and encrypted sync. Sync isn’t available
            yet.
          </p>
        </aside>
        <div className="flex flex-wrap items-center gap-3">
          <Button
            id="write-today"
            type="button"
            size="lg"
            disabled={!dates}
            onClick={() => openDesk(localEntryDate(), 'write-today')}
          >
            Write today
          </Button>
          <form onSubmit={goToDate} className="flex flex-wrap items-center gap-2">
            <EntryDatePicker
              value={dateInput}
              disabled={!dates}
              onChange={(date) => {
                lookup.current++;
                setDateInput(date);
                setEmptyDate(undefined);
                setNotice('');
              }}
            />
            <Button type="submit" variant="outline" disabled={!dates || !dateInput}>
              Go to date
            </Button>
          </form>
        </div>
        {emptyDate && (
          <div className="flex flex-wrap items-center gap-3 lg:col-span-2">
            <p className="text-sm text-muted">
              No entry for{' '}
              <time dateTime={emptyDate}>{formatEntryDate(emptyDate, { dateStyle: 'long' })}</time>{' '}
              yet.
            </p>
            <Button
              id="write-for-date"
              type="button"
              variant="secondary"
              onClick={() => openDesk(emptyDate, 'write-for-date')}
            >
              Write for this date
            </Button>
          </div>
        )}
      </section>

      <div className="mt-section mb-entry flex flex-wrap items-center justify-between gap-3">
        <div
          role="group"
          aria-label="Diary view"
          className="inline-flex flex-wrap gap-1 rounded-3xl border border-control-border p-1"
        >
          <Button
            type="button"
            variant={view === 'timeline' ? 'default' : 'ghost'}
            aria-pressed={view === 'timeline'}
            onClick={() => switchView('timeline')}
          >
            Timeline
          </Button>
          <Button
            type="button"
            variant={view === 'index' ? 'default' : 'ghost'}
            aria-pressed={view === 'index'}
            onClick={() => switchView('index')}
          >
            Index
          </Button>
        </div>
        {view === 'timeline' && (
          <label className="flex items-center gap-2 text-sm text-muted">
            Sort
            <select
              value={order}
              onChange={(event) => setTimelineOrder(event.target.value === 'asc' ? 'asc' : 'desc')}
              className="diary-control"
            >
              <option value="desc">Newest first</option>
              <option value="asc">Oldest first</option>
            </select>
          </label>
        )}
      </div>
      <p role="status" className={notice ? 'mb-4 text-sm text-muted' : 'sr-only'}>
        {notice}
      </p>
      {loadFailed && (
        <div className="mb-5 flex flex-wrap items-center gap-3 text-sm">
          <p role="alert">Couldn’t load the diary from this browser.</p>
          <Button type="button" variant="outline" onClick={refreshDiary}>
            Retry
          </Button>
        </div>
      )}
      {!dates && !loadFailed && (
        <p role="status" className="text-sm text-muted">
          Opening your diary…
        </p>
      )}
      {dates && orderedDates &&
        (view === 'timeline' ? (
          <DiaryTimeline
            key={order}
            journalId={journalId}
            dates={orderedDates}
            focusDate={focusRequest?.date}
            onFocused={clearFocus}
            onJump={requestEntry}
            onEdit={(date) => openDesk(date, entryControlId(date))}
          />
        ) : (
          <DiaryIndex
            journalId={journalId}
            dates={dates}
            focusDate={focusRequest?.date}
            onFocused={clearFocus}
            todayYear={todayYear}
            year={selectedYear}
            onYearChange={year => { clearFocus(); setIndexYear(year); }}
            onEdit={(date) => openDesk(date, entryControlId(date))}
          />
        ))}
    </div>
  );
}
