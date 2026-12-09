import { ThemeToggle } from "./theme-toggle";

export default async function Home() {
  return (
    <div className="mx-auto w-full max-w-7xl px-6 sm:px-10 lg:px-12">
      <header className="flex items-center justify-between border-b border-line py-5">
        <div className="flex items-center gap-3 text-base font-semibold tracking-tight">
          <span
            aria-hidden="true"
            className="grid size-9 place-items-center rounded-full bg-accent text-on-accent"
          >
            <svg
              className="size-5"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M6 4h8l4 4v12H6zM14 4v4h4M9 13h6m-6 3h4" />
            </svg>
          </span>
          Dayfold
        </div>
        <ThemeToggle />
      </header>
      <main className="grid items-center gap-12 py-14 sm:py-20 lg:grid-cols-[minmax(0,1fr)_minmax(20rem,25rem)] lg:gap-16 lg:py-28">
        <div>
          <p className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1.5 font-mono text-xs font-medium">
            <span
              aria-hidden="true"
              className="size-2 rounded-full bg-accent"
            />
            A private diary
          </p>
          <h1 className="mt-6 text-5xl leading-[1.02] font-semibold tracking-[-0.055em] sm:text-7xl xl:text-8xl">
            Your day in a{" "}
            <span className="relative inline-block after:absolute after:inset-x-0 after:-bottom-1 after:h-1 after:-rotate-1 after:rounded-full after:bg-accent sm:after:h-1.5">
              sentence.
            </span>
          </h1>
          <p className="mt-8 max-w-md text-lg leading-relaxed text-muted">
            What sentence would you keep from today? A single word can be
            enough.
          </p>
        </div>

        <section
          aria-labelledby="sign-in-title"
          className="w-full max-w-md rounded-3xl border border-line bg-surface p-6 sm:p-8"
        >
          <h2
            id="sign-in-title"
            className="text-2xl font-semibold tracking-tight"
          >
            Sign in
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            Use your email address to sign in. No password needed.
          </p>
          <form className="mt-6 grid gap-3" aria-labelledby="sign-in-title">
            <label htmlFor="email" className="text-sm font-medium">
              Email address
            </label>
            <input
              id="email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              className="min-w-0 rounded-xl border border-control-border bg-background px-4 py-3 placeholder:text-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
            />
            <button
              type="submit"
              disabled
              aria-describedby="sign-in-status"
              className="mt-1 rounded-full bg-foreground px-5 py-3 text-sm font-semibold text-background disabled:cursor-not-allowed disabled:opacity-60"
            >
              Continue with email
            </button>
            <p id="sign-in-status" className="text-center text-sm text-muted">
              Email sign-in is not available yet.
            </p>
          </form>
        </section>
      </main>
    </div>
  );
}
