"use client";

import { useParams, useRouter } from "next/navigation";
import { useEffect } from "react";
import { Button } from "@/components/common/button";
import { EmptyState } from "@/components/common/empty_state";
import { ErrorState } from "@/components/common/error_state";
import { PageHead } from "@/components/common/page_head";
import { SkeletonList } from "@/components/common/skeleton";
import { AttemptReview } from "@/components/quiz/attempt_review";
import { data_service } from "@/services/data_service";
import { use_async_data } from "@/shared/hooks/use_async_data";
import { use_page_title } from "@/shared/hooks/use_page_title";

export default function AttemptResultPage() {
  use_page_title("Attempt Result");
  const params = useParams<{ attempt_id: string }>();
  const router = useRouter();
  const id = Number(params.attempt_id);
  const state = use_async_data((signal) => data_service.attempt(id, signal), [id]);
  const data = state.data;

  useEffect(() => {
    if (data?.mode === "session") router.replace(`/quiz/${data.session.quiz_id}/take`);
  }, [data, router]);

  if (!Number.isInteger(id) || id < 1) return <EmptyState icon="help" title="Attempt Not Found" body="This attempt link is not valid." />;
  if (state.status === "error") return <ErrorState message={state.error?.message ?? ""} on_retry={state.reload} />;
  if (!data || data.mode === "session") return <SkeletonList rows={5} height="4rem" label="Loading Result" />;

  return (
    <>
      <PageHead
        title={data.result.quiz_name}
        subtitle="Attempt result and answer review."
        actions={
          <>
            <Button icon="arrow_left" onClick={() => router.push("/attempts")}>Back To Attempts</Button>
            <Button variant="primary" onClick={() => router.push(`/tree?node=${data.result.quiz_id}`)}>Open Quiz</Button>
          </>
        }
      />
      <AttemptReview result={data.result} taker={data.taker} />
    </>
  );
}
