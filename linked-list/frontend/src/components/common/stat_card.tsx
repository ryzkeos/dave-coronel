import Link from 'next/link';
import { format_number } from '@/shared/utils/format';
import { format_text } from '@/shared/utils/format_text';
import { Marquee } from './marquee';
import { Icon, type IconName } from './icon';

export function StatCard({ icon, label, value, href }: { icon: IconName; label: string; value: number | null | undefined; href?: string }) {
  const body = (
    <>
      <span className="stat_icon"><Icon name={icon} /></span>
      <span className="stat_text">
        <span className="stat_value">{format_number(value)}</span>
        <span className="stat_label"><Marquee>{format_text(label)}</Marquee></span>
      </span>
    </>
  );
  return href ? <Link href={href} className="card stat_card stat_card_link">{body}</Link> : <div className="card stat_card">{body}</div>;
}
