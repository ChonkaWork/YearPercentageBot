import type { ReactElement, ReactNode } from 'react';
import { ConnectionBanner } from './ConnectionBanner';

export function Frame({ testId, head, foot, children, scroll = true }: { testId: string; head?: ReactNode; foot?: ReactNode; children: ReactNode; scroll?: boolean }): ReactElement {
  return (
    <main className="frame" data-testid={testId}>
      {head ? <header className="frame-head">{head}</header> : null}
      <ConnectionBanner />
      <div className={scroll ? 'frame-scroll' : 'frame-fixed'}>{children}</div>
      {foot ? <footer className="frame-foot">{foot}</footer> : null}
    </main>
  );
}
