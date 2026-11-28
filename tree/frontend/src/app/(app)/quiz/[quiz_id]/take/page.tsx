"use client";

import { useParams } from "next/navigation";
import { EmptyState } from "@/components/common/empty_state";
import { QuizTaker } from "@/components/quiz/quiz_taker";
import { use_page_title } from "@/shared/hooks/use_page_title";

export default function TakeQuizPage() {
  use_page_title("Take Quiz");
  const params = useParams<{ quiz_id: string }>();
  const quiz_id = Number(params.quiz_id);
  if (!Number.isInteger(quiz_id) || quiz_id < 1) return <EmptyState icon="help" title="Quiz Not Found" body="This quiz link is not valid." />;
  return <QuizTaker quiz_id={quiz_id} />;
}
