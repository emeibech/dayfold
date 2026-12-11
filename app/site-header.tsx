import Link from "next/link";

import { ThemeToggle } from "./theme-toggle";

export function SiteHeader() {
  return (
    <header className="mx-auto flex w-full max-w-7xl items-center justify-between border-b border-line px-6 py-5 sm:px-10 lg:px-12">
      <Link href="/" className="flex items-center gap-3 rounded-sm text-base font-semibold tracking-tight focus-visible:outline-2">
        <span aria-hidden="true" className="grid size-9 place-items-center rounded-full bg-accent text-on-accent">
          <svg className="size-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
            <path d="M6 4h8l4 4v12H6zM14 4v4h4M9 13h6m-6 3h4" />
          </svg>
        </span>
        Dayfold
      </Link>
      <ThemeToggle />
    </header>
  );
}