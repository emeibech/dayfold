import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ChangeEvent,
  type SubmitEvent,
} from 'react';

import { Button } from '@/components/ui/button';
import { usePreferences } from '../preferences-provider';
import { formatEntryDate, isWritableEntryDate } from '@/utils/diary/entry-date';
import type { GuestEntry } from '@/utils/diary/guest-diary';
import type { PhotoDraft } from '@/utils/diary/photos';
import { PhotoEditor } from './photo-editor';
import { sentenceMaxLength, validateSentence } from '@/utils/diary/sentence';

type DeskProps = {
  journalTitle: string;
  entryDate: string;
  entry?: GuestEntry;
  onSave: (entryDate: string, sentence: string, photos: PhotoDraft[]) => Promise<void>;
  onCancel: () => void;
};

function resizeSentenceField(field: HTMLTextAreaElement) {
  const scrollTop = field.scrollTop;
  // Measure without a scrollbar so the temporary height doesn't change wrapping.
  field.style.overflowY = 'hidden';
  field.style.height = '0px';
  const borderHeight = field.offsetHeight - field.clientHeight;
  field.style.height = `${field.scrollHeight + borderHeight}px`;
  field.style.overflowY = '';
  field.scrollTop = scrollTop;
}

export function Desk({ journalTitle, entryDate, entry, onSave, onCancel }: DeskProps) {
  const [sentence, setSentence] = useState(entry?.sentence ?? '');
  const [status, setStatus] = useState<{ message: string; canCopy?: boolean; invalid?: boolean }>();
  const [isSaving, setIsSaving] = useState(false);
  const [photos, setPhotos] = useState<PhotoDraft[]>(entry?.photos ?? []);
  const [processing, setProcessing] = useState(false);
  const sentenceField = useRef<HTMLTextAreaElement>(null);
  const dateLabel = formatEntryDate(entryDate, { dateStyle: 'full' });
  const { preferences } = usePreferences();
  const savedPhotos = entry?.photos ?? [];
  const dirty = processing || sentence !== (entry?.sentence ?? '') || photos.length !== savedPhotos.length ||
    photos.some((photo, index) => photo.id !== savedPhotos[index].id);

  useLayoutEffect(() => {
    if (sentenceField.current && !CSS.supports('field-sizing', 'content')) {
      resizeSentenceField(sentenceField.current);
    }
  }, [sentence, preferences.font, preferences.size]);

  useEffect(() => {
    const field = sentenceField.current;
    if (!field) return;
    field.focus();
    if (CSS.supports('field-sizing', 'content')) return;

    let width = field.offsetWidth;
    let resizeFrame = 0;
    const observer = new ResizeObserver(() => {
      const nextWidth = field.offsetWidth;
      if (nextWidth === width) return;
      width = nextWidth;
      // Changing height during observer delivery can trigger a resize loop warning.
      cancelAnimationFrame(resizeFrame);
      resizeFrame = requestAnimationFrame(() => resizeSentenceField(field));
    });
    observer.observe(field, { box: 'border-box' });
    const resizeAfterLoad = () => resizeSentenceField(field);
    document.fonts.addEventListener('loadingdone', resizeAfterLoad);
    return () => {
      document.fonts.removeEventListener('loadingdone', resizeAfterLoad);
      observer.disconnect();
      cancelAnimationFrame(resizeFrame);
    };
  }, []);

  function handleSentenceChange(event: ChangeEvent<HTMLTextAreaElement>) {
    const field = event.currentTarget;
    const nextSentence = field.value.replace(/[\r\n\u2028\u2029]/gu, ' ');
    if (nextSentence !== field.value) {
      // Replacing each break with one space keeps selection offsets valid.
      const { selectionStart, selectionEnd, selectionDirection } = field;
      field.value = nextSentence;
      field.setSelectionRange(selectionStart, selectionEnd, selectionDirection);
    }
    setSentence(nextSentence);
    setStatus(undefined);
  }

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSaving || processing) return;

    const validation = validateSentence(sentence);
    if (validation.error !== undefined) {
      setStatus({ message: validation.error, invalid: true });
      return;
    }
    if (!isWritableEntryDate(entryDate)) {
      setStatus({ message: 'Choose today or an earlier date.', canCopy: true });
      return;
    }

    setStatus(undefined);
    setIsSaving(true);
    try {
      await onSave(entryDate, validation.sentence, photos);
    } catch {
      setStatus({
        message: 'Couldn’t save on this device. Your draft is still here.',
        canCopy: true,
      });
      setIsSaving(false);
    }
  }

  async function copySentence() {
    try {
      await navigator.clipboard.writeText(sentence);
      setStatus({ message: 'Copied your sentence. It hasn’t been saved.', canCopy: true });
    } catch {
      sentenceField.current?.focus();
      sentenceField.current?.select();
      setStatus({
        message: 'Couldn’t copy automatically. You can copy the selected text.',
        canCopy: true,
      });
    }
  }

  return (
    <section
      aria-labelledby="desk-title"
      className="grid grid-cols-1 items-start gap-entry lg:grid-cols-[1fr_minmax(0,2fr)]"
    >
      <header>
        <p className="diary-eyebrow wrap-anywhere">{journalTitle} / Desk</p>
        <h1 id="desk-title" className="diary-prose mt-3 text-section leading-tight">
          {entry ? 'Edit your entry' : 'A sentence for this day'}
        </h1>
        <p className="mt-2 text-sm text-muted">
          <time dateTime={entryDate}>{dateLabel}</time>
        </p>
      </header>
      <form data-unsaved-entry={dirty || undefined} onSubmit={handleSubmit} className="grid min-w-0 grid-cols-1 gap-3">
        <label htmlFor="desk-sentence" className="text-sm font-medium">
          What sentence would you keep from this day?
        </label>
        <textarea
          ref={sentenceField}
          id="desk-sentence"
          rows={2}
          wrap="soft"
          enterKeyHint="done"
          value={sentence}
          onChange={handleSentenceChange}
          onKeyDown={(event) => {
            // Some browsers report 229 when Enter confirms an IME composition.
            if (event.key !== 'Enter' || event.nativeEvent.isComposing || event.keyCode === 229)
              return;
            event.preventDefault();
            if (!isSaving) event.currentTarget.form?.requestSubmit();
          }}
          maxLength={sentenceMaxLength}
          readOnly={isSaving}
          aria-invalid={status?.invalid}
          aria-describedby="desk-storage desk-status"
          className="entry-field field-sizing-content min-h-[calc(2lh+var(--spacing)*6+2px)] max-h-[calc(5lh+var(--spacing)*6+2px)] w-full min-w-0 resize-none overflow-y-auto rounded-md border border-control-border bg-background px-4 py-3 leading-relaxed wrap-anywhere focus-visible:outline-2 focus-visible:outline-offset-2"
        />
        <div className="flex flex-wrap justify-between gap-x-4 text-xs text-muted">
          <p id="desk-storage">Saved only in this browser, not uploaded to Dayfold.</p>
          <span>
            {sentence.length}/{sentenceMaxLength}
          </span>
        </div>
        <PhotoEditor photos={photos} onChange={setPhotos} disabled={isSaving || processing} onProcessing={setProcessing} />
        <p id="desk-status" role="status" className="text-sm text-muted">
          {isSaving ? 'Saving…' : status?.message}
        </p>
        <div className="flex flex-wrap gap-2">
          <Button type="submit" size="lg" disabled={isSaving || processing}>
            Save entry
          </Button>
          <Button type="button" variant="outline" size="lg" onClick={onCancel} disabled={isSaving}>
            Cancel
          </Button>
          {status?.canCopy && (
            <Button type="button" variant="outline" size="lg" onClick={copySentence}>
              Copy sentence
            </Button>
          )}
        </div>
      </form>
    </section>
  );
}
