import type { ReactNode } from 'react';
import { Icon, type IconName } from '@/components/common/icon';
import { Logo } from '@/components/common/logo';
import { APP_NAME } from '@/config/env';
import { format_text } from '@/shared/utils/format_text';

const HERO_NODES = [4, 7, 10, 13];
const HERO_POINTS: Array<{ icon: IconName; text: string }> = [
  { icon: 'check', text: 'Apply And Get Approved' },
  { icon: 'shield', text: 'Positions And Jersey Numbers' },
  { icon: 'calendar', text: 'Practices, Games And Attendance' },
];

function Hero() {
  return (
    <aside className="auth_hero">
      <div className="auth_hero_brand">
        <Logo className="auth_hero_logo" />
        <span>{APP_NAME}</span>
      </div>
      <h2 className="auth_hero_title">Build The Lineup. Run The Roster.</h2>
      <p className="auth_hero_text">Applications, rosters, jersey numbers and events for every team, in one place.</p>
      <div className="auth_hero_chain" aria-hidden="true">
        {HERO_NODES.map((number, index) => (
          <span key={number} className="auth_hero_node_wrap">
            <span className="auth_hero_node" style={{ animationDelay: `${index * 2}s` }}>#{number}</span>
            {index < HERO_NODES.length - 1 ? <span className="auth_hero_link" /> : null}
          </span>
        ))}
      </div>
      <ul className="auth_hero_points">
        {HERO_POINTS.map((point) => (
          <li key={point.text}>
            <Icon name={point.icon} />
            <span>{point.text}</span>
          </li>
        ))}
      </ul>
    </aside>
  );
}

export function AuthCard({ title, subtitle, children, footer, wide = false }: { title: string; subtitle?: string; children: ReactNode; footer?: ReactNode; wide?: boolean }) {
  return (
    <main className={`auth_page${wide ? ' auth_page_wide' : ''}`} id="main">
      <Hero />
      <div className="auth_panel">
        <section className={`card auth_card${wide ? ' auth_card_wide' : ''}`} aria-labelledby="auth_title">
          <header className="auth_head">
            <h1 id="auth_title">{format_text(title)}</h1>
            {subtitle ? <p>{format_text(subtitle)}</p> : null}
          </header>
          {children}
          {footer ? <footer className="auth_footer">{footer}</footer> : null}
        </section>
      </div>
    </main>
  );
}
