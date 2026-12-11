import Link from "next/link";

import { SiteHeader } from "../site-header";

export default function DiaryLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-7xl px-6 py-8 sm:px-10 sm:py-12 lg:px-12">
        <nav aria-label="Diary storage" className="mx-auto mb-6 flex max-w-3xl gap-4 text-sm">
          <Link href="/diary" className="underline underline-offset-4">Guest diary</Link>
          <Link href="/diary/vault" className="underline underline-offset-4">Private vault</Link>
        </nav>
        {children}
      </main>
    </>
  );
}