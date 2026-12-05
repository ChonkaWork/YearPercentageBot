// The sealed phase (PLAN-V2 6.4): after round 7 two wax-sealed envelopes with the two names, the text of 9.1 and «Відкрити конверти».
// Both boards stay visible behind the translucent backdrop. A tap makes my seal glow and shows who we are waiting for; when both
// have tapped, the hub flips the game to `over` and Results 2 starts the reveal on both phones.
import { fmt2, UK2 } from '../../content2/uk2';
import { gameAudio } from '../../game/audioHost';
import { send2 } from '../../game2/host2';
import { useGame } from '../../state';

function Envelope({ name, ready, mine }: { name: string; ready: boolean; mine: boolean }) {
  return (
    <div className={`rv-env${ready ? ' ready' : ''}${mine ? ' mine' : ' theirs'}`} data-ready={ready ? '1' : '0'} data-testid={mine ? 'envelope-own' : 'envelope-opp'}>
      <svg viewBox="0 0 120 92" aria-hidden="true">
        <rect x="6" y="14" width="108" height="70" rx="7" className="env-body" />
        <path d="M6 20 L60 58 L114 20" className="env-fold" />
        <path d="M6 84 L48 50 M114 84 L72 50" className="env-fold soft" />
        <g className="env-seal" transform="translate(60 56)">
          <circle r="22" className="seal-glow" />
          <path d="M-17 -3 Q-20 -14 -9 -17 Q0 -23 9 -17 Q20 -14 17 -3 Q22 7 12 14 Q0 21 -12 14 Q-22 7 -17 -3 Z" className="seal-wax" />
          <circle r="11" className="seal-ring" />
          <path d="M0 -7 L2.2 -2.2 L7.4 -1.8 L3.4 1.6 L4.6 6.8 L0 4 L-4.6 6.8 L-3.4 1.6 L-7.4 -1.8 L-2.2 -2.2 Z" className="seal-star" />
        </g>
      </svg>
      <span className="env-name">{name}</span>
    </div>
  );
}

/** The overlay itself; V5's game screen mounts `SealedSlot`, which renders it only while the phase is `sealed`. */
export function SealedOverlay() {
  const snap = useGame((s) => s.session2);
  const g = snap?.game ?? null;
  if (!snap || !g) return null;
  const seat = snap.seat;
  const opp = seat === 0 ? 1 : 0;
  const mine = g.players[seat].ready;
  const theirs = g.players[opp].ready;
  const oppName = snap.names[opp];
  const press = (): void => {
    if (mine) return;
    gameAudio.playSfx('seal');
    send2({ t: 'ready' });
  };
  return (
    <div className="rv-sealed" data-testid="sealed-overlay" role="dialog" aria-modal="true">
      <div className="rv-sealed-card">
        <h2 className="display rv-sealed-title">{g.expansions.rivers || g.expansions.lakes ? UK2.sealedTitle6 : UK2.sealedTitle}</h2>
        <div className="rv-envs">
          <Envelope name={snap.names[seat]} ready={mine} mine />
          <Envelope name={oppName} ready={theirs} mine={false} />
        </div>
        <p className="rv-sealed-text">{UK2.sealedText}</p>
        <button className="btn primary rv-ready-btn" data-testid="btn-ready" disabled={mine} onClick={press}>
          {mine ? UK2.readyMine : UK2.btnReady}
        </button>
        <div className="rv-ready-lines" aria-live="polite">
          {mine && !theirs && <p className="rv-wait" data-testid="ready-wait">{fmt2(UK2.readyWait, { name: oppName })}</p>}
          <p className={`rv-opp-ready${theirs ? ' on' : ''}`} data-testid="ready-opp" data-ready={theirs ? '1' : '0'}>
            {theirs ? fmt2(UK2.readyOpp, { name: oppName }) : ''}
          </p>
        </div>
      </div>
    </div>
  );
}

/** The slot V5's Game 2 screen mounts: nothing unless the game is in the sealed phase. */
export function SealedSlot() {
  const phase = useGame((s) => s.session2?.game?.phase ?? null);
  return phase === 'sealed' ? <SealedOverlay /> : null;
}
