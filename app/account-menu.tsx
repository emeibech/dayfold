"use client";

import Link from 'next/link';
import { useState } from 'react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Avatar } from './avatar';

export function AccountMenu({ user }: { user?: { name: string } }) {
  const [open, setOpen] = useState(false);

  function navigate(event: { preventDefault: () => void }) {
    if (document.querySelector('[data-unsaved-entry]') &&
        !window.confirm('Leave this entry without saving your changes?')) {
      event.preventDefault();
      return;
    }
    setOpen(false);
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger aria-label="Account menu" className="grid size-11 cursor-pointer place-items-center rounded-full border border-line bg-surface hover:border-control-border focus-visible:outline-2 focus-visible:outline-offset-4 aria-expanded:bg-secondary">
        <svg aria-hidden="true" className="size-5" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round">
          <path d="M4 6h16M4 12h16M4 18h16" />
        </svg>
      </PopoverTrigger>
      <PopoverContent align="end" sideOffset={8} aria-label="Account" className="gap-2 p-2">
        <Link href="/preferences#picture" onNavigate={navigate} className="flex items-center gap-3 rounded-xl p-2 hover:bg-secondary focus-visible:outline-2">
          <Avatar />
          <span className="min-w-0 wrap-anywhere">
            <strong className="block text-base font-semibold">{user?.name ?? 'Guest'}</strong>
            <span className="text-xs text-muted underline underline-offset-4">Change picture</span>
          </span>
        </Link>
        <div className="grid border-y border-line py-1 text-muted">
          {(user ? ['Log out'] : ['Sign in', 'Sign up']).map(label => (
            <button key={label} type="button" disabled className="min-h-11 px-3 text-left">{label}</button>
          ))}
        </div>
        <Link href="/preferences" onNavigate={navigate} className="flex min-h-11 items-center justify-between rounded-xl px-3 hover:bg-secondary focus-visible:outline-2">
          Preferences <span aria-hidden="true">→</span>
        </Link>
      </PopoverContent>
    </Popover>
  );
}