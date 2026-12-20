import { Dialog } from '@base-ui/react/dialog';
import { ArrowLeft01Icon, ArrowRight01Icon, Cancel01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useEffect, useRef, useState } from 'react';
import { LayoutGrid } from '@/components/ui/layout-grid';
import type { PhotoDraft } from '@/utils/diary/photos';
import { PhotoImage } from './photo-image';

const viewerControl = 'grid size-11 shrink-0 cursor-pointer place-items-center rounded-full transition-colors hover:bg-black/20 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-white sm:size-13';

export function EntryGallery({ photos, editing = false }: { photos: PhotoDraft[]; editing?: boolean }) {
  const container = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [near, setNear] = useState(editing);
  const [selectedId, setSelectedId] = useState<string>();
  const selected = photos.findIndex(photo => photo.id === selectedId);
  useEffect(() => {
    if (editing || !container.current) return;
    const observer = new IntersectionObserver(([entry]) => setNear(entry.isIntersecting), {
      rootMargin: `${window.innerHeight}px 0px`,
    });
    observer.observe(container.current);
    return () => observer.disconnect();
  }, [editing]);

  function step(delta: number) {
    setSelectedId(photos[(selected + delta + photos.length) % photos.length].id);
  }
  const buttons = photos.map((photo, index) => (
    <button key={photo.id} type="button" aria-label={`Open photo ${index + 1} of ${photos.length}`}
      aria-haspopup="dialog" className={`relative min-h-0 min-w-0 cursor-zoom-in overflow-hidden rounded-md bg-secondary focus-visible:outline-2 focus-visible:outline-offset-2 ${editing ? 'aspect-square' : ''}`}
      onClick={event => { trigger.current = event.currentTarget; setSelectedId(photo.id); }}>
      <span className="absolute inset-0 flex items-center justify-center">
        {near && <PhotoImage photo={photo} />}
      </span>
    </button>
  ));
  return (
    <div ref={container} className={editing ? 'grid grid-cols-5 gap-2' : 'mt-5 max-w-[48ch] text-reading'}>
      {editing ? buttons : <LayoutGrid>{buttons}</LayoutGrid>}
      <Dialog.Root open={selected >= 0} onOpenChange={open => { if (!open) setSelectedId(undefined); }}>
        <Dialog.Portal>
          <Dialog.Backdrop className="fixed inset-0 z-50 bg-black/85" />
          <Dialog.Popup finalFocus={trigger} className="fixed inset-0 z-50 grid grid-rows-[auto_minmax(0,1fr)] text-white outline-none"
            onKeyDown={event => {
              if (event.key === 'ArrowRight') step(1);
              if (event.key === 'ArrowLeft') step(-1);
            }}>
            <div className="flex items-center justify-between pt-2 pr-2 pl-4 sm:pt-4 sm:pr-4">
              <Dialog.Title aria-live="polite" className="text-xs tabular-nums text-white/80">
                <span className="sr-only">Photo </span>{selected + 1} of {photos.length}
              </Dialog.Title>
              <Dialog.Close aria-label="Close photo viewer" className={viewerControl}>
                <HugeiconsIcon icon={Cancel01Icon} className="size-9" aria-hidden="true" />
              </Dialog.Close>
            </div>
            <div className={`flex min-h-0 min-w-0 items-center ${photos.length > 1 ? 'px-2 sm:px-4' : ''}`}>
              {photos.length > 1 && (
                <button type="button" aria-label="Previous photo" className={viewerControl} onClick={() => step(-1)}>
                  <HugeiconsIcon icon={ArrowLeft01Icon} className="size-8" aria-hidden="true" />
                </button>
              )}
              <div className="flex h-full min-w-0 flex-1 items-center justify-center">
                {selected >= 0 && <PhotoImage key={photos[selected].id} full photo={photos[selected]} />}
              </div>
              {photos.length > 1 && (
                <button type="button" aria-label="Next photo" className={viewerControl} onClick={() => step(1)}>
                  <HugeiconsIcon icon={ArrowRight01Icon} className="size-8" aria-hidden="true" />
                </button>
              )}
            </div>
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  );
}