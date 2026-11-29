import { useEffect, useRef } from 'react';
import { fmt, UK } from '../../content/uk';
import { gameAudio } from '../../game/audioHost';
import { leave, rematch, runtime } from '../../game/sessionHost';
import { ROUNDS } from '../../shared/constants';
import { useGame } from '../../state';
import { Board } from '../board/Board';
import { ScoreTable } from '../components/ScoreTable';
import { TrainLayer } from '../train/TrainLayer';

export function ResultsScreen() {
  const snap = useGame((s) => s.session);
  const record = useGame((s) => s.recordGame);
  const nav = useGame((s) => s.nav);
  const g = snap?.game ?? null;
  const done = useRef<string | null>(null);

  const key = g ? `${g.seed}:${g.pairId}:${g.maps[0].id}` : null;
  useEffect(() => {
    if (!snap || !g || !g.final || g.winner === null || done.current === key) return;
    done.current = key;
    const won = g.winner === snap.seat;
    record({ won, score: g.final[snap.seat].total, seed: g.seed });
    gameAudio.playSfx(won ? 'win' : g.winner === 'tie' ? 'win' : 'lose');
  }, [snap, g, key, record]);

  if (!snap || !g || !g.final) {
    return (
      <div className="screen results-screen" data-testid="results-screen">
        <div className="screen-inner"><button className="btn" data-testid="btn-home" onClick={() => { leave(); nav('title'); }}>{UK.home}</button></div>
      </div>
    );
  }
  const seat = snap.seat;
  const opp = seat === 0 ? 1 : 0;
  const w = g.winner;
  const text = w === 'tie' ? UK.resultsTie : w === seat ? UK.resultsWin : fmt(UK.resultsLose, { name: snap.names[opp] });
  const waiting = snap.rematch[seat];

  return (
    <div className="screen results-screen" data-testid="results-screen">
      <div className="screen-inner">
        <div className="winner-ribbon" data-testid="winner" data-winner={String(w)}>{text}</div>
        <div className="final-boards">
          {([seat, opp] as const).map((s, i) => (
            <div key={s} className={`final-card${w === s ? ' win' : ''}`}>
              <div className="nm">{snap.names[s]}</div>
              <div style={{ width: '100%' }} data-testid={i === 0 ? 'final-own' : 'final-opp'}>
                <Board map={g.maps[s]} board={g.players[s].board} round={ROUNDS} variant="final" names={false}>
                  <TrainLayer runtime={runtime} board={i === 0 ? 'own' : 'opp'} variant="full" />
                </Board>
              </div>
              <div className="tot" data-testid={i === 0 ? 'total-own' : 'total-opp'}>{g.final![s].total}</div>
            </div>
          ))}
        </div>
        <div className="panel">
          <ScoreTable g={g} seat={seat} name={snap.names[seat]} final={g.final[seat]} />
          <ScoreTable g={g} seat={opp} name={snap.names[opp]} final={g.final[opp]} />
        </div>
        <button className="btn primary" data-testid="btn-rematch" disabled={waiting} onClick={() => { gameAudio.playSfx('click'); rematch(); }}>
          {waiting ? UK.rematchWait : snap.mapMode === 'different' ? UK.rematchSwap : UK.rematch}
        </button>
        <button className="btn quiet" data-testid="btn-home" onClick={() => { gameAudio.playSfx('back'); leave(); }}>{UK.home}</button>
      </div>
    </div>
  );
}
