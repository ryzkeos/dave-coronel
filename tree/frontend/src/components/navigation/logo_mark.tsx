import styles from "./logo_mark.module.css";

export function LogoMark() {
  return (
    <svg className={styles.mark} viewBox="0 0 64 64" aria-hidden="true" focusable="false">
      <rect className={styles.bg} width="64" height="64" rx="14" />
      <g className={styles.canopy}>
        <circle cx="31" cy="21" r="12" />
        <circle cx="18.5" cy="29" r="9.5" />
        <circle cx="45.5" cy="28" r="10.5" />
        <circle cx="32" cy="33" r="12" />
        <path d="M28.5 40h7l.5 10 6 6H22l6-6z" />
      </g>
      <path className={styles.check} d="M23.5 28l6.5 6.5 11.5-13" />
    </svg>
  );
}
