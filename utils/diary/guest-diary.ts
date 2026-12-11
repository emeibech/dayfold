/**
 * Browser-only guest diary backed by IndexedDB for this origin. Nothing is
 * synced to a server, and the browser can clear or evict data before it expires.
 * Storage operations reject if IndexedDB is unavailable or the operation fails.
 */
import Dexie, { type EntityTable } from "dexie";

import { isWritableEntryDate } from "./entry-date";
import { validateSentence } from "./sentence";

/** A locally stored entry. Each journal can have at most one row per date. */
export type GuestEntry = {
  id: string;
  journalId: string;
  /** The day the entry is about (`YYYY-MM-DD`), not the day it was saved. */
  entryDate: string;
  sentence: string;
  /** When this row was first saved, in Unix epoch milliseconds. */
  firstSavedAt: number;
  /** Expiry cutoff in Unix epoch milliseconds; the entry is expired at this instant. */
  expiresAt: number;
};

export type GuestJournal = { id: string; title: string };

/** Built-in journal, available without a row in the journals table. Treat as read-only. */
export const defaultGuestJournal: GuestJournal = { id: "my-diary", title: "My Diary" };

// If the retention period changes, update the Desk's 180-day notice in app/diary/desk.tsx.
const guestRetentionMs = 180 * 24 * 60 * 60 * 1000;

class GuestDiaryDatabase extends Dexie {
  declare entries: EntityTable<GuestEntry, "id">;
  declare journals: EntityTable<GuestJournal, "id">;

  constructor() {
    super("dayfold-guest");
    this.version(1).stores({ entries: "id, &entryDate, expiresAt" });
    // The original single-journal entries belong to My Diary after the upgrade.
    this.version(2)
      .stores({ entries: "id, &[journalId+entryDate], expiresAt", journals: "id" })
      .upgrade((transaction) => transaction.table("entries").toCollection().modify({
        journalId: defaultGuestJournal.id,
      }));
  }
}

let database: GuestDiaryDatabase | undefined;

function getDatabase() {
  if (typeof window === "undefined") {
    throw new Error("The guest diary is only available in the browser.");
  }
  return (database ??= new GuestDiaryDatabase());
}

/**
 * Deletes expired entries across all guest journals. Expiry does not schedule
 * deletion; call this to reclaim storage even though reads already hide expired rows.
 */
export async function pruneExpiredGuestEntries() {
  await getDatabase().entries.where("expiresAt").belowOrEqual(Date.now()).delete();
}

/** Returns My Diary first, then locally created journals sorted by title in the browser's locale. */
export async function listGuestJournals() {
  const journals = await getDatabase().journals.toArray();
  return [defaultGuestJournal, ...journals.sort((a, b) => a.title.localeCompare(b.title))];
}

/**
 * Creates and returns a local journal with a generated ID and a trimmed title.
 * Duplicate titles are allowed. Rejects unless the trimmed title is 1–80 UTF-16 code units.
 */
export async function createGuestJournal(title: string) {
  const trimmedTitle = title.trim();
  if (!trimmedTitle || trimmedTitle.length > 80) throw new Error("Enter a journal name of 1–80 characters.");
  const db = getDatabase();
  const journal = { id: window.crypto.randomUUID(), title: trimmedTitle };
  await db.journals.add(journal);
  return journal;
}

/**
 * Returns entries for the given journal ID, newest entry date first. Expired
 * rows are omitted without being deleted. An unknown journal ID returns an empty list.
 */
export async function listGuestEntries(journalId: string) {
  const entries = await getDatabase().entries.where("[journalId+entryDate]")
    .between([journalId, Dexie.minKey], [journalId, Dexie.maxKey]).reverse().toArray();
  const now = Date.now();
  return entries.filter((entry) => entry.expiresAt > now);
}

/**
 * Saves and returns the entry for a guest journal and calendar date. Rejects
 * unknown journal IDs, invalid `YYYY-MM-DD` dates or dates after local today,
 * and text that fails {@link validateSentence}. Stores the trimmed text.
 *
 * Saving over an unexpired entry updates its sentence without changing its ID
 * or expiry. If the date is empty or its entry has expired, the save creates a
 * new entry that expires 180 days after this save, regardless of `entryDate`.
 */
export async function saveGuestEntry(journalId: string, entryDate: string, sentence: string) {
  if (!isWritableEntryDate(entryDate)) throw new Error("Choose today or an earlier date.");
  const validation = validateSentence(sentence);
  if (validation.error !== undefined) throw new Error(validation.error);
  const headline = validation.sentence;
  const db = getDatabase();

  // Keep the lookup and write atomic so concurrent saves don't both try to insert.
  return db.transaction("rw", [db.entries, db.journals], async () => {
    if (journalId !== defaultGuestJournal.id && !(await db.journals.get(journalId))) {
      throw new Error("This journal is not available in this browser.");
    }
    const existing = await db.entries.get({ journalId, entryDate });
    const now = Date.now();

    if (existing && existing.expiresAt > now) {
      const entry = { ...existing, sentence: headline };
      await db.entries.put(entry);
      return entry;
    }

    if (existing) await db.entries.delete(existing.id);

    const entry = {
      id: window.crypto.randomUUID(),
      journalId,
      entryDate,
      sentence: headline,
      firstSavedAt: now,
      expiresAt: now + guestRetentionMs,
    };
    await db.entries.add(entry);
    return entry;
  });
}