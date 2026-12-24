import { Suspense } from "react";

import { DiaryShell } from "../diary-shell";
import { DiaryWorkspace } from "../diary-workspace";

type SpecificDiaryPageProps = { params: Promise<{ diaryId: string }> };

export default function SpecificDiaryPage({ params }: SpecificDiaryPageProps) {
  return (
    <Suspense
      fallback={
        <DiaryShell>
          <p role="status" className="text-sm text-muted">Opening your diary…</p>
        </DiaryShell>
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