'use client';

import { useEffect, useRef, useState, type SubmitEvent } from 'react';
import { flushSync } from 'react-dom';

import { Button } from '@/components/ui/button';
import { formatEntryDate, isWritableEntryDate, localEntryDate } from '@/utils/diary/entry-date';
import {
  readLocalVault,
  readVaultEntries,
  writeLocalVault,
  type LocalVault,
  type VaultEntry,
} from '@/utils/diary/local-vault';
import { sentenceMaxLength, validateSentence } from '@/utils/diary/sentence';
import {
  createVault,
  maxVaultBackupBytes,
  parseVaultBackup,
  recoverVault,
  sealDiary,
  unlockVault,
  type VaultKey,
} from '@/utils/diary/vault-crypto';
import { canTryVaultPasskey, enrollVaultPasskey, getVaultPrf } from '@/utils/diary/vault-passkey';

import { EntryDatePicker } from '../entry-date-picker';

type VaultStatus = 'loading' | 'new' | 'locked' | 'unavailable';
type Session = { record: LocalVault; key: VaultKey; entries: VaultEntry[]; recoveryCode?: string };

const inputClass =
  'block w-full rounded-lg border border-control-border bg-background px-3 py-2 focus-visible:outline-2';

function downloadBackup({ backup }: LocalVault) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(backup)], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'dayfold-vault.json';
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function VaultWorkspace() {
  const [status, setStatus] = useState<VaultStatus>('loading');
  const [session, setSession] = useState<Session>();
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const operation = useRef<AbortController | null>(null);
  const recoveryInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let active = true;
    async function loadStorage() {
      if (!canTryVaultPasskey()) {
        setStatus('unavailable');
        return;
      }
      try {
        const record = await readLocalVault();
        if (active) setStatus(record ? 'locked' : 'new');
      } catch {
        if (!active) return;
        setStatus('unavailable');
        setNotice('Dayfold couldn’t open storage in this browser.');
      }
    }
    function onPageHide() {
      // Remove plaintext from the document before a history snapshot can retain it.
      if (recoveryInput.current) recoveryInput.current.value = '';
      flushSync(() => {
        operation.current?.abort();
        operation.current = null;
        setBusy(false);
        setSession(undefined);
        setNotice('');
      });
    }
    function onPageShow(event: PageTransitionEvent) {
      // Reconcile a setup or restore that committed just as the page was hidden.
      if (event.persisted) void loadStorage();
    }
    void Promise.resolve().then(() => {
      if (active) void loadStorage();
    });
    window.addEventListener('pagehide', onPageHide);
    window.addEventListener('pageshow', onPageShow);
    return () => {
      active = false;
      operation.current?.abort();
      operation.current = null;
      window.removeEventListener('pagehide', onPageHide);
      window.removeEventListener('pageshow', onPageShow);
    };
  }, []);

  async function run(action: (signal: AbortSignal) => Promise<void>, fallback: string) {
    if (operation.current) return;
    const controller = new AbortController();
    const { signal } = controller;
    operation.current = controller;
    setBusy(true);
    setNotice('');
    try {
      await action(signal);
    } catch (error) {
      if (!signal.aborted)
        setNotice(
          error instanceof Error && !(error instanceof DOMException) ? error.message : fallback,
        );
    } finally {
      if (operation.current === controller) {
        operation.current = null;
        setBusy(false);
      }
    }
  }

  function startVault() {
    void run(async (signal) => {
      const { credential, prf } = await enrollVaultPasskey(signal);
      const { backup, key, device, recoveryCode } = await createVault(prf);
      if (signal.aborted) return;
      const record: LocalVault = {
        slot: 'diary',
        revision: crypto.randomUUID(),
        backup,
        credential,
        device,
      };
      await writeLocalVault(record, undefined);
      if (signal.aborted) return;
      setStatus('locked');
      setSession({ record, key, entries: [], recoveryCode });
    }, 'Couldn’t create the vault. Check your device verification and try again.');
  }

  function unlock() {
    void run(async (signal) => {
      const record = await readLocalVault();
      if (!record)
        throw new Error('No local vault was found. Reload this page to restore a backup.');
      const key = await unlockVault(
        record.backup.id,
        record.device,
        await getVaultPrf(record.credential, signal),
      );
      const entries = await readVaultEntries(record.backup, key);
      if (!signal.aborted) setSession({ record, key, entries });
    }, 'Couldn’t unlock the vault. Use the passkey you set it up with, or restore an encrypted backup in a fresh browser profile.');
  }

  function restore(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const file = fields.get('backup');
    const code = recoveryInput.current?.value;
    if (!(file instanceof File) || !file.size || file.size > maxVaultBackupBytes || !code?.trim()) {
      setNotice('Choose an encrypted Dayfold backup and enter its recovery code.');
      return;
    }
    void run(async (signal) => {
      const backup = parseVaultBackup(await file.text());
      if (signal.aborted) return;
      const { credential, prf } = await enrollVaultPasskey(signal);
      const { device, key } = await recoverVault(backup, code, prf);
      const entries = await readVaultEntries(backup, key);
      if (signal.aborted) return;
      const record: LocalVault = {
        slot: 'diary',
        revision: crypto.randomUUID(),
        backup,
        credential,
        device,
      };
      await writeLocalVault(record, undefined);
      if (signal.aborted) return;
      setStatus('locked');
      setSession({ record, key, entries });
      setNotice('Backup restored on this device. The two copies do not sync.');
    }, 'Couldn’t restore the vault. Check the backup, recovery code, and device verification.');
  }

  function saveEntry(date: string, draft: string) {
    if (!session || operation.current) return;
    const validation = validateSentence(draft);
    if (!isWritableEntryDate(date)) {
      setNotice('Choose today or an earlier date.');
      return;
    }
    if (validation.error !== undefined) {
      setNotice(validation.error);
      return;
    }
    const sentence = validation.sentence;
    const { record, key } = session;
    const entries = [
      ...session.entries.filter((entry) => entry.date !== date),
      { date, sentence },
    ].sort((a, b) => b.date.localeCompare(a.date));
    void run(async (signal) => {
      const diary = await sealDiary(record.backup.id, key, entries);
      if (signal.aborted) return;
      const next = {
        ...record,
        revision: crypto.randomUUID(),
        backup: { ...record.backup, diary },
      };
      await writeLocalVault(next, record.revision);
      if (signal.aborted) return;
      setSession({ ...session, record: next, entries });
      setNotice('Saved encrypted on this device. Download a new backup to include this change.');
    }, 'Couldn’t save this entry. Your text is still in the editor.');
  }

  return (
    <section className="mx-auto max-w-3xl space-y-5">
      <h1 className="diary-prose text-4xl">Private vault</h1>
      <p className="text-sm text-muted">
        An experimental diary stored encrypted in this browser. No account, sync, or sharing. The
        separate guest diary is not encrypted.
      </p>
      {status === 'loading' && <p role="status">Opening local storage…</p>}
      {status === 'unavailable' && !notice && (
        <p>The vault needs a secure connection and a browser with passkey support.</p>
      )}
      {status === 'new' && (
        <div className="space-y-4 rounded-3xl border border-line bg-surface p-5">
          <p>
            Use a compatible passkey to unlock with your device PIN or biometrics. Some devices ask
            twice during setup.
          </p>
          <Button type="button" disabled={busy} onClick={startVault}>
            Set up device unlock
          </Button>
          <details className="border-t border-line pt-3">
            <summary className="cursor-pointer">Restore an encrypted backup instead</summary>
            <form className="mt-4 space-y-3" onSubmit={restore}>
              <label className="block">
                Backup file
                <input
                  className={inputClass}
                  type="file"
                  name="backup"
                  accept=".json,application/json"
                  required
                  disabled={busy}
                />
              </label>
              <label className="block">
                Recovery code
                <input
                  ref={recoveryInput}
                  className={inputClass}
                  type="password"
                  autoComplete="off"
                  required
                  disabled={busy}
                />
              </label>
              <Button type="submit" disabled={busy}>
                Restore and set up device unlock
              </Button>
            </form>
          </details>
        </div>
      )}
      {status === 'locked' && !session && (
        <div className="space-y-3">
          <Button type="button" disabled={busy} onClick={unlock}>
            Unlock with device
          </Button>
          <p className="text-sm text-muted">
            If you lose this passkey, use your encrypted backup and recovery code in a fresh browser
            profile.
          </p>
        </div>
      )}
      {session && (
        <>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={() => downloadBackup(session.record)}
            >
              Download encrypted backup
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={() => {
                setSession(undefined);
                setNotice('');
              }}
            >
              Lock vault
            </Button>
          </div>
          {session.recoveryCode && (
            <aside className="space-y-2 rounded-xl border border-line bg-surface p-4">
              <h2 className="font-semibold">Save your recovery code before locking</h2>
              <p className="text-sm text-muted">
                This code is shown only now. Store it separately from the backup. You need both to
                restore your diary, and a new backup after changes.
              </p>
              <code className="break-all">{session.recoveryCode}</code>
            </aside>
          )}
          <VaultEditor entries={session.entries} busy={busy} saveEntry={saveEntry} />
        </>
      )}
      {notice && (
        <p role="status" className="text-sm">
          {notice}
        </p>
      )}
      {busy && (
        <p role="status" className="text-sm text-muted">
          Working…
        </p>
      )}
    </section>
  );
}

