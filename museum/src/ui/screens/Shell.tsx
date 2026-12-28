// The frame of every screen around the table: the floor, a part that scrolls, and a foot that is always on the screen. What
// is pinned takes its own room, so it never hides the last lines of the page. WS-B owns this file.
import type { ReactElement, ReactNode } from 'react';
import './floor.ts';

export function Shell({ testId, className, foot, children }: { testId: string; className?: string; foot?: ReactNode; children: ReactNode }): ReactElement {
  return (
    <main className={'screen shell' + (className ? ' ' + className : '')} data-testid={testId}>
      <div className="shell-scroll">{children}</div>
      {foot ? <div className="shell-foot">{foot}</div> : null}
    </main>
  );
}
