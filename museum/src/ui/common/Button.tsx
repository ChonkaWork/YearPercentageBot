import type { ReactElement, ReactNode } from 'react';

export function Button({ children, testId, kind = 'secondary', disabled, on, className, onClick }: {
  children: ReactNode; testId?: string; kind?: 'primary' | 'secondary'; disabled?: boolean; on?: boolean; className?: string; onClick?: () => void;
}): ReactElement {
  return (
    <button type="button" className={['btn', kind, on ? 'on' : '', className ?? ''].filter(Boolean).join(' ')} data-testid={testId}
      disabled={disabled} aria-pressed={on} onClick={onClick}>{children}</button>
  );
}
