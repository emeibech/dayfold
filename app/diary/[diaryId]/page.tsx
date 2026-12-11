import { Suspense } from "react";

import { DiaryWorkspace } from "../diary-workspace";

type SpecificDiaryPageProps = { params: Promise<{ diaryId: string }> };

export default function SpecificDiaryPage({ params }: SpecificDiaryPageProps) {
  return (
    <Suspense
      fallback={
        <section className="mx-auto max-w-3xl">
          <p role="status" className="text-sm text-muted">Opening your diary…</p>
        </section>
      }
    >
      <JournalWorkspace params={params} />
    </Suspense>
  );
}

async function JournalWorkspace({ params }: SpecificDiaryPageProps) {
  const { diaryId } = await params;
  return <DiaryWorkspace key={diaryId} diaryId={diaryId} />;
}