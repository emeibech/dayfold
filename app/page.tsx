import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";

import { SiteHeader } from "./site-header";

export default function Home() {
  return (
    <>
      <SiteHeader />
      <main className="gutter grid flex-1 content-center gap-section pt-entry pb-section lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:items-center">
        <div>
          <p className="diary-eyebrow flex items-center gap-2">
            <span aria-hidden="true" className="size-2 rounded-full bg-accent" />
            A private diary
          </p>
          <h1 className="mt-6 max-w-[12ch] text-display leading-[1.02] font-semibold tracking-[-0.055em] wrap-anywhere">
            Your day in a{" "}
            <span className="relative inline-block after:absolute after:inset-x-0 after:-bottom-1 after:h-1 after:-rotate-1 after:rounded-full after:bg-accent">
              sentence.
            </span>
          </h1>
          <p className="mt-8 max-w-[40ch] text-lg leading-relaxed text-muted">
            What sentence would you keep from today? A single word can be enough.
          </p>
        </div>
        <section aria-labelledby="open-diary-title">
          <h2 id="open-diary-title" className="diary-prose text-section leading-tight">My Diary</h2>
          <p className="mt-3 max-w-[38ch] leading-relaxed text-muted">
            Write a sentence or revisit one you’ve already saved. No account needed.
          </p>
          <Link href="/diary" className={buttonVariants({ size: "lg", className: "mt-5" })}>
            Open my diary
          </Link>
        </section>
      </main>
    </>
  );
}
