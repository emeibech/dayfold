import Link from "next/link";

import { ThemeToggle } from "./theme-toggle";
import { AccountMenu } from "./account-menu";

export function SiteHeader({ children }: { children?: React.ReactNode }) {
  return (
    <header className="gutter flex w-full flex-wrap items-center justify-between gap-3 py-6">
      <Link href="/" className="flex items-center gap-3 rounded-sm text-base font-semibold tracking-tight focus-visible:outline-2">
        <span aria-hidden="true" className="grid size-9 place-items-center rounded-full bg-accent text-on-accent">
          <svg className="size-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
            <path d="M6 4h8l4 4v12H6zM14 4v4h4M9 13h6m-6 3h4" />
          </svg>
        </span>
        Dayfold
      </Link>
      {children && (
        <div className="min-w-0 max-md:order-last max-md:basis-full md:flex-1">
          {children}
        </div>
      )}
      <div className="flex items-center gap-2">
        <ThemeToggle />
        <AccountMenu />
      </div>
    </header>
  );
}