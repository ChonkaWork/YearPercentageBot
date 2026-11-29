// Page skeleton: fixed head, one scroller, sticky foot. The solo strip sits right above the foot.
import type { ReactElement, ReactNode } from 'react';
import { ConnectionBanner } from './ConnectionBanner';
import { SoloStrip } from './SoloStrip';

export function Frame({ testId, head, foot, children, solo = true, noScroll = false }: {
  testId: string; head?: ReactNode; foot?: ReactNode; children?: ReactNode; solo?: boolean; noScroll?: boolean;
}): ReactElement {
  return (
    <div className="frame" data-testid={testId}>
      {head}
      <ConnectionBanner />
      {noScroll ? children : <div className="frame-scroll">{children}</div>}
      {solo ? <div className="gfoot"><SoloStrip /></div> : null}
      {foot}
    </div>
  );
}
