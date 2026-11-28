import type { ReactNode } from "react";
import { Logo } from "@/components/navigation/logo";
import { ThemeToggle } from "@/components/navigation/theme_toggle";
import { format_text } from "@/shared/utils/format_text";
import styles from "./auth_card.module.css";

interface AuthCardProps {
  title: string;
  subtitle: string;
  children: ReactNode;
  footer: ReactNode;
}

export function AuthCard({ title, subtitle, children, footer }: AuthCardProps) {
  return (
    <div className={styles.page}>
      <div className={styles.corner}>
        <ThemeToggle />
      </div>
      <section className={styles.card} aria-labelledby="auth_title">
        <div className={styles.brand}>
          <Logo />
        </div>
        <div className={styles.titles}>
          <h1 id="auth_title" className={styles.title}>
            {format_text(title)}
          </h1>
          <p className={styles.subtitle}>{format_text(subtitle)}</p>
        </div>
        {children}
        <div className={styles.footer}>{footer}</div>
      </section>
    </div>
  );
}
