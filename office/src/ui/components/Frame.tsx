import type { ReactElement, ReactNode } from 'react';

export function Frame({ testId, children, className, phase }: { testId: string; children: ReactNode; className?: string; phase?: string }): ReactElement {
  return <main className={`frame ${className ?? ''}`} data-testid={testId} data-phase={phase}>{children}</main>;
}
