import type { TreeNode } from "@/types";
import { api } from "./api_client";

export const tree_service = {
  list: (signal?: AbortSignal) => api<{ nodes: TreeNode[] }>("/tree", { signal }),
  create: (body: { parent_id: number; name: string; description: string }) =>
    api<{ node: TreeNode }>("/nodes", { method: "POST", body }),
  update: (id: number, body: { name: string; description: string }) =>
    api<{ node: TreeNode }>(`/nodes/${id}`, { method: "PATCH", body }),
  remove: (id: number) => api<{ ok: true; removed: number }>(`/nodes/${id}`, { method: "DELETE" }),
};
