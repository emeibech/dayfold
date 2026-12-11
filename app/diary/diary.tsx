"use client";

import { useCallback, useEffect, useRef, useState, type SubmitEvent } from "react";

import { Button } from "@/components/ui/button";
import { formatEntryDate, isWritableEntryDate, localEntryDate } from "@/utils/diary/entry-date";
import { listGuestEntries, pruneExpiredGuestEntries, saveGuestEntry, type GuestEntry, type GuestJournal } from "@/utils/diary/guest-diary";

import { Desk } from "./desk";
import { entryControlId } from "./diary-entries";
import { DiaryIndex } from "./diary-index";
import { Scrapbook } from "./scrapbook";

const scrapbookOrderKey = "dayfold-scrapbook-order";
const maxTimeoutMs = 2_147_483_647;

export function Diary({ journal }: { journal: GuestJournal }) {
  const journalId = journal.id;
  const [entries, setEntries] = useState<GuestEntry[]>();
  const [loadFailed, setLoadFailed] = useState(false);
  const [today, setToday] = useState("");
  const [view, setView] = useState<"scrapbook" | "index">("scrapbook");
  const [order, setOrder] = useState<"desc" | "asc">("desc");
  const [indexYear, setIndexYear] = useState<string>();
  const [dateInput, setDateInput] = useState("");
  const [emptyDate, setEmptyDate] = useState<string>();
  const [desk, setDesk] = useState<{ date: string; entry?: GuestEntry; returnFocus: string }>();
  const [notice, setNotice] = useState("");
  const [focusRequest, setFocusRequest] = useState<{ id: string }>();
  const refreshGeneration = useRef(0);

  const refreshDiary = useCallback(async () => {
    const generation = ++refreshGeneration.current;
    setToday(localEntryDate());
    setLoadFailed(false);

    try {
      await pruneExpiredGuestEntries();
      const liveEntries = await listGuestEntries(journalId);
      if (generation === refreshGeneration.current) setEntries(liveEntries);
    } catch {
      if (generation === refreshGeneration.current) {
        const now = Date.now();
        setEntries((previous) => previous?.filter((entry) => entry.expiresAt > now));
        setLoadFailed(true);
      }
    }
  }, [journalId]);

  useEffect(() => {
    try {
      if (localStorage.getItem(scrapbookOrderKey) === "asc") setOrder("asc");
    } catch {
      // Sorting still works for the current visit.
    }
    void refreshDiary();

    function refreshOnForeground() {
      if (document.visibilityState === "visible") void refreshDiary();
    }

    document.addEventListener("visibilitychange", refreshOnForeground);
    return () => {
      refreshGeneration.current++;
      document.removeEventListener("visibilitychange", refreshOnForeground);
    };
  }, [refreshDiary]);

  useEffect(() => {
    if (!entries?.length) return;
    const nextExpiry = Math.min(...entries.map((entry) => entry.expiresAt));

    function hideExpiredEntries() {
      const now = Date.now();
      setEntries((previous) => previous?.filter((entry) => entry.expiresAt > now));
    }

    const timer = window.setTimeout(hideExpiredEntries, Math.min(maxTimeoutMs, Math.max(0, nextExpiry - Date.now())));
    return () => window.clearTimeout(timer);
  }, [entries]);

  useEffect(() => {
    if (!focusRequest) return;
    (document.getElementById(focusRequest.id) ?? document.getElementById("write-today"))?.focus();
  }, [focusRequest]);

  function openDesk(date: string, returnFocus: string) {
    const entry = entries?.find((candidate) => candidate.entryDate === date && candidate.expiresAt > Date.now());
    setNotice("");
    setDesk({ date, entry, returnFocus });
  }

  function goToDate(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!isWritableEntryDate(dateInput)) {
      setEmptyDate(undefined);
      setNotice("Choose today or an earlier date.");
      return;
    }

    setNotice("");
    const existing = entries?.find((entry) => entry.entryDate === dateInput && entry.expiresAt > Date.now());
    if (!existing) {
      setEmptyDate(dateInput);
      setFocusRequest({ id: "write-for-date" });
      return;
    }

    setEmptyDate(undefined);
    if (view === "index") setIndexYear(dateInput.slice(0, 4));
    setFocusRequest({ id: entryControlId(dateInput) });
  }

  async function saveFromDesk(date: string, sentence: string) {
    const saved = await saveGuestEntry(journalId, date, sentence);
    // An older foreground read must not replace this committed save in the UI.
    refreshGeneration.current++;
    const now = Date.now();
    setEntries((previous) => [
      ...(previous ?? []).filter((entry) => entry.entryDate !== date && entry.expiresAt > now),
      saved,
    ].sort((a, b) => b.entryDate.localeCompare(a.entryDate)));
    setLoadFailed(false);
    setEmptyDate(undefined);
    if (view === "index") setIndexYear(date.slice(0, 4));
    setDesk(undefined);
    setNotice("Saved on this device.");
    setFocusRequest({ id: entryControlId(date) });
  }

  function changeOrder(newOrder: "desc" | "asc") {
    setOrder(newOrder);
    try {
      localStorage.setItem(scrapbookOrderKey, newOrder);
    } catch {
      // Only the preference, never diary content, goes in localStorage.
    }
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
          setFocusRequest({ id: desk.returnFocus });
        }}
      />
    );
  }

  const todayYear = today.slice(0, 4);
  const selectedYear = indexYear ?? entries?.[0]?.entryDate.slice(0, 4) ?? todayYear;

  return (
    <div className="mx-auto max-w-3xl">
      <section aria-labelledby="diary-title" className="border-b border-line pb-6">
        <p className="diary-eyebrow flex items-center gap-2">
          <span aria-hidden="true" className="size-2 rounded-full bg-accent" /> Private · this browser
        </p>
        <h1 id="diary-title" className="diary-prose mt-3 text-5xl tracking-tight wrap-break-word sm:text-6xl">{journal.title}</h1>
        <p className="mt-2 text-sm text-muted">Your day in a sentence.</p>
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <Button id="write-today" type="button" size="lg" disabled={!entries} onClick={() => openDesk(localEntryDate(), "write-today")}>
            Write today
          </Button>
          <form onSubmit={goToDate} className="flex flex-wrap items-center gap-2">
            <label htmlFor="diary-date" className="sr-only">Date to go to</label>
            <input id="diary-date" type="date" min="0001-01-01" max={today || undefined} required disabled={!entries} value={dateInput} onChange={(event) => { setDateInput(event.target.value); setEmptyDate(undefined); setNotice(""); }} className="diary-control" />
            <Button type="submit" variant="outline" disabled={!entries}>Go to date</Button>
          </form>
        </div>
        {emptyDate && (
          <div className="mt-4 flex flex-wrap items-center gap-3 rounded-lg border border-line bg-surface p-3">
            <p className="text-sm text-muted">No entry for <time dateTime={emptyDate}>{formatEntryDate(emptyDate, { dateStyle: "long" })}</time> yet.</p>
            <Button id="write-for-date" type="button" variant="secondary" onClick={() => openDesk(emptyDate, "write-for-date")}>
              Write for this date
            </Button>
          </div>
        )}
      </section>

      <div className="my-5 flex flex-wrap items-center justify-between gap-3">
        <div role="group" aria-label="Diary view" className="inline-flex gap-1 rounded-full border border-line bg-surface p-1">
          <Button type="button" variant={view === "scrapbook" ? "secondary" : "ghost"} aria-pressed={view === "scrapbook"} onClick={() => setView("scrapbook")}>Scrapbook</Button>
          <Button type="button" variant={view === "index" ? "secondary" : "ghost"} aria-pressed={view === "index"} onClick={() => setView("index")}>Index</Button>
        </div>
        {view === "scrapbook" && (
          <label className="flex items-center gap-2 text-sm text-muted">
            Sort
            <select value={order} onChange={(event) => changeOrder(event.target.value === "asc" ? "asc" : "desc")} className="diary-control">
              <option value="desc">Newest first</option>
              <option value="asc">Oldest first</option>
            </select>
          </label>
        )}
      </div>
      <p role="status" className={notice ? "mb-4 text-sm text-muted" : "sr-only"}>{notice}</p>
      {loadFailed && (
        <div className="mb-5 flex flex-wrap items-center gap-3 text-sm">
          <p role="alert">Couldn’t load the diary from this browser.</p>
          <Button type="button" variant="outline" onClick={() => void refreshDiary()}>Retry</Button>
        </div>
      )}
      {!entries && !loadFailed && <p role="status" className="text-sm text-muted">Opening your diary…</p>}
      {entries && (view === "scrapbook" ? (
        <Scrapbook entries={order === "asc" ? [...entries].reverse() : entries} onEdit={(date) => openDesk(date, entryControlId(date))} />
      ) : (
        <DiaryIndex entries={entries} todayYear={todayYear} year={selectedYear} onYearChange={setIndexYear} onEdit={(date) => openDesk(date, entryControlId(date))} />
      ))}
    </div>
  );
}