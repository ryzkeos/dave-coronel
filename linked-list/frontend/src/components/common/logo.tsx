export function Logo({ className = '', title }: { className?: string; title?: string }) {
  return (
    <svg className={`logo ${className}`.trim()} viewBox="0 0 48 48" fill="none" role={title ? 'img' : undefined} aria-label={title} aria-hidden={title ? undefined : true}>
      <path className="logo_shield" d="M24 2.5 43 8.8v14.6c0 11.2-7.8 18.9-19 22.1C12.8 42.3 5 34.6 5 23.4V8.8z" />
      <path className="logo_rim" d="M24 6.2 39.6 11.4v12c0 9.3-6.4 15.7-15.6 18.6C14.8 39.1 8.4 32.7 8.4 23.4v-12z" />
      <g className="logo_links" transform="rotate(-40 24 24)">
        <rect x="9" y="18.5" width="19" height="11" rx="5.5" />
        <rect x="20" y="18.5" width="19" height="11" rx="5.5" />
      </g>
    </svg>
  );
}
