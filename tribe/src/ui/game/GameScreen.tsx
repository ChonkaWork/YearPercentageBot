// The bare game screen of step 0: the view as text and every legal intent as a button, so that a whole game can be clicked.
// WS-A replaces it with PLAN 4.3.
import type { ReactElement } from 'react';
import { cardName, fmt, shortName, taskName, UK } from '../../content/theme/uk';
import { ROLE_UK } from '../../content/theme/names';
import { RULES } from '../../content/cards';
import { legalIntents } from '../../engine/engine';
import { send } from '../../game/sessionHost';
import type { GameView, Intent, Seat } from '../../shared/types';
import { useApp } from '../../state/store';
import { Frame } from '../common/Frame';

const label = (i: Intent): string => {
  if (i.t === 'flip') return UK.btnFlip;
  if (i.t === 'again') return UK.btnAgain;
  const what = i.t === 'pass' ? UK.btnPass : `${i.t === 'lure' ? UK.btnLure : ''} ${ROLE_UK[i.role].many}`.trim();
  return i.task ? `${what} + ${taskName(i.task)}` : what;
};

function table(v: GameView, names: [string, string]): string {
  const camp = (s: Seat): string => `${names[s]}: ${v.camps[s].score}\n  ${v.camps[s].home.map(cardName).join(', ') || '-'}\n  ${v.camps[s].done.map(taskName).join(', ')}`;
  return [
    `${v.deckLeft} / ${v.deckTotal}`,
    v.tasks.map((t) => (t ? taskName(t) : '-')).join(' | '),
    v.row.map(cardName).join(', '),
    camp(v.you), camp(v.you === 0 ? 1 : 0),
  ].join('\n');
}

export function GameScreen(): ReactElement | null {
  const snap = useApp((s) => s.snap);
  const openShellSheet = useApp((s) => s.openShellSheet);
  const v = snap.view;
  if (!v) return null;
  const names: [string, string] = [snap.names[0] ?? '', snap.names[1] ?? ''];
  const down = snap.link !== 'online' && snap.link !== 'local';
  return (
    <Frame testId="game-screen">
      <div className="stub-row">
        <p data-testid="turn-chip">{v.yourTurn && snap.mode !== 'hotseat' ? UK.turnYours : fmt(snap.mode === 'bot' ? UK.turnBot : UK.turnTheirs, { name: shortName(names[v.turn]) })}</p>
        <button type="button" className="btn" data-testid="btn-help" aria-label={UK.btnHelp} onClick={() => openShellSheet('howto')}>?</button>
      </div>
      <pre className="stub-text">{table(v, names)}</pre>
      <div className="stub-row stub-legal">
        {legalIntents(RULES, v, v.you).map((i, n) => (
          <button type="button" className="btn" key={JSON.stringify(i)} data-testid={`legal-${n}`} disabled={down} onClick={() => send(i)}>{label(i)}</button>
        ))}
      </div>
    </Frame>
  );
}
