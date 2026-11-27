export function JerseyBadge({ number }: { number: number | null | undefined }) {
  const has_value = typeof number === 'number';
  return (
    <span className="jersey_badge" title={has_value ? `Jersey number ${number}` : 'No jersey number'}>
      <span className="visually_hidden">Jersey </span>
      {has_value ? number : '-'}
    </span>
  );
}
