import { useEffect, useState } from 'react';
import { readGuestPhoto } from '@/utils/diary/guest-diary';
import { previewSize, type PhotoDraft } from '@/utils/diary/photos';

const maxRequests = 4;
const previewBudget = 32 * 1024 * 1024;
const previews = new Map<string, { blob: Blob; cost: number }>();
let bytes = 0;
let running = 0;
const queue: Array<() => void> = [];
const pending = new Map<string, Promise<Blob>>();

function remember(photo: PhotoDraft, blob: Blob) {
  const scale = Math.min(1, previewSize / Math.max(photo.width, photo.height));
  const cost = blob.size + Math.ceil(photo.width * scale) * Math.ceil(photo.height * scale) * 4;
  previews.set(photo.id, { blob, cost });
  bytes += cost;
  for (const [id, preview] of previews) {
    if (bytes <= previewBudget) break;
    bytes -= preview.cost;
    previews.delete(id);
  }
}

function requestPhoto(photo: PhotoDraft, full: boolean, deliver: (blob?: Blob) => void) {
  const variant = full ? 'image' : 'preview';
  const key = `${variant}:${photo.id}`;
  let cancelled = false;
  function start() {
    const cached = !full && previews.get(photo.id);
    if (cached) {
      previews.delete(photo.id);
      previews.set(photo.id, cached);
      deliver(cached.blob);
    } else {
      let read = pending.get(key);
      if (!read) {
        running++;
        read = readGuestPhoto(photo.id, variant).then(blob => {
          if (!full) remember(photo, blob);
          return blob;
        }).finally(() => {
          pending.delete(key);
          running--;
          pump();
        });
        pending.set(key, read);
      }
      read.then(blob => { if (!cancelled) deliver(blob); }, () => { if (!cancelled) deliver(); });
    }
  }
  function pump() {
    while (running < maxRequests && queue.length) queue.shift()!();
  }
  if (photo.files) deliver(photo.files[variant]);
  else {
    if (full) queue.unshift(start);
    else queue.push(start);
    pump();
  }
  return () => {
    cancelled = true;
    const index = queue.indexOf(start);
    if (index >= 0) queue.splice(index, 1);
  };
}

export function PhotoImage({ photo, full = false }: { photo: PhotoDraft; full?: boolean }) {
  const [src, setSrc] = useState<string | null>();
  useEffect(() => {
    let url: string | undefined;
    const cancel = requestPhoto(photo, full, blob => {
      if (blob) url = URL.createObjectURL(blob);
      setSrc(url ?? null);
    });
    return () => {
      cancel();
      if (url) URL.revokeObjectURL(url);
    };
  }, [photo, full]);
  if (src === null) return <span className="text-xs wrap-anywhere">Photo unavailable</span>;
  if (!src) return <span className="sr-only">Loading photo…</span>;
  // Object URLs are already sized on device and must never go through a remote optimizer.
  // eslint-disable-next-line @next/next/no-img-element
  return <img alt="" src={src} decoding="async" onError={() => setSrc(null)} className={full ? 'size-full object-contain' : 'size-full object-cover'} />;
}