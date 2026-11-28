interface ResponsiveLabelProps {
  long: string;
  short: string;
}

export function ResponsiveLabel({ long, short }: ResponsiveLabelProps) {
  return (
    <>
      <span className="label_long">{long}</span>
      <span className="label_short">{short}</span>
    </>
  );
}
