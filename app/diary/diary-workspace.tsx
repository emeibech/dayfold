'use client';

import { Add01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState, type SubmitEvent } from 'react';

import { Button, buttonVariants } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import {
  createGuestJournal,
  defaultGuestJournal,
  listGuestJournals,
  type GuestJournal,
} from '@/utils/diary/guest-diary';

import { Diary } from './diary';
import { DiaryShell } from './diary-shell';

function journalHref(journal: GuestJournal) {
  return journal.id === defaultGuestJournal.id
    ? '/diary'
    : `/diary/${encodeURIComponent(journal.id)}`;
}

export function DiaryWorkspace({ diaryId = defaultGuestJournal.id }: { diaryId?: string }) {
  const router = useRouter();
  const [journals, setJournals] = useState<GuestJournal[]>();
  const [loadFailed, setLoadFailed] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [title, setTitle] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    let cancelled = false;
    async function loadJournals() {
      try {
        const savedJournals = await listGuestJournals();
        if (!cancelled) {
          setJournals(savedJournals);
          setLoadFailed(false);
        }
      } catch {
        if (!cancelled) setLoadFailed(true);
      }
    }
    function refreshOnForeground() {
      if (document.visibilityState === 'visible') void loadJournals();
    }
    void loadJournals();
    document.addEventListener('visibilitychange', refreshOnForeground);
    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', refreshOnForeground);
    };
  }, []);

  async function handleCreate(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isCreating) return;
    if (!title.trim()) {
      setNotice('Enter a journal name.');
      return;
    }
    setIsCreating(true);
    setNotice('');
    try {
      const journal = await createGuestJournal(title);
      router.push(journalHref(journal));
    } catch {
      setNotice('Couldn’t create the journal in this browser. Try again.');
      setIsCreating(false);
    }
  }

  const journal =
    diaryId === defaultGuestJournal.id
      ? defaultGuestJournal
      : journals?.find(({ id }) => id === diaryId);

  const navigation = (
    <nav aria-label="Journals" className="flex flex-wrap items-center justify-center gap-2">
      <ul className="flex min-w-0 flex-wrap items-center justify-center gap-2 wrap-anywhere">
          {(journals ?? [defaultGuestJournal]).map((item) => (
            <li key={item.id} className="min-w-0 max-w-full">
              <Link
                href={journalHref(item)}
                aria-current={item.id === diaryId ? 'page' : undefined}
                className={buttonVariants({
                  variant: item.id === diaryId ? 'default' : 'outline',
                  className: 'py-2',
                })}
              >
                {item.title}
              </Link>
            </li>
          ))}
      </ul>
      {journals && (
          <Popover>
            <PopoverTrigger render={<Button variant="outline" />}>
              <HugeiconsIcon icon={Add01Icon} data-icon="inline-start" aria-hidden="true" />
              New journal
            </PopoverTrigger>
            <PopoverContent
              align="end"
              aria-label="New journal"
            >
              <form onSubmit={handleCreate} className="grid gap-2">
                <label htmlFor="journal-title" className="text-sm font-medium">
                  Journal name
                </label>
                <input
                  id="journal-title"
                  required
                  maxLength={80}
                  value={title}
                  disabled={isCreating}
                  onChange={(event) => setTitle(event.target.value)}
                  className="diary-control w-full min-w-0"
                />
                <Button type="submit" disabled={isCreating}>
                  {isCreating ? 'Creating…' : 'Create journal'}
                </Button>
                {notice && (
                  <p role="status" className="text-sm text-muted">
                    {notice}
                  </p>
                )}
              </form>
            </PopoverContent>
          </Popover>
      )}
    </nav>
  );

  return (
    <DiaryShell navigation={navigation}>
      {journal ? (
        <Diary key={journal.id} journal={journal} />
      ) : (
        <section>
          {loadFailed ? (
            <p role="alert">Couldn’t load journals from this browser.</p>
          ) : journals ? (
            <>
              <h1 className="diary-prose text-section leading-tight">Journal not found</h1>
              <p className="mt-2 text-sm text-muted">
                This journal isn’t available in this browser. Pick another journal above.
              </p>
            </>
          ) : (
            <p role="status" className="text-sm text-muted">
              Opening your diary…
            </p>
          )}
        </section>
      )}
    </DiaryShell>
  );
}
