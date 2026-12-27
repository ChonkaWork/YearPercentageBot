// The brass name plate with engraved capitals (docs/PLAN.md 9.2).
import type { ReactElement, ReactNode } from 'react';

export function Plate({ children, className, testId }: { children: ReactNode; className?: string; testId?: string }): ReactElement {
  return <span className={'plate' + (className ? ' ' + className : '')} data-testid={testId}>{children}</span>;
}
