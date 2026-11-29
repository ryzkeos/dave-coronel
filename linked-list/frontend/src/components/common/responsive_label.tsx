import { format_text } from '@/shared/utils/format_text';

export function ResponsiveLabel({ long, short }: { long: string; short?: string }) {
  if (!short) return <>{format_text(long)}</>;
  return (
    <>
      <span className="rl_long">{format_text(long)}</span>
      <span className="rl_short" aria-hidden="true">{format_text(short)}</span>
    </>
  );
}
