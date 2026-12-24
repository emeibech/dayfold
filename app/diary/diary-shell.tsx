import { SiteHeader } from "../site-header";

export function DiaryShell({ children, navigation }: {
  children: React.ReactNode;
  navigation?: React.ReactNode;
}) {
  return (
    <>
      <SiteHeader>{navigation}</SiteHeader>
      <main className="gutter w-full pt-5 pb-section">
        {children}
      </main>
    </>
  );
}