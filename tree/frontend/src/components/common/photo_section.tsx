"use client";

import { useRef, useState, type ChangeEvent } from "react";
import { to_api_error } from "@/services/api_client";
import { auth_service } from "@/services/auth_service";
import { use_auth } from "@/state/auth_context";
import { format_text } from "@/shared/utils/format_text";
import { Avatar } from "./avatar";
import { Button } from "./button";
import { Card } from "./card";
import { Row } from "./row";
import { use_toast } from "./toast";
import styles from "./photo_section.module.css";

const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_BYTES = 2 * 1024 * 1024;

export function PhotoSection() {
  const { user, set_user } = use_auth();
  const { notify } = use_toast();
  const input = useRef<HTMLInputElement>(null);
  const [busy, set_busy] = useState<"upload" | "remove" | null>(null);

  if (!user) return null;
  const has_photo = !!user.avatar_version;

  async function on_pick(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!ALLOWED_TYPES.includes(file.type)) {
      notify("Choose a JPEG, PNG, or WebP image.", "error");
      return;
    }
    if (file.size > MAX_BYTES) {
      notify("The image must be under 2 MB.", "error");
      return;
    }
    set_busy("upload");
    try {
      const result = await auth_service.upload_avatar(file);
      set_user(result.user);
      notify("Photo saved.", "success");
    } catch (caught) {
      notify(to_api_error(caught).message, "error");
    } finally {
      set_busy(null);
    }
  }

  async function on_remove() {
    set_busy("remove");
    try {
      const result = await auth_service.remove_avatar();
      set_user(result.user);
      notify("Photo removed.", "success");
    } catch (caught) {
      notify(to_api_error(caught).message, "error");
    } finally {
      set_busy(null);
    }
  }

  return (
    <Card>
      <div className={styles.photo}>
        <Avatar person={user} size="large" />
        <div className={styles.body}>
          <h2 className={styles.title}>{format_text("Profile Photo")}</h2>
          <p className={styles.note}>{format_text("JPEG, PNG, or WebP up to 2 MB.")}</p>
          <Row>
            <Button icon="plus" loading={busy === "upload"} disabled={busy !== null} onClick={() => input.current?.click()}>
              {has_photo ? "Change Photo" : "Upload Photo"}
            </Button>
            {has_photo ? (
              <Button variant="danger" icon="trash" loading={busy === "remove"} disabled={busy !== null} onClick={on_remove}>
                Remove Photo
              </Button>
            ) : null}
          </Row>
        </div>
      </div>
      <input ref={input} type="file" accept={ALLOWED_TYPES.join(",")} onChange={on_pick} tabIndex={-1} aria-hidden="true" />
    </Card>
  );
}
