"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Banner } from "@/components/common/banner";
import { Button } from "@/components/common/button";
import { Modal } from "@/components/common/modal";
import { TextField } from "@/components/common/text_field";
import { CHILD_KIND, NODE_KIND_LABEL } from "@/config/constants";
import { to_api_error } from "@/services/api_client";
import { tree_service } from "@/services/tree_service";
import type { TreeNode } from "@/types";

interface NodeFormModalProps {
  open: boolean;
  mode: "create" | "edit";
  parent: TreeNode | null;
  node: TreeNode | null;
  on_close: () => void;
  on_saved: (node: TreeNode, mode: "create" | "edit") => void;
}

export function NodeFormModal({ open, mode, parent, node, on_close, on_saved }: NodeFormModalProps) {
  const [name, set_name] = useState("");
  const [description, set_description] = useState("");
  const [errors, set_errors] = useState<Record<string, string>>({});
  const [form_error, set_form_error] = useState("");
  const [loading, set_loading] = useState(false);

  const kind = mode === "create" ? (parent ? CHILD_KIND[parent.kind] : null) : (node?.kind ?? null);
  const kind_label = kind ? NODE_KIND_LABEL[kind] : "Item";

  useEffect(() => {
    if (!open) return;
    set_name(mode === "edit" && node ? node.name : "");
    set_description(mode === "edit" && node ? (node.description ?? "") : "");
    set_errors({});
    set_form_error("");
  }, [open, mode, node]);

  async function on_submit(event: FormEvent) {
    event.preventDefault();
    if (!name.trim()) {
      set_errors({ name: "Name is required." });
      return;
    }
    set_loading(true);
    set_errors({});
    set_form_error("");
    try {
      const result =
        mode === "create" && parent
          ? await tree_service.create({ parent_id: parent.id, name, description })
          : await tree_service.update((node as TreeNode).id, { name, description });
      on_saved(result.node, mode);
    } catch (caught) {
      const error = to_api_error(caught);
      set_errors(error.fields);
      if (Object.keys(error.fields).length === 0) set_form_error(error.message);
    } finally {
      set_loading(false);
    }
  }

  return (
    <Modal
      open={open}
      title={mode === "create" ? `Add ${kind_label}` : `Edit ${kind_label}`}
      on_close={on_close}
      busy={loading}
      footer={
        <>
          <Button onClick={on_close} disabled={loading}>Cancel</Button>
          <Button variant="primary" type="submit" form="node_form" loading={loading}>
            {mode === "create" ? "Add" : "Save Changes"}
          </Button>
        </>
      }
    >
      <form id="node_form" onSubmit={on_submit} noValidate style={{ display: "grid", gap: "0.25rem" }}>
        {form_error ? <Banner tone="error">{form_error}</Banner> : null}
        <TextField label={`${kind_label} Name`} name="name" value={name} maxLength={120} onChange={(event) => set_name(event.target.value)} error={errors.name} />
        <TextField multiline label="Description (Optional)" name="description" value={description} maxLength={500} onChange={(event) => set_description(event.target.value)} error={errors.description} />
      </form>
    </Modal>
  );
}
