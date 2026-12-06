// The hot-seat curtain (docs/PLAN.md 3.7, 4.6): opaque, nothing of the game behind it, not even in the DOM.
import type { ReactElement } from 'react';
import { fmt, UK } from '../../content/uk.ts';

export function Curtain({ toRole, name, onGo }: { toRole: 'ghost' | 'medium'; name: string; onGo: () => void }): ReactElement {
  const ghost = toRole === 'ghost';
  return (
    <div className="curtain" data-testid="curtain" data-to={toRole} role="dialog" aria-modal="true">
      <svg className="curtain-art" viewBox="0 0 120 120" aria-hidden="true">
        <path d="M18 112V54Q18 12 60 12Q102 12 102 54V112Z" fill="#241d2c" stroke="#4a3f52" strokeWidth="2" />
        <path d="M60 12V112M18 62H102" stroke="#4a3f52" strokeWidth="2" />
        <circle cx="86" cy="36" r="9" fill="#ffd98a" fillOpacity=".85" /><circle cx="90" cy="33" r="8" fill="#241d2c" />
      </svg>
      <h1>{ghost ? UK.curtainToGhost : UK.curtainToMedium}</h1>
      <p className="curtain-role">{fmt(UK.curtainRole, { name, role: ghost ? UK.roleGhost : UK.roleMedium })}</p>
      <p className="curtain-text">{ghost ? UK.curtainToGhostText : UK.curtainToMediumText}</p>
      <button type="button" className="btn primary" data-testid="btn-curtain" onClick={onGo}>{ghost ? UK.curtainToGhostBtn : UK.curtainToMediumBtn}</button>
    </div>
  );
}
