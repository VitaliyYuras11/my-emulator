import { ICONS } from './fbIcons';

export default function Icon({ name, size = 16 }: { name: string; size?: number }) {
  if (name === 'tabAdset') {
    return (
      <svg className="svg" width={size} height={size} viewBox="0 0 20 20" aria-hidden>
        <g fill="none" stroke="currentColor" strokeWidth="1.8">
          <rect x="2" y="2" width="6.5" height="6.5" rx="1.5" />
          <rect x="11.5" y="2" width="6.5" height="6.5" rx="1.5" />
          <rect x="2" y="11.5" width="6.5" height="6.5" rx="1.5" />
          <rect x="11.5" y="11.5" width="6.5" height="6.5" rx="1.5" />
        </g>
        <circle cx="5.25" cy="5.25" r="1.2" fill="currentColor" />
        <circle cx="14.75" cy="14.75" r="1.2" fill="currentColor" />
      </svg>
    );
  }
  if (name === 'filter') {
    return (
      <svg className="svg" width={size} height={size} viewBox="0 0 16 16" aria-hidden>
        <path d="M1.5 2.25h13l-5.1 5.3v4.4l-2.8 1.8v-6.2z" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
      </svg>
    );
  }
  if (name === 'searchFilter') {
    return (
      <svg className="svg" width={size} height={size} viewBox="0 0 20 20" aria-hidden>
        <circle cx="8.6" cy="8.6" r="5.6" fill="none" stroke="currentColor" strokeWidth="1.6" />
        <path d="m12.8 12.8 4 4M14.4 3.2v4.2M12.3 5.3h4.2" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
      </svg>
    );
  }
  if (name === 'chartSquare') {
    return (
      <svg className="svg" width={size} height={size} viewBox="0 0 16 16" aria-hidden>
        <rect x="1.5" y="1.5" width="13" height="13" rx="1.5" fill="none" stroke="currentColor" strokeWidth="1.5" />
        <path d="m3.5 10.5 2.4-2.4 2.2 1.7 3.8-4.3m-2 0h2v2" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  if (name === 'refresh') {
    return (
      <svg className="svg" width={size} height={size} viewBox="0 0 20 20" fill="none" aria-hidden>
        <path d="M16.5 7A7 7 0 0 0 4.4 5.1L2.5 7m0-4.5V7H7" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M3.5 13A7 7 0 0 0 15.6 14.9L17.5 13m0 4.5V13H13" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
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
