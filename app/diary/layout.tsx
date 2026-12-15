import { SiteHeader } from "../site-header";

export default function DiaryLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-7xl px-6 py-8 sm:px-10 sm:py-12 lg:px-12">
        {children}
      </main>
    </>
  );
}