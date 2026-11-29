import { useId } from "react";

interface LogoProps {
  size?: number;
  className?: string;
}

export function Logo({ size = 32, className }: LogoProps) {
  const gradient_id = useId();
  return (
    <svg className={`logo${className ? ` ${className}` : ""}`} viewBox="0 0 64 64" width={size} height={size} aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={gradient_id} x1="8" y1="4" x2="56" y2="62" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#5b8def" />
          <stop offset="1" stopColor="#1d4ed8" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="16" fill={`url(#${gradient_id})`}/>
      <rect x="11" y="14" width="42" height="40" rx="9" fill="#ffffff"/>
      <path d="M11 23a9 9 0 0 1 9-9h24a9 9 0 0 1 9 9v5H11z" fill="#1e3a8a"/>
      <path d="M23 9v10M41 9v10" stroke="#ffffff" strokeWidth="8" strokeLinecap="round"/>
      <path d="M23 9v10M41 9v10" stroke="#93aef7" strokeWidth="4" strokeLinecap="round"/>
      <path d="M20 42h24" stroke="#c7d7fe" strokeWidth="4" strokeLinecap="round"/>
      <path d="M20 42h12" stroke="#5b8def" strokeWidth="4" strokeLinecap="round"/>
      <circle cx="20" cy="42" r="4" fill="#5b8def"/>
      <circle cx="32" cy="42" r="4" fill="#5b8def"/>
      <circle cx="44" cy="42" r="6.5" fill="#f5a524"/>
      <circle cx="44" cy="42" r="2.5" fill="#ffffff"/>
    </svg>
  );
}
