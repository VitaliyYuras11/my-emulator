import { ICONS } from './fbIcons';

export default function Icon({ name, size = 16 }: { name: string; size?: number }) {
  if (name === 'tabAdset') {
    return (
      <svg className="svg" width={size} height={size} viewBox="0 0 48 48" aria-hidden>
        <g fill="none" stroke="currentColor" strokeWidth="4">
          <rect x="5.5" y="5.5" width="14" height="14" rx="3" />
          <rect x="28.5" y="5.5" width="14" height="14" rx="3" />
          <rect x="5.5" y="28.5" width="14" height="14" rx="3" />
          <rect x="28.5" y="28.5" width="14" height="14" rx="3" />
        </g>
        <g fill="currentColor"><rect x="9.5" y="9.5" width="6" height="6" rx="1.5" /><rect x="33.5" y="33.5" width="6" height="6" rx="1.5" /></g>
      </svg>
    );
  }
  if (name === 'flaskSm') {
    return (
      <svg className="svg" width={size} height={size} viewBox="0 0 16 16" aria-hidden>
        <path d="M6 1.5h4M6.8 1.5v4.2L2.6 12.4c-.5.9.1 2.1 1.2 2.1h8.4c1.1 0 1.7-1.2 1.2-2.1L9.2 5.7V1.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M4.6 10h6.8l1.4 2.4c.2.4-.1.8-.5.8H3.7c-.4 0-.7-.4-.5-.8z" fill="currentColor" />
      </svg>
    );
  }
  if (name === 'compare') {
    return (
      <svg className="svg" width={size} height={size} viewBox="0 0 16 16" aria-hidden>
        <g fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round">
          <rect x="1.8" y="1.8" width="12.4" height="12.4" rx="2" />
          <path d="M5 6.2h4.6M8 4.4l1.8 1.8L8 8M11 9.8H6.4M8 8l-1.8 1.8L8 11.6" strokeLinecap="round" />
        </g>
      </svg>
    );
  }
  if (name === 'actionsUp') {
    return (
      <svg className="svg" width={size} height={size} viewBox="0 0 24 24" aria-hidden>
        <g fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="9" />
          <path d="M12 16.5V8M8.2 11.6 12 7.8l3.8 3.8" />
        </g>
      </svg>
    );
  }
  const ic = ICONS[name];
  if (!ic) return null;
  return (
    <svg
      className="svg"
      width={size}
      height={size}
      viewBox={ic.vb}
      fill="currentColor"
      aria-hidden
      dangerouslySetInnerHTML={{ __html: ic.html }}
    />
  );
}
