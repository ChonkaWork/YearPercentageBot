// Results 2 (PLAN-V2 6.5, 7.1): the staged reveal of the sealed scores, then the results screen. A page that loads into a game that is
// already over shows the results at once with «Переглянути ще раз».
import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { UK } from '../../content/uk';
import { fmt2, UK2 } from '../../content2/uk2';
import { finalScores } from '../../engine2';
import { gameAudio } from '../../game/audioHost';
import { leave, reducedMotion, rematch } from '../../game/sessionHost';
import { useUi } from '../../game/uiStore';
import { createRevealPlayer } from '../../game2/revealPlayer';
import { endReveal, revealDue, setActivePlayer } from '../../game2/revealFlow';
import { registerReveal } from '../../game2/revealDebug';
import { buildRevealScript } from '../../game2/revealScript';
import type { Session2Snapshot } from '../../shared/session';
import type { Seat } from '../../shared/types';
import type { Final2, Game2State } from '../../shared/types2';
import { useGame } from '../../state';
import { Board2 } from '../board/Board2';
import { Ledger } from '../reveal/Ledger';
import { RevealStage } from '../reveal/RevealStage';

registerReveal();

function Loaded({ snap, g }: { snap: Session2Snapshot; g: Game2State & { final: [Final2, Final2] } }) {
  const seat = snap.seat;
  const opp: Seat = seat === 0 ? 1 : 0;
  const names = snap.names;
  const fin = g.final;
  const reduced = reducedMotion();
  // a new snapshot object of the same finished game (presence, rematch flags) must not restart the reveal
  const script = useMemo(() => buildRevealScript(g, seat, { reduced }),
  // eslint-disable-next-line react-hooks/exhaustive-deps
  [g.seed, seat, reduced]);
  const due = useMemo(() => revealDue(g.seed), [g.seed]);
  const player = useMemo(() => createRevealPlayer(script, {
    audio: gameAudio, fast: () => useUi.getState().fast, reduced: reducedMotion, startDone: !due,
  }), [script, due]);
  const view = useSyncExternalStore(player.subscribe, player.view, player.view);
  const [playing, setPlaying] = useState(due);
  const [big, setBig] = useState<Seat | null>(null);
  const done = view.done;

  useEffect(() => {
    setActivePlayer(player);
    return () => setActivePlayer(null);
  }, [player]);
  useEffect(() => {
    if (due) gameAudio.playSfx('drum');
    return () => endReveal(g.seed);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [g.seed]);
  useEffect(() => {
    if (done && playing) { setPlaying(false); endReveal(g.seed); }
  }, [done, playing, g.seed]);

  const state = player.state();
  const showReveal = playing && !done;
  const w = g.winner;
  const text = w === 'tie' ? UK2.results2Tie : w === seat ? UK2.results2Win : fmt2(UK2.results2Lose, { name: names[opp] });
  const margin = Math.abs(fin[0].total - fin[1].total);
  const waiting = snap.rematch[seat];

  if (showReveal) {
    return (
      <div className="screen results2-screen rv-screen" data-testid="results2-screen" data-mode="reveal">
        <div className="rv-wrap">
          <RevealStage g={g} fin={fin} seat={seat} names={names} player={player} onSkip={() => player.skip()} />
          <Ledger rows={state.ledger} seat={seat} names={names} active={view.step?.cat ?? null} running={view.running} showLead={state.ledger[state.ledger.length - 1].value[0] !== null} />
        </div>
      </div>
    );
  }

  return (
    <div className="screen results2-screen rv-screen" data-testid="results2-screen" data-mode="results">
      <div className="rv-wrap results">
        <div className="winner-ribbon rv-winner" data-testid="winner2" data-winner={String(w)}>{text}</div>
        <div className="rv-margin">{w === 'tie' ? '' : margin > 0 ? fmt2(UK2.results2Margin, { n: margin }) : UK2.results2TieBreak}</div>
        <div className="rv-finals">
          {([seat, opp] as const).map((s, i) => (
            <button
              key={s} type="button" className={`rv-final${w === s ? ' win' : ''}`} onClick={() => { gameAudio.playSfx('click'); setBig(s); }}
              data-testid={i === 0 ? 'final2-own' : 'final2-opp'} aria-label={names[s]}
            >
              <span className="nm">{names[s]}</span>
              <span className="rv-final-board">
                <Board2 layout={g.layout} pieces={g.players[s].pieces} round={7} variant="final" names={false}
                  litWindows={fin[s].castle.cells} looseMarks={fin[s].loose} litExits={fin[s].networks.flatMap((n) => n.exits)} />
              </span>
              <span className="tot" data-testid={i === 0 ? 'total2-own' : 'total2-opp'}>{fin[s].total}</span>
            </button>
          ))}
        </div>
        <Ledger rows={state.ledger} seat={seat} names={names} active={null} running={null} showLead />
        <div className="rv-actions">
          <button className="btn primary" data-testid="btn-rematch2" disabled={waiting} onClick={() => { gameAudio.playSfx('click'); rematch(); }}>
            {waiting ? UK.rematchWait : UK2.rematch2}
          </button>
          <button className="btn" data-testid="btn-replay" onClick={() => { gameAudio.playSfx('click'); player.replay(); setPlaying(true); gameAudio.playSfx('drum'); }}>{UK2.revReplay}</button>
          <button className="btn quiet" data-testid="btn-home2" onClick={() => { gameAudio.playSfx('back'); leave(); }}>{UK.home}</button>
        </div>
      </div>
      {big !== null && (
        <div className="rv-big" data-testid="final2-big" onClick={() => setBig(null)} role="presentation">
          <div className="rv-big-inner">
            <div className="rv-big-name">{names[big]}</div>
            <div className="rv-big-board">
              <Board2 layout={g.layout} pieces={g.players[big].pieces} round={7} variant="final" testId="board2-final-big"
                litWindows={fin[big].castle.cells} looseMarks={fin[big].loose} litExits={fin[big].networks.flatMap((n) => n.exits)} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function Results2Screen() {
  const snap = useGame((s) => s.session2);
  const g = snap?.game ?? null;
  // a finished game always carries `final`; compute it when a client shows an unfinished state (should not happen)
  if (!snap || !g || g.phase !== 'over') {
    return (
      <div className="screen results2-screen" data-testid="results2-screen" data-mode="empty">
        <div className="screen-inner">
          <button className="btn quiet" data-testid="btn-home2" onClick={() => leave()}>{UK.home}</button>
        </div>
      </div>
    );
  }
  const withFinal = (g.final ? g : { ...g, final: finalScores(g) }) as Game2State & { final: [Final2, Final2] };
  return <Loaded key={g.seed} snap={snap} g={withFinal} />;
}
