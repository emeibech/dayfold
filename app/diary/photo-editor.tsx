import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { photoLimit, preparePhoto, type PhotoDraft } from '@/utils/diary/photos';
import { EntryGallery } from './entry-gallery';

type EditorProps = {
  photos: PhotoDraft[];
  disabled: boolean;
  onChange: (photos: PhotoDraft[]) => void;
  onProcessing: (busy: boolean) => void;
};

export function PhotoEditor({ photos, disabled, onChange, onProcessing }: EditorProps) {
  const input = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState('');
  const job = useRef(0);
  useEffect(() => () => { job.current++; }, []);

  async function add(files: File[]) {
    if (!files.length || disabled) return;
    if (files.length + photos.length > photoLimit) {
      setMessage(`Choose up to ${photoLimit - photos.length} more photos.`);
      return;
    }
    const request = ++job.current;
    onProcessing(true);
    const next = [...photos];
    let failures = 0;
    for (const [i, file] of files.entries()) {
      setMessage(`Preparing photo ${i + 1} of ${files.length}…`);
      try { next.push(await preparePhoto(file)); } catch { failures++; }
      if (job.current !== request) return;
    }
    onChange(next);
    setMessage(failures ? `Couldn’t prepare ${failures} photo(s). Try JPEG, PNG, WebP or AVIF up to 25 MiB and 50 megapixels.` : '');
    onProcessing(false);
  }

  return (
    <fieldset disabled={disabled} className="min-w-0 space-y-2 text-sm">
      <legend className="text-muted">Photos · {photos.length}/{photoLimit}</legend>
      {photos.length > 0 && <>
        <EntryGallery photos={photos} editing />
        {photos.map((photo, i) => (
          <div key={photo.id} className="flex flex-wrap items-center gap-2">
            <span>Photo {i + 1}{i === 0 && ' · Primary'}</span>
            {i > 0 && <Button type="button" variant="ghost" aria-label={`Make photo ${i + 1} primary`}
              onClick={() => onChange([photo, ...photos.filter(p => p !== photo)])}>Make primary</Button>}
            <Button type="button" variant="ghost" aria-label={`Remove photo ${i + 1}`}
              onClick={() => { setMessage(''); onChange(photos.filter(p => p !== photo)); }}>Remove</Button>
          </div>
        ))}
      </>}
      <input hidden type="file" multiple ref={input} accept="image/jpeg,image/png,image/webp,image/avif"
        onChange={event => {
          const files = Array.from(event.currentTarget.files ?? []);
          event.currentTarget.value = '';
          void add(files);
        }} />
      {photos.length < photoLimit && <Button type="button" variant="outline" disabled={disabled} onClick={() => input.current?.click()}>＋ Add photos</Button>}
      <p className="text-xs text-muted">Only optimized copies are saved (up to 2048 px). Keep your originals.</p>
      <p role="status">{message}</p>
    </fieldset>
  );
}