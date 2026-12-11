import { useEffect, useRef, useState, type SubmitEvent } from "react";

import { Button } from "@/components/ui/button";
import { formatEntryDate, isWritableEntryDate } from "@/utils/diary/entry-date";
import type { GuestEntry } from "@/utils/diary/guest-diary";
import { sentenceMaxLength, validateSentence } from "@/utils/diary/sentence";

type DeskProps = {
  journalTitle: string;
  entryDate: string;
  entry?: GuestEntry;
  onSave: (entryDate: string, sentence: string) => Promise<void>;
  onCancel: () => void;
};

export function Desk({ journalTitle, entryDate, entry, onSave, onCancel }: DeskProps) {
  const [sentence, setSentence] = useState(entry?.sentence ?? "");
  const [status, setStatus] = useState<{ message: string; canCopy?: boolean; invalid?: boolean }>();
  const [isSaving, setIsSaving] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const dateLabel = formatEntryDate(entryDate, { dateStyle: "full" });

  useEffect(() => {
    input.current?.focus();
  }, []);

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSaving) return;

    const validation = validateSentence(sentence);
    if (validation.error !== undefined) {
      setStatus({ message: validation.error, invalid: true });
      return;
    }
    if (!isWritableEntryDate(entryDate)) {
      setStatus({ message: "Choose today or an earlier date.", canCopy: true });
      return;
    }

    setStatus(undefined);
    setIsSaving(true);
    try {
      await onSave(entryDate, validation.sentence);
    } catch {
      setStatus({ message: "Couldn’t save on this device. Your draft is still here.", canCopy: true });
      setIsSaving(false);
    }
  }

  async function copySentence() {
    try {
      await navigator.clipboard.writeText(sentence);
      setStatus({ message: "Copied your sentence. It hasn’t been saved.", canCopy: true });
    } catch {
      input.current?.focus();
      input.current?.select();
      setStatus({ message: "Couldn’t copy automatically. You can copy the selected text.", canCopy: true });
    }
  }

  return (
    <section aria-labelledby="desk-title" className="mx-auto max-w-2xl rounded-2xl border border-line bg-surface p-6 sm:p-10">
      <p className="diary-eyebrow wrap-break-word">{journalTitle} / Desk</p>
      <h1 id="desk-title" className="diary-prose mt-3 text-3xl sm:text-4xl">
        {entry ? "Edit your entry" : "A sentence for this day"}
      </h1>
      <p className="mt-2 text-sm text-muted"><time dateTime={entryDate}>{dateLabel}</time></p>
      <form onSubmit={handleSubmit} className="mt-8 grid gap-3">
        <label htmlFor="desk-sentence" className="text-sm font-medium">
          What sentence would you keep from this day?
        </label>
        <input
          ref={input}
          id="desk-sentence"
          type="text"
          value={sentence}
          onChange={(event) => {
            setSentence(event.target.value);
            setStatus(undefined);
          }}
          maxLength={sentenceMaxLength}
          readOnly={isSaving}
          aria-invalid={status?.invalid}
          aria-describedby="desk-retention desk-status"
          className="diary-prose min-w-0 rounded-md border border-control-border bg-background px-4 py-3 text-xl focus-visible:outline-2 focus-visible:outline-offset-2"
        />
        <div className="flex flex-wrap justify-between gap-x-4 text-xs text-muted">
          <p id="desk-retention">Saved in this browser for up to 180 days.</p>
          <span>{sentence.length}/{sentenceMaxLength}</span>
        </div>
        {entry && (
          <p className="text-xs text-muted">
            Expires <time dateTime={new Date(entry.expiresAt).toISOString()}>{new Date(entry.expiresAt).toLocaleDateString()}</time>.
          </p>
        )}
        <p id="desk-status" role="status" className="text-sm text-muted">
          {isSaving ? "Saving…" : status?.message}
        </p>
        <div className="flex flex-wrap gap-2">
          <Button type="submit" size="lg" disabled={isSaving}>Save entry</Button>
          <Button type="button" variant="ghost" size="lg" onClick={onCancel} disabled={isSaving}>Cancel</Button>
          {status?.canCopy && <Button type="button" variant="outline" size="lg" onClick={copySentence}>Copy sentence</Button>}
        </div>
      </form>
    </section>
  );
}