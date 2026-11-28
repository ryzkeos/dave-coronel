"use client";

import { useEffect, useMemo, useState, type KeyboardEvent } from "react";
import { Badge } from "@/components/common/badge";
import { Button } from "@/components/common/button";
import { Icon, type IconName } from "@/components/common/icon";
import { Marquee } from "@/components/common/marquee";
import { Row } from "@/components/common/row";
import { SearchField } from "@/components/common/search_field";
import { SectionHead } from "@/components/common/section_head";
import { Card } from "@/components/common/card";
import { cx } from "@/shared/utils/cx";
import { format_text } from "@/shared/utils/format_text";
import type { NodeKind, TreeNode } from "@/types";
import { ancestors, matching_ids, type TreeIndex } from "./tree_utils";
import styles from "./tree_panel.module.css";

const KIND_ICON: Record<NodeKind, IconName> = {
  all_subjects: "tree",
  subject: "book",
  category: "folder",
  week: "calendar",
  topic: "list",
  assessment_type: "folder",
  quiz_file: "file",
};

interface TreePanelProps {
  index: TreeIndex;
  selected_id: number | null;
  on_select: (id: number) => void;
  show_drafts: boolean;
}

export function TreePanel({ index, selected_id, on_select, show_drafts }: TreePanelProps) {
  const [expanded, set_expanded] = useState<Set<number>>(() => new Set(index.root ? [index.root.id] : []));
  const [query, set_query] = useState("");
  const matches = useMemo(() => matching_ids(index, query), [index, query]);

  useEffect(() => {
    if (selected_id === null) return;
    set_expanded((current) => {
      const next = new Set(current);
      for (const item of ancestors(index, selected_id)) if (item.id !== selected_id) next.add(item.id);
      return next;
    });
  }, [selected_id, index]);

  function toggle(id: number) {
    set_expanded((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function expand_all() {
    set_expanded(new Set(Array.from(index.by_id.values()).filter((node) => node.kind !== "quiz_file").map((node) => node.id)));
  }

  function collapse_all() {
    set_expanded(new Set(index.root ? [index.root.id] : []));
  }

  function on_key(event: KeyboardEvent<HTMLUListElement>) {
    const target = event.target as HTMLElement;
    if (!target.matches("[data-tree_row]")) return;
    const rows = Array.from(event.currentTarget.querySelectorAll<HTMLElement>("[data-tree_row]"));
    const position = rows.indexOf(target);
    const id = Number(target.dataset.tree_row);
    const node = index.by_id.get(id);
    const has_children = (index.children.get(id) ?? []).length > 0;
    if (event.key === "ArrowDown") rows[position + 1]?.focus();
    else if (event.key === "ArrowUp") rows[position - 1]?.focus();
    else if (event.key === "Home") rows[0]?.focus();
    else if (event.key === "End") rows[rows.length - 1]?.focus();
    else if (event.key === "ArrowRight" && has_children) {
      if (!expanded.has(id)) toggle(id);
      else rows[position + 1]?.focus();
    } else if (event.key === "ArrowLeft") {
      if (has_children && expanded.has(id)) toggle(id);
      else if (node?.parent_id) rows.find((row) => Number(row.dataset.tree_row) === node.parent_id)?.focus();
    } else return;
    event.preventDefault();
  }

  function render(node: TreeNode, depth: number) {
    const all_children = index.children.get(node.id) ?? [];
    const children = matches ? all_children.filter((child) => matches.has(child.id)) : all_children;
    const has_children = all_children.length > 0;
    const open = matches ? true : expanded.has(node.id);
    const selected = node.id === selected_id;
    return (
      <li key={node.id} role="treeitem" aria-level={depth + 1} aria-expanded={has_children ? open : undefined} aria-selected={selected}>
        <div className={cx(styles.row, selected && styles.selected)} style={{ paddingLeft: `${depth * 0.875}rem` }}>
          {has_children ? (
            <button type="button" className={styles.toggle} aria-label={format_text(open ? `Collapse ${node.name}` : `Expand ${node.name}`)} tabIndex={-1} onClick={() => toggle(node.id)}>
              <span className={open ? styles.rotated : undefined}>
                <Icon name="chevron_right" size={16} />
              </span>
            </button>
          ) : (
            <span className={styles.spacer} />
          )}
          <button type="button" className={styles.main} data-tree_row={node.id} onClick={() => on_select(node.id)} aria-current={selected ? "true" : undefined}>
            <span className={styles.kind_icon}>
              <Icon name={KIND_ICON[node.kind]} size={18} />
            </span>
            <span className={styles.name}>
              <Marquee text={node.name} />
            </span>
            {node.kind === "quiz_file" ? (
              show_drafts && node.quiz_status === "draft" ? (
                <Badge tone="warning">Draft</Badge>
              ) : (
                <span className={styles.count}>{node.question_count} Qs</span>
              )
            ) : null}
          </button>
        </div>
        {open && children.length > 0 ? (
          <ul className={styles.group} role="group">
            {children.map((child) => render(child, depth + 1))}
          </ul>
        ) : null}
      </li>
    );
  }

  return (
    <Card>
      <div className={styles.panel}>
        <SectionHead title="Subject Tree" note={`${index.by_id.size} Items`} />
        <SearchField label="Search Tree" value={query} on_change={set_query} />
        <Row justify="between">
          <Button icon="expand_all" onClick={expand_all}>Expand All</Button>
          <Button icon="collapse_all" onClick={collapse_all}>Collapse All</Button>
        </Row>
        <div className={styles.scroll}>
          {index.root ? (
            matches && matches.size <= 1 ? (
              <p style={{ color: "var(--text_muted)", padding: "var(--space_3)" }}>{format_text("No items match your search.")}</p>
            ) : (
              <ul className={styles.group} role="tree" aria-label="Subject Tree" onKeyDown={on_key}>
                {render(index.root, 0)}
              </ul>
            )
          ) : null}
        </div>
      </div>
    </Card>
  );
}
