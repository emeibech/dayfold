"use client";

import Link from 'next/link';
import { useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { prepareAvatar } from '@/utils/diary/photos';
import { Avatar } from '../avatar';
import { fonts, sizes, usePreferences } from '../preferences-provider';
import { SiteHeader } from '../site-header';

const messages = {
  loading: 'Loading preferences…',
  unavailable: 'Could not load preferences. Check browser storage and reload.',
  ready: 'Changes save automatically on this device.',
  saving: 'Saving…',
  saved: 'Saved on this device.',
  failed: 'Could not save. Previous settings restored. Check browser storage and try again.',
};

export default function PreferencesPage() {
  const { preferences, status, update } = usePreferences();
  const disabled = status === 'loading' || status === 'unavailable';
  const size = sizes[preferences.size - 1];

  return (
    <>
      <SiteHeader />
      <main className="gutter w-full pt-5 pb-section">
        <Link href="/diary" className="inline-flex min-h-11 items-center gap-2 text-sm text-muted hover:underline">
          <span aria-hidden="true">←</span> My Diary
        </Link>
        <h1 className="diary-prose mt-3 text-title leading-tight wrap-anywhere">Preferences</h1>
        <p role="status" className="mt-3 text-sm text-muted">{messages[status]}</p>

        <div className="mt-entry grid items-start gap-entry lg:grid-cols-2">
          <fieldset disabled={disabled} className="min-w-0">
            <legend className="diary-prose text-section">Entry font</legend>
            {Array.from(new Set(fonts.map(font => font.group))).map(group => (
              <div key={group} className="mt-5">
                <p className="diary-eyebrow mb-2">{group}</p>
                <div className="grid grid-cols-2 gap-2">
                  {fonts.filter(font => font.group === group).map(font => (
                    <label key={font.name} className="flex min-h-14 cursor-pointer items-center gap-2 rounded-lg border border-line bg-surface px-3 py-2 hover:border-control-border has-checked:border-timeline-fill has-checked:bg-accent/15 has-focus-visible:outline-2 has-focus-visible:outline-offset-2">
                      <input type="radio" name="font" value={font.name} checked={preferences.font === font.name}
                        onChange={() => update({ font: font.name })} className="size-4 shrink-0 accent-timeline-fill" />
                      <span style={{ fontFamily: font.family }} className="text-lg wrap-anywhere">{font.name}</span>
                    </label>
                  ))}
                </div>
              </div>
            ))}
          </fieldset>

          <div className="grid gap-entry">
            <section>
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <label htmlFor="entry-size" className="diary-prose text-section">Entry size</label>
                <output htmlFor="entry-size" className="text-sm text-muted">{size.label}</output>
              </div>
              <div className="mt-3 flex items-center gap-4">
                <span aria-hidden="true" className="diary-prose text-sm">A</span>
                <input id="entry-size" type="range" min={1} max={sizes.length} step={1} list="sizes"
                  disabled={disabled} value={preferences.size} aria-valuetext={size.label}
                  onChange={event => update({ size: event.currentTarget.valueAsNumber })}
                  className="h-11 min-w-0 flex-1 cursor-pointer accent-timeline-fill focus-visible:outline-2" />
                <datalist id="sizes">
                  {sizes.map((step, index) => <option key={step.label} value={index + 1} />)}
                </datalist>
                <span aria-hidden="true" className="diary-prose text-section">A</span>
              </div>
              <h2 className="diary-eyebrow mt-6">Preview</h2>
              <p className="diary-sentence mt-3">The afternoon sunlight found its way through the curtains.</p>
            </section>
            <PictureSettings disabled={disabled} />
          </div>
        </div>
      </main>
    </>
  );
}

function PictureSettings({ disabled }: { disabled: boolean }) {
  const { preferences, update } = usePreferences();
  const picker = useRef<HTMLInputElement>(null);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState(false);

  async function changePicture(file: File) {
    setProcessing(true);
    setError(false);
    try {
      const avatar = await prepareAvatar(file);
      if (picker.current) update({ avatar });
    } catch {
      setError(true);
    } finally {
      setProcessing(false);
    }
  }

  return (
    <section id="picture" tabIndex={-1} className="scroll-mt-6">
      <h2 className="diary-prose text-section">Profile picture</h2>
      <div className="mt-4 flex flex-wrap items-center gap-4">
        <Avatar large />
        <input hidden ref={picker} type="file" accept="image/*" onChange={event => {
          const file = event.currentTarget.files?.[0];
          event.currentTarget.value = '';
          if (file) void changePicture(file);
        }} />
        <Button variant="outline" disabled={disabled || processing} onClick={() => picker.current?.click()}>
          {processing ? 'Preparing…' : 'Change picture'}
        </Button>
        {preferences.avatar && (
          <Button variant="ghost" disabled={processing} onClick={() => { setError(false); update({ avatar: null }); }}>
            Remove
          </Button>
        )}
      </div>
      <p className="mt-3 text-sm text-muted">Only a small, square crop is stored on this device.</p>
      {error && <p role="alert" className="mt-2 text-sm">Could not process that picture. Try a JPEG or PNG.</p>}
    </section>
  );
}