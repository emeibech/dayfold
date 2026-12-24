import { ArrowDown01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';

import { Button, buttonVariants } from '@/components/ui/button';
import {
  Carousel, CarouselContent, CarouselItem, CarouselNext, CarouselPrevious, useCarousel,
} from '@/components/ui/carousel';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { defaultGuestJournal, type GuestJournal } from '@/utils/diary/guest-diary';

const carouselLimit = 20;

type JournalProps = { journals: GuestJournal[]; diaryId: string };

export function journalHref(journal: GuestJournal) {
  return journal.id === defaultGuestJournal.id
    ? '/diary'
    : `/diary/${encodeURIComponent(journal.id)}`;
}

export function JournalNavigation({ journals, diaryId }: JournalProps) {
  if (journals.length > carouselLimit) {
    return <JournalPicker journals={journals} diaryId={diaryId} />;
  }

  return <JournalStrip journals={journals} diaryId={diaryId} />;
}

function JournalStrip({ journals, diaryId }: JournalProps) {
  const strip = useRef<HTMLDivElement>(null);
  const [overflow, setOverflow] = useState(false);

  useEffect(() => {
    const row = strip.current;
    if (!row) return;
    // Measure the unconstrained tabs against the entire row, not the space left after arrows.
    const tabs = Array.from(row.querySelectorAll<HTMLElement>('a'));
    const observer = new ResizeObserver(() => {
      const width = tabs.reduce((sum, tab) => sum + tab.getBoundingClientRect().width, 0);
      const gap = parseFloat(getComputedStyle(row).columnGap);
      setOverflow(width + gap * (tabs.length - 1) > row.clientWidth + 1);
    });
    observer.observe(row);
    tabs.forEach(tab => observer.observe(tab));
    return () => observer.disconnect();
  }, [journals]);

  return (
    <div ref={strip} className="min-w-0 gap-2">
    <Carousel
      aria-label="Journal links"
      className={overflow ? 'px-11' : undefined}
      opts={{
        align: 'start',
        slidesToScroll: 'auto',
        breakpoints: { '(prefers-reduced-motion: reduce)': { duration: 0 } },
      }}
    >
      <CarouselContent className="-ml-2 touch-pan-y items-center">
        {journals.map((journal) => (
          <CarouselItem key={journal.id} className="basis-auto pl-2">
            <Link
              href={journalHref(journal)}
              aria-current={journal.id === diaryId ? 'page' : undefined}
              title={journal.title}
              className={buttonVariants({
                variant: journal.id === diaryId ? 'default' : 'outline',
                className: 'align-middle focus-visible:ring-inset',
              })}
            >
              <span className="max-w-[min(22ch,30vw)] truncate">{journal.title}</span>
            </Link>
          </CarouselItem>
        ))}
      </CarouselContent>
      <JournalArrows activeIndex={journals.findIndex(journal => journal.id === diaryId)} />
    </Carousel>
    </div>
  );
}

function JournalArrows({ activeIndex }: { activeIndex: number }) {
  const { api, canScrollPrev, canScrollNext } = useCarousel();

  useEffect(() => {
    if (!api || activeIndex < 0) return;
    function revealJournal() {
      if (!api) return;
      // Variable-width pages mean a journal index isn't necessarily a snap index.
      const page = api.internalEngine().slideRegistry.findIndex(group => group.includes(activeIndex));
      if (page >= 0) api.scrollTo(page, true);
    }
    revealJournal();
    api.on('reInit', revealJournal);
    return () => { api.off('reInit', revealJournal); };
  }, [api, activeIndex]);

  return (
    <>
      {canScrollPrev && (
        <CarouselPrevious aria-label="Previous journals" variant="ghost" size="icon-lg"
          className="left-0 bg-background shadow-[0.6rem_0_0.6rem_var(--background)]" />
      )}
      {canScrollNext && (
        <CarouselNext aria-label="Next journals" variant="ghost" size="icon-lg"
          className="right-0 bg-background shadow-[-0.6rem_0_0.6rem_var(--background)]" />
      )}
    </>
  );
}

function JournalPicker({ journals, diaryId }: JournalProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const current = journals.find(journal => journal.id === diaryId);
  const search = query.trim().toLocaleLowerCase();
  const matches = journals.filter(journal => journal.title.toLocaleLowerCase().includes(search));

  function changeOpen(next: boolean) {
    setOpen(next);
    if (!next) setQuery('');
  }

  return (
    <Popover open={open} onOpenChange={changeOpen}>
      <PopoverTrigger render={<Button variant="outline" className="min-w-0 shrink" />}>
        <span className="sr-only">Switch journal: </span>
        <span className="max-w-[22ch] truncate">{current?.title ?? 'Journals'}</span>
        <HugeiconsIcon icon={ArrowDown01Icon} aria-hidden="true" />
      </PopoverTrigger>
      <PopoverContent aria-label="Switch journal" className="gap-2 p-2">
        <input
          type="search"
          aria-label="Search journals"
          placeholder="Search journals…"
          className="diary-control w-full min-w-0"
          value={query}
          onChange={event => setQuery(event.target.value)}
        />
        <ul className="max-h-[50svh] overflow-y-auto overscroll-contain">
          {matches.map(journal => (
            <li key={journal.id}>
              <Link
                href={journalHref(journal)}
                aria-current={journal.id === diaryId ? 'page' : undefined}
                onNavigate={() => changeOpen(false)}
                className="flex min-h-11 items-center justify-between gap-2 rounded-xl px-3 wrap-anywhere hover:bg-secondary focus-visible:outline-2 focus-visible:-outline-offset-2 aria-[current=page]:bg-secondary"
              >
                {journal.title}
                {journal.id === diaryId && <span aria-hidden="true">✓</span>}
              </Link>
            </li>
          ))}
        </ul>
        {!matches.length && <p role="status" className="p-2 text-muted">No matching journals.</p>}
      </PopoverContent>
    </Popover>
  );
}