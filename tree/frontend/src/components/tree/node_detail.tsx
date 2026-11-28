"use client";

import { Badge } from "@/components/common/badge";
import { Button } from "@/components/common/button";
import { EmptyState } from "@/components/common/empty_state";
import { Icon } from "@/components/common/icon";
import { IconButton } from "@/components/common/icon_button";
import { Row } from "@/components/common/row";
import { SectionHead } from "@/components/common/section_head";
import { StatCard } from "@/components/common/stat_card";
import { CHILD_KIND, NODE_KIND_LABEL } from "@/config/constants";
import { format_number } from "@/shared/utils/formatters";
import { format_text } from "@/shared/utils/format_text";
import type { TreeNode } from "@/types";
import { subtree_stats, type TreeIndex } from "./tree_utils";
import styles from "./node_detail.module.css";

interface NodeDetailProps {
  node: TreeNode;
  index: TreeIndex;
  can_add: boolean;
  can_modify: boolean;
  show_drafts: boolean;
  on_select: (id: number) => void;
  on_add: () => void;
  on_edit: () => void;
  on_delete: () => void;
}

export function NodeDetail({ node, index, can_add, can_modify, show_drafts, on_select, on_add, on_edit, on_delete }: NodeDetailProps) {
  const children = index.children.get(node.id) ?? [];
  const stats = subtree_stats(index, node.id);
  const child_kind = CHILD_KIND[node.kind];
  const child_label = child_kind ? NODE_KIND_LABEL[child_kind] : "";
  const editable = node.kind !== "all_subjects" && can_modify;

  return (
    <div className={styles.detail}>
      <div className={styles.head}>
        <div className={styles.titles}>
          <span className={styles.kind}>{format_text(NODE_KIND_LABEL[node.kind])}</span>
          <h2 className={styles.name}>{node.name}</h2>
          {node.description ? <p className={styles.description}>{node.description}</p> : null}
        </div>
        <div className={styles.actions}>
          <Row justify="between">
          {can_add && child_kind ? (
            <Button variant="primary" icon="plus" onClick={on_add}>
              {`Add ${child_label}`}
            </Button>
          ) : null}
          {editable ? <IconButton outlined icon="edit" label={`Edit ${NODE_KIND_LABEL[node.kind]}`} onClick={on_edit} /> : null}
          {editable ? <IconButton outlined tone="danger" icon="trash" label={`Delete ${NODE_KIND_LABEL[node.kind]}`} onClick={on_delete} /> : null}
          </Row>
        </div>
      </div>

      <Row wrap justify="around">
        <StatCard icon="folder" label="Direct Items" value={format_number(children.length)} />
        <StatCard icon="file" label="Quiz Files Inside" value={format_number(stats.quiz_files)} />
        <StatCard icon="help" label="Questions Inside" value={format_number(stats.questions)} />
      </Row>

      <SectionHead title={child_kind ? `${child_label} Items` : "Contents"} note={`${children.length} Total`} />
      {children.length === 0 ? (
        <EmptyState
          icon="folder"
          title="Nothing Here Yet"
          body={can_add && child_kind ? `Add the first ${child_label.toLowerCase()} to start building this branch.` : "There are no items in this branch yet."}
          action={can_add && child_kind ? <Button variant="primary" icon="plus" onClick={on_add}>{`Add ${child_label}`}</Button> : undefined}
        />
      ) : (
        <div className={styles.child_list}>
          {children.map((child) => (
            <button key={child.id} type="button" className={styles.child} onClick={() => on_select(child.id)}>
              <Icon name={child.kind === "quiz_file" ? "file" : "folder"} size={20} />
              <span className={styles.child_text}>
                <span className={styles.child_name} title={child.name}>
                  {child.name}
                </span>
                <span className={styles.child_meta}>
                  {format_text(NODE_KIND_LABEL[child.kind])}
                  {child.kind === "quiz_file" ? ` · ${child.question_count} Questions` : ` · ${(index.children.get(child.id) ?? []).length} Items`}
                </span>
              </span>
              {show_drafts && child.kind === "quiz_file" && child.quiz_status === "draft" ? <Badge tone="warning">Draft</Badge> : null}
              <Icon name="chevron_right" size={16} />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
