import type { TreeNode } from "@/types";

export interface TreeIndex {
  by_id: Map<number, TreeNode>;
  children: Map<number, TreeNode[]>;
  root: TreeNode | null;
}

export function build_index(nodes: TreeNode[]): TreeIndex {
  const by_id = new Map<number, TreeNode>();
  const children = new Map<number, TreeNode[]>();
  let root: TreeNode | null = null;
  for (const node of nodes) by_id.set(node.id, node);
  for (const node of nodes) {
    if (node.parent_id === null) {
      root = node;
      continue;
    }
    const list = children.get(node.parent_id) ?? [];
    list.push(node);
    children.set(node.parent_id, list);
  }
  for (const list of children.values()) list.sort((a, b) => a.position - b.position || a.name.localeCompare(b.name));
  return { by_id, children, root };
}

export function ancestors(index: TreeIndex, id: number): TreeNode[] {
  const chain: TreeNode[] = [];
  let current = index.by_id.get(id);
  while (current) {
    chain.unshift(current);
    current = current.parent_id === null ? undefined : index.by_id.get(current.parent_id);
  }
  return chain;
}

export interface SubtreeStats {
  items: number;
  quiz_files: number;
  published: number;
  questions: number;
}

export function subtree_stats(index: TreeIndex, id: number): SubtreeStats {
  const stats: SubtreeStats = { items: 0, quiz_files: 0, published: 0, questions: 0 };
  const stack = [...(index.children.get(id) ?? [])];
  while (stack.length > 0) {
    const node = stack.pop() as TreeNode;
    stats.items += 1;
    if (node.kind === "quiz_file") {
      stats.quiz_files += 1;
      stats.questions += node.question_count;
      if (node.quiz_status === "published") stats.published += 1;
    }
    stack.push(...(index.children.get(node.id) ?? []));
  }
  return stats;
}

export function matching_ids(index: TreeIndex, query: string): Set<number> | null {
  const text = query.trim().toLowerCase();
  if (!text) return null;
  const keep = new Set<number>();
  for (const node of index.by_id.values()) {
    if (node.kind === "all_subjects") continue;
    if (node.name.toLowerCase().includes(text)) {
      for (const item of ancestors(index, node.id)) keep.add(item.id);
    }
  }
  if (index.root) keep.add(index.root.id);
  return keep;
}