function VaultEditor({
  entries,
  busy,
  saveEntry,
}: {
  entries: VaultEntry[];
  busy: boolean;
  saveEntry: (date: string, draft: string) => void;
}) {
  const [date, setDate] = useState(localEntryDate);
  const [draft, setDraft] = useState<string>();
  const savedSentence = entries.find((entry) => entry.date === date)?.sentence ?? '';
  function selectDate(value: string) {
    setDate(value);
    setDraft(undefined);
  }

  return (
    <>
      <form
        className="space-y-4 rounded-3xl border border-line bg-surface p-5"
        autoComplete="off"
        onSubmit={(event) => {
          event.preventDefault();
          saveEntry(date, draft ?? savedSentence);
        }}
      >
        <div className="space-y-1">
          <label htmlFor="vault-entry-date" className="block">Entry date</label>
          <EntryDatePicker
            id="vault-entry-date"
            value={date}
            disabled={busy}
            onChange={selectDate}
          />
        </div>
        <label className="block">
          What sentence would you keep from this day?
          <textarea
            className={inputClass}
            rows={3}
            value={draft ?? savedSentence}
            maxLength={sentenceMaxLength}
            disabled={busy}
            spellCheck={false}
            onChange={(event) => setDraft(event.target.value)}
          />
        </label>
        <Button type="submit" disabled={busy}>
          Save entry
        </Button>
        <p className="text-sm text-muted">
          Save before locking or leaving. Unsaved text is not kept.
        </p>
      </form>
      <h2 className="diary-prose text-2xl">Scrapbook</h2>
      {entries.length === 0 ? (
        <p className="text-sm text-muted">No entries yet.</p>
      ) : (
        <ul className="space-y-3">
          {entries.map((entry) => (
            <li key={entry.date} className="rounded-xl border border-line bg-surface p-4">
              <time dateTime={entry.date} className="text-sm text-muted">
                {formatEntryDate(entry.date, { dateStyle: 'medium' })}
              </time>
              <p className="diary-prose my-2 wrap-break-word text-xl">{entry.sentence}</p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={busy}
                onClick={() => selectDate(entry.date)}
                aria-label={`Edit entry from ${entry.date}`}
              >
                Edit
              </Button>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
