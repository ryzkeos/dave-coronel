"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { Card } from "@/components/common/card";
import { ConfirmDialog } from "@/components/common/confirm_dialog";
import { EmptyState } from "@/components/common/empty_state";
import { ErrorState } from "@/components/common/error_state";
import { PageHead } from "@/components/common/page_head";
import { SkeletonList } from "@/components/common/skeleton";
import { Button } from "@/components/common/button";
import { use_toast } from "@/components/common/toast";
import { QuizPanel } from "@/components/quiz/quiz_panel";
import { to_api_error } from "@/services/api_client";
import { tree_service } from "@/services/tree_service";
import { use_async_data } from "@/shared/hooks/use_async_data";
import { use_page_title } from "@/shared/hooks/use_page_title";
import { use_auth } from "@/state/auth_context";
import type { TreeNode } from "@/types";
import { NodeDetail } from "./node_detail";
import { NodeFormModal } from "./node_form_modal";
import { Trail } from "./trail";
import { TreePanel } from "./tree_panel";
import { ancestors, build_index, subtree_stats } from "./tree_utils";
import styles from "./tree_explorer.module.css";

interface FormState {
  mode: "create" | "edit";
  parent: TreeNode | null;
  node: TreeNode | null;
}

export function TreeExplorer() {
  use_page_title("Quiz Tree");
  const { user } = use_auth();
  const { notify } = use_toast();
  const router = useRouter();
  const params = useSearchParams();
  const state = use_async_data((signal) => tree_service.list(signal), []);
  const index = useMemo(() => build_index(state.data?.nodes ?? []), [state.data]);
  const [form, set_form] = useState<FormState | null>(null);
  const [deleting, set_deleting] = useState<TreeNode | null>(null);
  const [removing, set_removing] = useState(false);
  const detail_ref = useRef<HTMLDivElement>(null);
  const first_render = useRef(true);

  const requested = Number(params.get("node")) || null;
  const selected_id = requested ?? index.root?.id ?? null;
  const selected = selected_id !== null ? index.by_id.get(selected_id) : undefined;
  const is_staff = user?.role === "admin" || user?.role === "teacher";
  const can_modify = (node: TreeNode) => user?.role === "admin" || (user?.role === "teacher" && node.created_by === user.id);

  function select(id: number) {
    router.replace(`/tree?node=${id}`, { scroll: false });
  }

  useEffect(() => {
    if (first_render.current) {
      first_render.current = false;
      return;
    }
    if (window.innerWidth < 1024) detail_ref.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [selected_id]);

  async function confirm_delete() {
    if (!deleting) return;
    set_removing(true);
    try {
      const result = await tree_service.remove(deleting.id);
      notify(`Deleted ${result.removed} ${result.removed === 1 ? "item" : "items"}.`, "success");
      const parent_id = deleting.parent_id;
      set_deleting(null);
      state.reload();
      if (parent_id) select(parent_id);
    } catch (caught) {
      notify(to_api_error(caught).message, "error");
    } finally {
      set_removing(false);
    }
  }

  if (state.status === "error" && !state.data) {
    return (
      <>
        <PageHead title="Quiz Tree" />
        <ErrorState message={state.error?.message ?? ""} on_retry={state.reload} />
      </>
    );
  }

  if (!state.data) {
    return (
      <>
        <PageHead title="Quiz Tree" subtitle="Browse subjects, weeks, topics, and quiz files." />
        <div className={styles.layout}>
          <Card><SkeletonList rows={8} label="Loading Tree" /></Card>
          <Card><SkeletonList rows={6} height="3rem" label="Loading Details" /></Card>
        </div>
      </>
    );
  }

  const trail = selected ? ancestors(index, selected.id) : [];
  const impact = deleting ? subtree_stats(index, deleting.id).items : 0;

  return (
    <>
      <PageHead title="Quiz Tree" subtitle="Browse subjects, weeks, topics, and quiz files." />
      <div className={styles.layout}>
        <TreePanel index={index} selected_id={selected?.id ?? null} on_select={select} show_drafts={!!is_staff} />
        <div className={styles.detail_wrap} ref={detail_ref}>
          <Card>
            {!selected ? (
              <EmptyState
                icon="help"
                title="Item Not Found"
                body="This item may have been deleted or moved."
                action={index.root ? <Button variant="primary" onClick={() => select((index.root as TreeNode).id)}>Go To All Subjects</Button> : undefined}
              />
            ) : (
              <div style={{ display: "grid", gap: "var(--space_3)" }}>
                <Trail items={trail} on_select={select} />
                {selected.kind === "quiz_file" ? (
                  <QuizPanel
                    key={selected.id}
                    node={selected}
                    on_changed={state.reload}
                    on_edit={() => set_form({ mode: "edit", parent: null, node: selected })}
                    on_delete={() => set_deleting(selected)}
                  />
                ) : (
                  <NodeDetail
                    node={selected}
                    index={index}
                    can_add={!!is_staff}
                    can_modify={can_modify(selected)}
                    show_drafts={!!is_staff}
                    on_select={select}
                    on_add={() => set_form({ mode: "create", parent: selected, node: null })}
                    on_edit={() => set_form({ mode: "edit", parent: null, node: selected })}
                    on_delete={() => set_deleting(selected)}
                  />
                )}
              </div>
            )}
          </Card>
        </div>
      </div>
      <NodeFormModal
        open={form !== null}
        mode={form?.mode ?? "create"}
        parent={form?.parent ?? null}
        node={form?.node ?? null}
        on_close={() => set_form(null)}
        on_saved={(node, mode) => {
          set_form(null);
          notify(mode === "create" ? "Item added." : "Item updated.", "success");
          state.reload();
          if (mode === "create") select(node.id);
        }}
      />
      <ConfirmDialog
        open={deleting !== null}
        title={deleting?.kind === "quiz_file" ? "Delete Quiz File" : "Delete Item"}
        message={`This deletes ${deleting?.name ?? "this item"}${impact > 0 ? ` and ${impact} ${impact === 1 ? "item" : "items"} inside it` : ""}. Questions and student results inside are deleted too. This action cannot be undone.`}
        confirm_label="Delete"
        danger
        loading={removing}
        on_confirm={confirm_delete}
        on_cancel={() => set_deleting(null)}
      />
    </>
  );
}
