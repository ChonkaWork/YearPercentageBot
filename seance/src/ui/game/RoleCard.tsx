// The role card at the start of every game (docs/PLAN.md 3.3).
import type { ReactElement } from 'react';
import { UK } from '../../content/uk.ts';

function GhostArt(): ReactElement {
  return (
    <svg viewBox="-60 -70 120 140" aria-hidden="true">
      <ellipse cx="0" cy="58" rx="34" ry="5" fill="#000" fillOpacity=".35" />
      <path d="M-36 56V-6Q-36 -52 0 -52Q36 -52 36 -6V56Q28 46 20 56Q12 46 4 56Q-4 46 -12 56Q-20 46 -28 56Z" fill="#f6eedd" stroke="#d9cdb4" strokeWidth="2" />
      <ellipse cx="-13" cy="-12" rx="6" ry="9" fill="#2a2233" /><ellipse cx="13" cy="-12" rx="6" ry="9" fill="#2a2233" />
      <ellipse cx="0" cy="12" rx="4" ry="5" fill="#2a2233" fillOpacity=".85" />
    </svg>
  );
}
function MediumArt(): ReactElement {
  return (
    <svg viewBox="-60 -50 120 100" aria-hidden="true">
      <path d="M-48 0Q0 -34 48 0Q0 34 -48 0Z" fill="#33293d" stroke="#ffd98a" strokeWidth="3" />
      <path d="M-44 4Q0 30 44 4" fill="none" stroke="#ffd98a" strokeWidth="3.4" strokeLinecap="round" />
      <path d="M-32 14L-38 24M-16 20L-18 31M0 22V34M16 20L18 31M32 14L38 24" stroke="#ffd98a" strokeWidth="3" strokeLinecap="round" />
      <circle cx="30" cy="-30" r="9" fill="#ffd98a" fillOpacity=".8" /><circle cx="34" cy="-33" r="8" fill="#17131c" />
    </svg>
  );
}

export function RoleCard({ role, onGo }: { role: 'ghost' | 'medium'; onGo: () => void }): ReactElement {
  const ghost = role === 'ghost';
  return (
    <div className="role-card" data-testid="role-card" data-role={role} role="dialog" aria-modal="true">
      <div className="role-art">{ghost ? <GhostArt /> : <MediumArt />}</div>
      <h1>{ghost ? UK.roleCardGhost : UK.roleCardMedium}</h1>
      <p>{ghost ? UK.roleCardGhostText : UK.roleCardMediumText}</p>
      <button type="button" className="btn primary" data-testid="btn-role-go" onClick={onGo}>{UK.roleCardGo}</button>
    </div>
  );
}
