"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Badge } from "@/components/common/badge";
import { EmptyState } from "@/components/common/empty_state";
import { ErrorState } from "@/components/common/error_state";
import { Pagination } from "@/components/common/pagination";
import { SectionHead } from "@/components/common/section_head";
import { SkeletonList } from "@/components/common/skeleton";
import { IconButton } from "@/components/common/icon_button";
import { Cols, RowActions, Td, TableWrapper, Th } from "@/components/common/table_wrapper";
import { data_service } from "@/services/data_service";
import { use_async_data } from "@/shared/hooks/use_async_data";
import { format_date_time, format_percent, full_name } from "@/shared/utils/formatters";

export function QuizResults({ quiz_id }: { quiz_id: number }) {
  const router = useRouter();
  const [page, set_page] = useState(1);
  const state = use_async_data((signal) => data_service.attempts({ page, size: 10, quiz_id, scope: "manage" }, signal), [quiz_id, page]);

  return (
    <div style={{ display: "grid", gap: "var(--space_3)" }}>
      <SectionHead title="Student Results" note={state.data ? `${state.data.total} Submitted` : undefined} />
      {state.status === "error" && !state.data ? (
        <ErrorState message={state.error?.message ?? ""} on_retry={state.reload} />
      ) : !state.data ? (
        <SkeletonList rows={4} label="Loading Results" />
      ) : state.data.items.length === 0 ? (
        <EmptyState icon="list" title="No Results Yet" body="Results show here after students submit this quiz." />
      ) : (
        <>
          <TableWrapper label="Student Results">
            <table style={{ minWidth: "46rem" }}>
              <Cols widths={["auto", "7rem", "7rem", "8rem", "11rem", "6rem"]} />
              <thead>
                <tr>
                  <Th>Student</Th>
                  <Th align="center">Score</Th>
                  <Th align="center">Percent</Th>
                  <Th align="center">Result</Th>
                  <Th align="center">Submitted</Th>
                  <Th align="center">Actions</Th>
                </tr>
              </thead>
              <tbody>
                {state.data.items.map((row) => (
                  <tr key={row.id}>
                    <Td truncate>{full_name(row)}</Td>
                    <Td align="center">{`${row.score ?? 0} / ${row.total_points ?? 0}`}</Td>
                    <Td align="center">{format_percent(row.percent)}</Td>
                    <Td align="center">
                      <Badge tone={row.passed ? "success" : "error"}>{row.passed ? "Passed" : "Failed"}</Badge>
                    </Td>
                    <Td align="center">{format_date_time(row.submitted_at)}</Td>
                    <Td align="center">
                      <RowActions>
                        <IconButton compact icon="eye" label="View Attempt" onClick={() => router.push(`/attempts/${row.id}`)} />
                      </RowActions>
                    </Td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableWrapper>
          <Pagination page={page} size={10} total={state.data.total} on_change={set_page} />
        </>
      )}
    </div>
  );
}
