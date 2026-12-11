import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";

import { SiteHeader } from "./site-header";

export default function Home() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto grid w-full max-w-7xl gap-10 px-6 py-14 sm:px-10 sm:py-20 lg:grid-cols-[minmax(0,1fr)_minmax(20rem,25rem)] lg:items-center lg:px-12 lg:py-28">
        <div>
          <p className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1.5 font-mono text-xs font-medium">
            <span aria-hidden="true" className="size-2 rounded-full bg-accent" />
            A private diary
          </p>
          <h1 className="mt-6 text-5xl leading-[1.02] font-semibold tracking-[-0.055em] sm:text-7xl xl:text-8xl">
            Your day in a{" "}
            <span className="relative inline-block after:absolute after:inset-x-0 after:-bottom-1 after:h-1 after:-rotate-1 after:rounded-full after:bg-accent">
              sentence.
            </span>
          </h1>
          <p className="mt-8 max-w-md text-lg leading-relaxed text-muted">
            What sentence would you keep from today? A single word can be enough.
          </p>
        </div>
        <section aria-labelledby="open-diary-title" className="w-full max-w-md rounded-3xl border border-line bg-surface p-6 sm:p-8">
          <h2 id="open-diary-title" className="diary-prose text-3xl">My Diary</h2>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            Write a sentence or revisit one you’ve already saved. No account needed.
          </p>
          <Link href="/diary" className={buttonVariants({ size: "lg", className: "mt-5" })}>
            Open my diary
          </Link>
          <p className="mt-3 text-sm text-muted">
            Or try the <Link href="/diary/vault" className="underline underline-offset-4">encrypted local vault</Link>.
          </p>
        </section>
      </main>
    </>
  );
}
