import type { ReactElement, ReactNode } from 'react';

/** One screen: the full dynamic viewport height, the night background comes from the body. */
export function Frame({ testId, className, children }: { testId: string; className?: string; children: ReactNode }): ReactElement {
  return <main className={'screen' + (className ? ' ' + className : '')} data-testid={testId}>{children}</main>;
}
