import type { ReactElement } from 'react';
import { fmt, UK } from '../../content/uk';

export function Stars({ n }: { n: 0 | 1 | 2 | 3 }): ReactElement {
  return (
    <div className="stars" role="img" aria-label={fmt(UK.starsAria, { n })} data-stars={n} data-testid="stars">
      {[0, 1, 2].map((i) => (
        <svg key={i} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
          <path d="M12 2.5l2.9 6.1 6.6.8-4.9 4.5 1.3 6.6L12 17.2l-5.9 3.3 1.3-6.6L2.5 9.4l6.6-.8z"
            fill={i < n ? '#f2b25c' : 'rgba(239,224,189,.08)'} stroke={i < n ? '#ffd98a' : 'rgba(239,224,189,.45)'} strokeWidth="1.2" strokeLinejoin="round" />
        </svg>
      ))}
    </div>
  );
}
