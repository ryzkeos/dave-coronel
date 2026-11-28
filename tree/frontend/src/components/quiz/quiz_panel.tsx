"use client";

import { useEffect, useState } from "react";
import { Badge } from "@/components/common/badge";
import { Button } from "@/components/common/button";
import { ErrorState } from "@/components/common/error_state";
import { IconButton } from "@/components/common/icon_button";
import { Row } from "@/components/common/row";
import { SkeletonList } from "@/components/common/skeleton";
import { Tabs } from "@/components/common/tabs";
import { use_toast } from "@/components/common/toast";
import { to_api_error } from "@/services/api_client";
import { quiz_service } from "@/services/quiz_service";
import { use_async_data } from "@/shared/hooks/use_async_data";
import { format_text } from "@/shared/utils/format_text";
import { use_auth } from "@/state/auth_context";
import type { TreeNode } from "@/types";
import { QuestionList } from "./question_list";
import { QuizOverview } from "./quiz_overview";
import { QuizResults } from "./quiz_results";
import { QuizSettingsForm } from "./quiz_settings_form";
import styles from "./quiz_panel.module.css";

interface QuizPanelProps {
  node: TreeNode;
  on_changed: () => void;
  on_edit: () => void;
  on_delete: () => void;
}

export function QuizPanel({ node, on_changed, on_edit, on_delete }: QuizPanelProps) {
  const { user } = use_auth();
  const { notify } = use_toast();
  const state = use_async_data((signal) => quiz_service.detail(node.id, signal), [node.id]);
  const [tab, set_tab] = useState("overview");
  const [publishing, set_publishing] = useState(false);
  const is_staff = user?.role === "admin" || user?.role === "teacher";

  useEffect(() => set_tab("overview"), [node.id]);

  if (state.status === "error" && !state.data) return <ErrorState message={state.error?.message ?? ""} on_retry={state.reload} />;
  if (!state.data || state.data.quiz.node_id !== node.id) return <SkeletonList rows={6} height="3rem" label="Loading Quiz" />;

  const detail = state.data;
  const refresh = () => {
    state.reload();
    on_changed();
  };

  async function toggle_status() {
    set_publishing(true);
    try {
      await quiz_service.update(node.id, { status: detail.quiz.status === "published" ? "draft" : "published" });
      notify(detail.quiz.status === "published" ? "Quiz unpublished." : "Quiz published.", "success");
      refresh();
    } catch (caught) {
      notify(to_api_error(caught).message, "error");
    } finally {
      set_publishing(false);
    }
  }

  const tabs = [{ id: "overview", label: "Overview", short: "Info" }];
  if (is_staff) {
    tabs.push({ id: "questions", label: "Questions", short: "Qs" });
    if (detail.can_manage) tabs.push({ id: "settings", label: "Settings", short: "Setup" });
    tabs.push({ id: "results", label: "Results", short: "Scores" });
  }

  return (
    <div className={styles.panel}>
      <div className={styles.head}>
        <div className={styles.titles}>
          <span className={styles.kind}>
            {format_text("Quiz File")}
            {is_staff ? <Badge tone={detail.quiz.status === "published" ? "success" : "warning"}>{detail.quiz.status === "published" ? "Published" : "Draft"}</Badge> : null}
          </span>
          <h2 className={styles.name}>{detail.quiz.name}</h2>
        </div>
        {detail.can_manage ? (
          <div className={styles.actions}>
            <Row justify="between">
            <Button variant={detail.quiz.status === "published" ? "secondary" : "primary"} icon={detail.quiz.status === "published" ? "lock" : "check"} loading={publishing} onClick={toggle_status}>
              {detail.quiz.status === "published" ? "Unpublish" : "Publish"}
            </Button>
            <IconButton outlined icon="edit" label="Rename Quiz File" onClick={on_edit} />
            <IconButton outlined tone="danger" icon="trash" label="Delete Quiz File" onClick={on_delete} />
            </Row>
          </div>
        ) : null}
      </div>
      {tabs.length > 1 ? <Tabs label="Quiz Sections" items={tabs} value={tab} on_change={set_tab} /> : null}
      <div role="tabpanel" id={`panel_${tab}`} aria-labelledby={`tab_${tab}`}>
        {tab === "overview" ? <QuizOverview detail={detail} is_staff={!!is_staff} /> : null}
        {tab === "questions" ? <QuestionList detail={detail} on_changed={refresh} /> : null}
        {tab === "settings" && detail.can_manage ? <QuizSettingsForm quiz={detail.quiz} on_saved={refresh} /> : null}
        {tab === "results" ? <QuizResults quiz_id={node.id} /> : null}
      </div>
    </div>
  );
}
