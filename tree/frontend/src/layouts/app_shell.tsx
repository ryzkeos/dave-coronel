"use client";

import { useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { SkeletonList } from "@/components/common/skeleton";
import { Logo } from "@/components/navigation/logo";
import { ProfileMenu } from "@/components/navigation/profile_menu";
import { SectionNav } from "@/components/navigation/section_nav";
import { ThemeToggle } from "@/components/navigation/theme_toggle";
import { use_auth } from "@/state/auth_context";
import styles from "./app_shell.module.css";

export function AppShell({ children }: { children: ReactNode }) {
  const { user, ready } = use_auth();
  const router = useRouter();

  useEffect(() => {
    if (ready && !user) router.replace("/login");
  }, [ready, user, router]);

  if (!ready || !user) {
    return (
      <div className={styles.boot}>
        <div className={styles.boot_inner}>
          <SkeletonList rows={4} label="Loading Your Workspace" />
        </div>
      </div>
    );
  }

  return (
    <div className={styles.shell}>
      <a href="#main_content" className="skip_link">
        Skip To Content
      </a>
      <header className={styles.header}>
        <div className={styles.bar}>
          <Logo />
          <div className={styles.tools}>
            <ThemeToggle />
            <ProfileMenu />
          </div>
        </div>
        <div className={styles.nav_row}>
          <SectionNav />
        </div>
      </header>
      <div className={styles.scroll}>
        <main id="main_content" className={styles.main}>
          {children}
        </main>
      </div>
    </div>
  );
}
