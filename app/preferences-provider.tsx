"use client";

import { Caveat, DM_Sans, IBM_Plex_Mono, Kalam, Libre_Baskerville, Lora } from 'next/font/google';
import { createContext, useContext, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { readGuestPreferences, saveGuestPreferences, type GuestPreferences } from '@/utils/diary/guest-diary';

const kalam = Kalam({ weight: '400', subsets: ['latin'] });
const caveat = Caveat({ weight: '400', preload: false });
const lora = Lora({ weight: '400', preload: false });
const libre = Libre_Baskerville({ weight: '400', preload: false });
const dm = DM_Sans({ weight: '400', preload: false });
const plex = IBM_Plex_Mono({ weight: '400', preload: false });

export const fonts = [
  { name: 'Kalam', group: 'Handwriting', family: kalam.style.fontFamily },
  { name: 'Caveat', group: 'Handwriting', family: caveat.style.fontFamily },
  { name: 'Lora', group: 'Serif', family: lora.style.fontFamily },
  { name: 'Libre Baskerville', group: 'Serif', family: libre.style.fontFamily },
  { name: 'Figtree', group: 'Sans serif', family: 'var(--font-sans)' },
  { name: 'DM Sans', group: 'Sans serif', family: dm.style.fontFamily },
  { name: 'Geist Mono', group: 'Monospace', family: 'var(--font-geist-mono)' },
  { name: 'IBM Plex Mono', group: 'Monospace', family: plex.style.fontFamily },
];

export const sizes = [
  { label: 'Smallest', scale: 0.8 }, { label: 'Small', scale: 0.9 },
  { label: 'Default', scale: 1 }, { label: 'Large', scale: 1.15 },
  { label: 'Largest', scale: 1.3 },
];

const defaults: GuestPreferences = { font: 'Kalam', size: 3, avatar: null };
type Status = 'loading' | 'unavailable' | 'ready' | 'saving' | 'saved' | 'failed';
const Preferences = createContext<{
  preferences: GuestPreferences;
  status: Status;
  update: (changes: Partial<GuestPreferences>) => void;
} | null>(null);

export function usePreferences() {
  const value = useContext(Preferences);
  if (!value) throw new Error('Missing PreferencesProvider');
  return value;
}

export function PreferencesProvider({ children }: { children: ReactNode }) {
  const [preferences, setPreferences] = useState(defaults);
  const [status, setStatus] = useState<Status>('loading');
  const latest = useRef(defaults);
  const committed = useRef(defaults);

  useEffect(() => {
    let active = true;
    readGuestPreferences().then(row => {
      if (!active) return;
      if (row) {
        latest.current = committed.current = row;
        setPreferences(row);
      }
      setStatus('ready');
    }).catch(() => { if (active) setStatus('unavailable'); });
    return () => { active = false; };
  }, []);

  async function update(changes: Partial<GuestPreferences>) {
    const next = { ...latest.current, ...changes };
    latest.current = next;
    setPreferences(next);
    setStatus('saving');
    try {
      await saveGuestPreferences(next);
      committed.current = next;
      if (latest.current === next) setStatus('saved');
    } catch {
      if (latest.current !== next) return;
      latest.current = committed.current;
      setPreferences(committed.current);
      setStatus('failed');
    }
  }

  const style = {
    '--font-entry': (fonts.find(font => font.name === preferences.font) ?? fonts[0]).family,
    '--entry-scale': sizes[preferences.size - 1]?.scale ?? 1,
  } as CSSProperties;

  return (
    <Preferences.Provider value={{ preferences, status, update }}>
      <div className="flex flex-1 flex-col" style={style}>{children}</div>
    </Preferences.Provider>
  );
}