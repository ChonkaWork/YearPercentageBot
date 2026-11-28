// Stand-in for V6's `<SealedSlot />` (PLAN-V2 8.6/8.7): the sealed overlay with the two envelopes. V7 swaps the one import in
// `Game2Screen.tsx` for the `SealedSlot` export of `ui2/reveal` and deletes this file.
import { UK2, fmt2 } from '../content2/uk2';
import { send2 } from './host2';
import { useGame } from '../state';

export function SealedSlot() {
  const snap = useGame((s) => s.session2);
  const g = snap?.game;
  if (!snap || !g || g.phase !== 'sealed') return null;
  const me = snap.seat, opp = me === 0 ? 1 : 0;
  const mine = g.players[me].ready;
  return (
    <div className="sealed-stub" data-testid="sealed-overlay">
      <div className="sealed-card">
        <h2>{UK2.sealedTitle}</h2>
        <p>{UK2.sealedText}</p>
        <button type="button" className="btn primary" data-testid="btn-ready" onClick={() => send2({ t: 'ready' })}>{UK2.btnReady}</button>
        {mine && <p>{fmt2(UK2.readyWait, { name: snap.names[opp] })}</p>}
        <p className="ready-opp" data-testid="ready-opp" data-ready={g.players[opp].ready ? '1' : '0'}>
          {g.players[opp].ready ? fmt2(UK2.readyOpp, { name: snap.names[opp] }) : ''}
        </p>
      </div>
    </div>
  );
}
