import type { ReactNode } from 'react';
import { format_text } from '@/shared/utils/format_text';

export function AuthCard({ title, subtitle, children, footer, wide = false }: { title: string; subtitle?: string; children: ReactNode; footer?: ReactNode; wide?: boolean }) {
  return (
    <main className="auth_page" id="main">
      <section className={`card auth_card${wide ? ' auth_card_wide' : ''}`} aria-labelledby="auth_title">
        <header className="auth_head">
          <h1 id="auth_title">{format_text(title)}</h1>
          {subtitle ? <p>{format_text(subtitle)}</p> : null}
        </header>
        {children}
        {footer ? <footer className="auth_footer">{footer}</footer> : null}
      </section>
    </main>
  );
}
