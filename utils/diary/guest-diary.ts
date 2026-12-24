/**
 * Browser-only guest diary backed by IndexedDB for this origin. Nothing is
 * synced to a server. Entries do not expire, but the browser can clear or evict data.
 * Storage operations reject if IndexedDB is unavailable or the operation fails.
 */
import Dexie, { type EntityTable } from "dexie";

import { isWritableEntryDate } from "./entry-date";
import { photoLimit, type Photo, type PhotoDraft } from "./photos";
import { validateSentence } from "./sentence";

/** A locally stored entry. Each journal can have at most one row per date. */
export type GuestEntry = {
  id: string;
  journalId: string;
  /** The day the entry is about (`YYYY-MM-DD`), not the day it was saved. */
  entryDate: string;
  sentence: string;
  photos?: Photo[];
  /** When this row was first saved, in Unix epoch milliseconds. */
  firstSavedAt: number;
};

export type GuestJournal = { id: string; title: string };
export type GuestPreferences = { font: string; size: number; avatar: string | null };

/** Built-in journal, available without a row in the journals table. Treat as read-only. */
export const defaultGuestJournal: GuestJournal = { id: "my-diary", title: "My Diary" };

class GuestDiaryDatabase extends Dexie {
  declare entries: EntityTable<GuestEntry, "id">;
  declare journals: EntityTable<GuestJournal, "id">;
  declare preferences: EntityTable<GuestPreferences & { id: string }, 'id'>;
  declare photoPreviews: EntityTable<{ id: string; blob: Blob }, "id">;
  declare photoImages: EntityTable<{ id: string; blob: Blob }, "id">;

  constructor() {
    super("dayfold-guest");
    this.version(1).stores({ entries: "id, &entryDate, expiresAt" });
    // The original single-journal entries belong to My Diary after the upgrade.
    this.version(2)
      .stores({ entries: "id, &[journalId+entryDate], expiresAt", journals: "id" })
      .upgrade((transaction) => transaction.table("entries").toCollection().modify({
        journalId: defaultGuestJournal.id,
      }));
    this.version(3)
      .stores({ entries: "id, &[journalId+entryDate]", journals: "id" })
      .upgrade((transaction) => transaction.table("entries").toCollection().modify(
        (entry: GuestEntry & { expiresAt?: number }) => { delete entry.expiresAt; },
      ));
    this.version(4).stores({ photoPreviews: 'id', photoImages: 'id' });
    this.version(5).stores({ preferences: 'id' });
  }
}

let database: GuestDiaryDatabase | undefined;

function getDatabase() {
  if (typeof window === "undefined") {
    throw new Error("The guest diary is only available in the browser.");
  }
  return (database ??= new GuestDiaryDatabase());
}

export function readGuestPreferences() {
  return getDatabase().preferences.get('guest');
}

export function saveGuestPreferences(preferences: GuestPreferences) {
  return getDatabase().preferences.put({ ...preferences, id: 'guest' });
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

export async function listGuestDates(journalId: string) {
  const keys = await getDatabase().entries.where('[journalId+entryDate]')
    .between([journalId, Dexie.minKey], [journalId, Dexie.maxKey]).reverse().keys();
  return keys.map(key => (key as [string, string])[1]);
}

export async function readGuestDates(journalId: string, dates: string[]) {
  const entries = await getDatabase().entries.where('[journalId+entryDate]')
    .anyOf(dates.map(date => [journalId, date])).toArray();
  if (entries.length !== dates.length) throw new Error('Entry unavailable.');
  return entries;
}

export function getGuestEntry(journalId: string, entryDate: string) {
  return getDatabase().entries.get({ journalId, entryDate });
}

export function readGuestYear(journalId: string, year: string) {
  return getDatabase().entries.where("[journalId+entryDate]")
    .between([journalId, `${year}-01-01`], [journalId, `${year}-12-31`], true, true).reverse().toArray();
}

export async function readGuestPhoto(id: string, variant: 'preview' | 'image') {
  const db = getDatabase();
  const record = await (variant === 'preview' ? db.photoPreviews : db.photoImages).get(id);
  if (!record) throw new Error('Photo unavailable.');
  return record.blob;
}

/**
 * Saves and returns the entry for a guest journal and calendar date. Rejects
 * unknown journal IDs, invalid `YYYY-MM-DD` dates or dates after local today,
 * and text that fails {@link validateSentence}. Stores the trimmed text.
 *
 * Saving over an existing entry updates its sentence without changing its ID
 * or first-save timestamp. Saving to an empty date creates a new entry.
 */
export async function saveGuestEntry(journalId: string, entryDate: string, sentence: string,
  edit?: { photos: PhotoDraft[]; previous: Photo[] }) {
  if (!isWritableEntryDate(entryDate)) throw new Error("Choose today or an earlier date.");
  const validation = validateSentence(sentence);
  if (validation.error !== undefined) throw new Error(validation.error);
  const headline = validation.sentence;
  const db = getDatabase();

  // Keep the lookup and write atomic so concurrent saves don't both try to insert.
  return db.transaction("rw", [db.entries, db.journals, db.photoPreviews, db.photoImages], async () => {
    if (journalId !== defaultGuestJournal.id && !(await db.journals.get(journalId))) {
      throw new Error("This journal is not available in this browser.");
    }
    const existing = await db.entries.get({ journalId, entryDate });
    const entry: GuestEntry = existing ? { ...existing, sentence: headline } : {
      id: window.crypto.randomUUID(),
      journalId,
      entryDate,
      sentence: headline,
      firstSavedAt: Date.now(),
    };
    if (edit) {
      const before = existing?.photos ?? [];
      const ids = new Set(edit.photos.map(photo => photo.id));
      if (ids.size !== edit.photos.length || ids.size > photoLimit) throw new Error('Invalid photo selection.');
      // Don't remove a photograph another tab added while this draft was open.
      if (before.length !== edit.previous.length || before.some((p, i) => p.id !== edit.previous[i].id)) {
        throw new Error('Photos changed in another tab.');
      }
      for (const { id, files } of edit.photos) {
        if (files) {
          await db.photoPreviews.add({ id, blob: files.preview });
          await db.photoImages.add({ id, blob: files.image });
        } else if (!before.some(photo => photo.id === id)) throw new Error('Unknown photo.');
      }
      const removed = before.map(p => p.id).filter(id => !ids.has(id));
      if (removed.length) {
        await db.photoPreviews.bulkDelete(removed);
        await db.photoImages.bulkDelete(removed);
      }
      entry.photos = edit.photos.map(({ id, width, height }) => ({ id, width, height }));
    }
    await db.entries.put(entry);
    return entry;
  });
}