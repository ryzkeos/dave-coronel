"use client";

import { useRouter } from "next/navigation";
import { Badge } from "@/components/common/badge";
import { Button } from "@/components/common/button";
import { Card } from "@/components/common/card";
import cards from "@/components/common/card_grid.module.css";
import layout from "@/components/common/dashboard_layout.module.css";
import { EmptyState } from "@/components/common/empty_state";
import { ErrorState } from "@/components/common/error_state";
import { LinkRow } from "@/components/common/link_row";
import { PageHead } from "@/components/common/page_head";
import { Row } from "@/components/common/row";
import { SectionHead } from "@/components/common/section_head";
import { SkeletonList } from "@/components/common/skeleton";
import { StatCard } from "@/components/common/stat_card";
import { Td, TableWrapper, Th } from "@/components/common/table_wrapper";
import { ROLE_LABEL } from "@/config/constants";
import { data_service, type DashboardStaff, type DashboardStudent } from "@/services/data_service";
import { use_async_data } from "@/shared/hooks/use_async_data";
import { use_page_title } from "@/shared/hooks/use_page_title";
import { format_date_time, format_number, format_percent, full_name } from "@/shared/utils/formatters";
import { use_auth } from "@/state/auth_context";

export default function DashboardPage() {
  use_page_title("Dashboard");
  const { user } = use_auth();
  const router = useRouter();
  const state = use_async_data((signal) => data_service.dashboard(signal), []);

  const title = user ? `Welcome, ${user.first_name}` : "Dashboard";
  const subtitle = user ? `Signed in as ${ROLE_LABEL[user.role]}.` : undefined;

  if (state.status === "error" && !state.data) {
    return (
      <>
        <PageHead title={title} subtitle={subtitle} />
        <ErrorState message={state.error?.message ?? ""} on_retry={state.reload} />
      </>
    );
  }

  if (!state.data) {
    return (
      <>
        <PageHead title={title} subtitle={subtitle} />
        <SkeletonList rows={5} height="4.5rem" label="Loading Dashboard" />
      </>
    );
  }

  const data = state.data;
  const open_tree = (
    <Button variant="primary" icon="tree" onClick={() => router.push("/tree")}>
      Open Quiz Tree
    </Button>
  );

  if (data.role === "student") {
    const student = data as DashboardStudent;
    return (
      <>
        <PageHead title={title} subtitle={subtitle} actions={open_tree} />
        <Row wrap justify="around">
          <StatCard icon="file" label="Available Quizzes" value={format_number(student.stats.available_quizzes)} />
          <StatCard icon="list" label="Attempts Taken" value={format_number(student.stats.attempts_taken)} />
          <StatCard icon="book" label="Average Score" value={format_percent(student.stats.average_percent)} />
          <StatCard icon="check" label="Quizzes Passed" value={format_number(student.stats.passed)} />
        </Row>
        <Row wrap justify="center" className={cards.grid}>
          <Card className={cards.item}>
            <div className={layout.column}>
              <SectionHead title="Continue Where You Left Off" note={`${student.in_progress.length} Open`} />
              {student.in_progress.length === 0 ? (
                <EmptyState icon="play" title="No Open Attempts" body="Start a quiz from the quiz tree." />
              ) : (
                <div className={layout.list}>
                  {student.in_progress.map((item) => (
                    <LinkRow key={item.id} href={`/quiz/${item.quiz_id}/take`} title={item.quiz_name} meta={`Started ${format_date_time(item.started_at)}`} trailing={<Badge tone="info" icon="play">Resume</Badge>} />
                  ))}
                </div>
              )}
            </div>
          </Card>
          <Card className={cards.item}>
            <div className={layout.column}>
              <SectionHead title="Recent Results" />
              {student.recent_attempts.length === 0 ? (
                <EmptyState icon="list" title="No Results Yet" body="Your submitted quizzes will show up here." />
              ) : (
                <TableWrapper label="Recent Results">
                  <table style={{ minWidth: "30rem" }}>
                    <thead>
                      <tr>
                        <Th>Quiz</Th>
                        <Th align="center">Score</Th>
                        <Th align="center">Result</Th>
                        <Th>Submitted</Th>
                      </tr>
                    </thead>
                    <tbody>
                      {student.recent_attempts.map((row) => (
                        <tr key={row.id}>
                          <Td truncate>{row.quiz_name}</Td>
                          <Td align="center">{format_percent(row.percent)}</Td>
                          <Td align="center"><Badge tone={row.passed ? "success" : "error"}>{row.passed ? "Passed" : "Failed"}</Badge></Td>
                          <Td>{format_date_time(row.submitted_at)}</Td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </TableWrapper>
              )}
            </div>
          </Card>
        </Row>
      </>
    );
  }

  const staff = data as DashboardStaff;
  return (
    <>
      <PageHead title={title} subtitle={subtitle} actions={open_tree} />
      <Row wrap justify="around">
        <StatCard icon="book" label="Subjects" value={format_number(staff.stats.subjects)} />
        <StatCard icon="file" label="Quiz Files" value={format_number(staff.stats.quizzes)} />
        <StatCard icon="check" label="Published" value={format_number(staff.stats.published)} />
        <StatCard icon="edit" label="Drafts" value={format_number(staff.stats.drafts)} />
        <StatCard icon="help" label="Questions" value={format_number(staff.stats.questions)} />
        <StatCard icon="users" label="Active Students" value={format_number(staff.stats.students)} />
        <StatCard icon="list" label="Submissions" value={format_number(staff.stats.attempts)} />
        <StatCard icon="shield" label="Pass Rate" value={format_percent(staff.stats.pass_rate)} />
      </Row>
      <Row wrap justify="center" className={cards.grid}>
        <Card className={cards.item}>
          <div className={layout.column}>
            <SectionHead title="Recent Attempts" note={`Average ${format_percent(staff.stats.average_percent === null ? null : Math.round(staff.stats.average_percent * 10) / 10)}`} />
            {staff.recent_attempts.length === 0 ? (
              <EmptyState icon="list" title="No Attempts Yet" body="Student attempts show up here after they submit." />
            ) : (
              <TableWrapper label="Recent Attempts">
                <table style={{ minWidth: "34rem" }}>
                  <thead>
                    <tr>
                      <Th>Student</Th>
                      <Th>Quiz</Th>
                      <Th align="center">Score</Th>
                      <Th align="center">Result</Th>
                    </tr>
                  </thead>
                  <tbody>
                    {staff.recent_attempts.map((row) => (
                      <tr key={row.id}>
                        <Td truncate>{full_name(row)}</Td>
                        <Td truncate>{row.quiz_name}</Td>
                        <Td align="center">{format_percent(row.percent)}</Td>
                        <Td align="center"><Badge tone={row.passed ? "success" : "error"}>{row.passed ? "Passed" : "Failed"}</Badge></Td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </TableWrapper>
            )}
          </div>
        </Card>
        <Card className={cards.item}>
          <div className={layout.column}>
            <SectionHead title="Draft Quizzes" note={`${staff.draft_quizzes.length} Shown`} />
            {staff.draft_quizzes.length === 0 ? (
              <EmptyState icon="check" title="No Drafts" body="Every quiz file is published." />
            ) : (
              <div className={layout.list}>
                {staff.draft_quizzes.map((item) => (
                  <LinkRow key={item.quiz_id} href={`/tree?node=${item.quiz_id}`} title={item.quiz_name} meta={`${item.question_count} Questions`} trailing={<Badge tone="warning">Draft</Badge>} />
                ))}
              </div>
            )}
          </div>
        </Card>
      </Row>
    </>
  );
}
