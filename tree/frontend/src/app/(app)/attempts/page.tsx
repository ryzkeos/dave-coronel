"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Badge } from "@/components/common/badge";
import { EmptyState } from "@/components/common/empty_state";
import { ErrorState } from "@/components/common/error_state";
import { PageHead } from "@/components/common/page_head";
import { Pagination } from "@/components/common/pagination";
import { SkeletonList } from "@/components/common/skeleton";
import { IconButton } from "@/components/common/icon_button";
import { Cols, RowActions, Td, TableWrapper, Th } from "@/components/common/table_wrapper";
import { Tabs } from "@/components/common/tabs";
import { PAGE_SIZE } from "@/config/constants";
import { data_service } from "@/services/data_service";
import { use_async_data } from "@/shared/hooks/use_async_data";
import { use_page_title } from "@/shared/hooks/use_page_title";
import { format_date_time, format_percent, full_name } from "@/shared/utils/formatters";
import { use_auth } from "@/state/auth_context";

export default function AttemptsPage() {
  use_page_title("Attempts");
  const { user } = use_auth();
  const is_staff = user?.role === "admin" || user?.role === "teacher";
  const [scope, set_scope] = useState<"manage" | "mine">(is_staff ? "manage" : "mine");
  const [page, set_page] = useState(1);
  const state = use_async_data((signal) => data_service.attempts({ page, size: PAGE_SIZE, scope }, signal), [page, scope]);
  const manage = scope === "manage";
  const router = useRouter();

  return (
    <>
      <PageHead title={is_staff ? "Attempts" : "My Attempts"} subtitle={manage ? "Submitted results for your quiz files." : "Your quiz history and open attempts."} />
      {is_staff ? (
        <Tabs
          label="Attempt Views"
          items={[
            { id: "manage", label: "Student Results", short: "Results" },
            { id: "mine", label: "My Attempts", short: "Mine" },
          ]}
          value={scope}
          on_change={(id) => {
            set_scope(id as "manage" | "mine");
            set_page(1);
          }}
        />
      ) : null}
      {state.status === "error" && !state.data ? (
        <ErrorState message={state.error?.message ?? ""} on_retry={state.reload} />
      ) : !state.data ? (
        <SkeletonList rows={6} label="Loading Attempts" />
      ) : state.data.items.length === 0 ? (
        <EmptyState icon="list" title="No Attempts Yet" body={manage ? "Results show here after students submit your quizzes." : "Start a quiz from the quiz tree to see it here."} />
      ) : (
        <>
          <TableWrapper label="Attempts">
            <table style={{ minWidth: manage ? "56rem" : "46rem" }}>
              <Cols widths={manage ? ["auto", "12rem", "7rem", "7rem", "8rem", "11rem", "6rem"] : ["auto", "7rem", "7rem", "8rem", "11rem", "6rem"]} />
              <thead>
                <tr>
                  <Th>Quiz</Th>
                  {manage ? <Th>Student</Th> : null}
                  <Th align="center">Score</Th>
                  <Th align="center">Percent</Th>
                  <Th align="center">Result</Th>
                  <Th align="center">Date</Th>
                  <Th align="center">Actions</Th>
                </tr>
              </thead>
              <tbody>
                {state.data.items.map((row) => {
                  const open = row.status === "in_progress";
                  return (
                    <tr key={row.id}>
                      <Td truncate>{row.quiz_name}</Td>
                      {manage ? <Td truncate>{full_name(row)}</Td> : null}
                      <Td align="center">{open ? "N/A" : `${row.score ?? 0} / ${row.total_points ?? 0}`}</Td>
                      <Td align="center">{open ? "N/A" : format_percent(row.percent)}</Td>
                      <Td align="center">
                        {open ? <Badge tone="info">In Progress</Badge> : <Badge tone={row.passed ? "success" : "error"}>{row.passed ? "Passed" : "Failed"}</Badge>}
                      </Td>
                      <Td align="center">{format_date_time(row.submitted_at ?? row.started_at)}</Td>
                      <Td align="center">
                        <RowActions>
                          {open ? (
                            <IconButton compact icon="play" label="Resume Attempt" onClick={() => router.push(`/quiz/${row.quiz_id}/take`)} />
                          ) : (
                            <IconButton compact icon="eye" label="View Attempt" onClick={() => router.push(`/attempts/${row.id}`)} />
                          )}
                        </RowActions>
                      </Td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </TableWrapper>
          <Pagination page={page} size={PAGE_SIZE} total={state.data.total} on_change={set_page} />
        </>
      )}
    </>
  );
}
