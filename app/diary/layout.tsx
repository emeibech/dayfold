import { SiteHeader } from "../site-header";

export default function DiaryLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <SiteHeader />
      <main className="gutter w-full pt-5 pb-section">
        {children}
      </main>
    </>
  );
}