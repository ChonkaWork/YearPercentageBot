import { memo, useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import type { ReactElement } from 'react';
import { fmt, UK } from '../../content/uk';
import { tileOf } from '../../content/tiles';
import { cloneGrid, gridOf, putTile, scoreGrid } from '../../engine/land';
import { leaveGame, partnerSeat, send, setSeat } from '../../game/sessionHost';
import type { GameView, Seat, TileId } from '../../shared/types';
import { useApp } from '../../state/store';
import { Board } from '../board/Board';
import { cellProblem, glowCells, legalOf, reducePlacing, selected, type PlaceCtx, type Placing, type PlacingAction } from '../board/placing';
import { allowedRange, boardWindow, cellKey } from '../board/window';
import { ActionBar } from '../components/ActionBar';
import { Confirm } from '../components/Confirm';
import { ConnectionBanner } from '../components/ConnectionBanner';
import { HowTo } from '../components/HowTo';
import { IconMenu } from '../components/Icons';
import { Rows } from '../components/Rows';
import { SeatChip } from '../components/SeatChip';
import { Sheet } from '../components/Sheet';
import { TurnStrip } from '../components/TurnStrip';

const BoardMemo = memo(Board);

type Ask = null | 'drown' | 'leave';

export function GameScreen({ v }: { v: GameView }): ReactElement {
  const snap = useApp((s) => s.snap);
  const sheet = useApp((s) => s.sheet);
  const openSheet = useApp((s) => s.openSheet);
  const pushToast = useApp((s) => s.pushToast);
  const debug = useApp((s) => s.debug);
  const me = v.seat;
  const other = partnerSeat(snap);
  const names = snap.names;
  const hotseat = snap.mode === 'hotseat';
  const botName = snap.mode === 'bot' ? names[1] : null;
  const myTurn = v.turn === me;
  const linkOk = snap.link === 'online' || snap.link === 'local';

  const [look, setLook] = useState<'mine' | 'theirs'>('mine');
  const [ask, setAsk] = useState<Ask>(null);
  const [pending, setPending] = useState(false);
  const [shake, setShake] = useState<{ x: number; y: number; n: number } | null>(null);
  const [pulse, setPulse] = useState(0);
  const mount = useRef<{ seq: number; seat: Seat }>({ seq: v.last?.seq ?? 0, seat: me });
  const [settle, setSettle] = useState<TileId | null>(null);

  const myGrid = useMemo(() => gridOf(v.lands[me], tileOf), [v.lands, me]);
  const theirPlaced = v.lands[other];
  const ctx: PlaceCtx = useMemo(() => ({ grid: myGrid, tileOf, size: v.rules.size }), [myGrid, v.rules.size]);
  const ctxRef = useRef(ctx);
  ctxRef.current = ctx;
  const [placing, dispatch] = useReducer((s: Placing | null, a: PlacingAction | { type: 'clear' }) => (a.type === 'clear' ? null : reducePlacing(s, a, ctxRef.current)), null);

  // an accepted move: drop the ghost, pulse the partner's thumbnail, settle the new tile
  const lastSeq = v.last?.seq ?? 0;
  useEffect(() => {
    if (lastSeq === mount.current.seq) return;
    mount.current.seq = lastSeq;
    setPending(false);
    const last = v.last;
    if (!last) return;
    if (last.seat === me || hotseat) { dispatch({ type: 'clear' }); }
    if (last.seat !== me && !hotseat) setPulse((n) => n + 1);
    if (last.placed) setSettle(last.tile);
    if (last.placed && last.seat !== me && look === 'theirs') setSettle(last.tile);
  }, [lastSeq]);   // eslint-disable-line react-hooks/exhaustive-deps

  // rejected: the ghost stays, the controls come back
  useEffect(() => { if (snap.lastError) setPending(false); }, [snap.lastError]);
  // hotseat: the seat flips with the turn
  useEffect(() => { if (mount.current.seat !== me) { mount.current.seat = me; dispatch({ type: 'clear' }); setLook('mine'); } }, [me]);
  // the selected tile was taken by the partner
  useEffect(() => {
    if (placing && v.row.find((r) => r.tile === placing.tile)?.by) dispatch({ type: 'clear' });
  }, [v.row, placing]);
  // a new round: nothing selected can survive (the row changed)
  useEffect(() => { dispatch({ type: 'clear' }); }, [v.round]);

  const tile = placing ? tileOf(placing.tile) : null;
  const legal = useMemo(() => (tile ? legalOf(myGrid, tile, v.rules.size) : []), [tile, myGrid, v.rules.size]);
  const glow = useMemo(() => (placing ? glowCells(legal) : undefined), [placing, legal]);
  const noSpot = !!placing && legal.length === 0;
  const pl = selected(placing);
  const gain = useMemo(() => {
    if (!pl || !tile) return null;
    const g = cloneGrid(myGrid);
    putTile(g, tile, pl);
    return scoreGrid(g) - scoreGrid(myGrid);
  }, [pl, tile, myGrid]);

  const showMine = look === 'mine' || !!placing;
  const shownPlaced = showMine ? v.lands[me] : theirPlaced;
  const theirGrid = useMemo(() => gridOf(theirPlaced, tileOf), [theirPlaced]);
  const shownGrid = showMine ? myGrid : theirGrid;
  const win = useMemo(() => boardWindow(shownGrid, v.rules.size), [shownGrid, v.rules.size]);
  const allowed = useMemo(() => allowedRange(shownGrid, v.rules.size), [shownGrid, v.rules.size]);

  const onPick = useCallback((id: TileId) => {
    setLook('mine');
    dispatch({ type: 'select', tile: id });
  }, []);

  const onCell = useCallback((x: number, y: number) => {
    if (!showMine || !placing) return;
    if (glow?.has(cellKey(x, y))) { dispatch({ type: 'tap', x, y }); return; }
    const why = cellProblem(myGrid, x, y, v.rules.size);
    setShake((s) => ({ x, y, n: (s?.n ?? 0) + 1 }));
    pushToast(fmt(UK.spotProblems[why], { n: v.rules.size }), 'error');
  }, [showMine, placing, glow, myGrid, v.rules.size, pushToast]);

  const confirm = (): void => {
    if (!placing || !pl || !myTurn || pending) return;
    setPending(true);
    send({ t: 'place', tile: placing.tile, x: pl.x, y: pl.y, dir: pl.dir });
  };
  const drown = (): void => {
    if (!placing || !myTurn) return;
    setAsk(null); setPending(true);
    send({ t: 'drown', tile: placing.tile });
  };

  const canAct = myTurn && linkOk && !pending;
  const hint = placing
    ? (noSpot ? '' : !myTurn ? UK.tryOn : pl ? UK.placeAdjust : UK.placePickSpot)
    : look === 'theirs' ? UK.viewingTheirs : '';

  const scoreOf = (s: Seat): ReactElement => (<span className={`score seat-${s}`}><SeatChip seat={s} name={names[s]} /><span className="sr-only">{names[s]}</span><b>{v.scores[s]}</b></span>);

  return (
    <main className="frame game" data-testid="game-screen" data-round={v.round} data-turn={v.turn ?? ''}>
      <header className="gamehead">
        <h1 className="round" data-testid="round-line">{v.round === v.rules.rounds ? UK.lastRound : fmt(UK.roundLine, { n: v.round, total: v.rules.rounds })}</h1>
        <div className="scores" role="group" aria-label={fmt(UK.scoreAria, { a: v.scores[me], b: v.scores[other] })} data-testid="scores">{scoreOf(me)}{scoreOf(other)}</div>
        <button type="button" className="iconbtn" data-testid="btn-menu" aria-label={UK.btnHowTo} onClick={() => openSheet('menu')}><IconMenu /></button>
      </header>
      <ConnectionBanner />
      {hotseat ? <div className="hotseat-banner" data-testid="hotseat-banner">{fmt(UK.hotseatBanner, { name: names[me] ?? '' })}{debug ? <button type="button" className="linkbtn" data-testid="btn-debug-seat" onClick={() => setSeat(other)}>{UK.debugSwitch}</button> : null}</div> : null}
      <Rows v={v} names={names} selected={placing?.tile ?? null} onPick={onPick} />
      <TurnStrip v={v} names={names} botName={botName} hint={hint} />
      <div className="board-area">
        <BoardMemo
          placed={shownPlaced} win={win} allowed={allowed}
          glow={showMine ? glow : undefined}
          ghost={showMine && pl && placing?.anchor && tile ? { tile, p: pl, anchor: placing.anchor } : null}
          gain={showMine ? gain : null}
          gainText={(n) => (n > 0 ? fmt(UK.previewGain, { n }) : UK.previewGainZero)}
          onCell={showMine && placing ? onCell : undefined}
          onGhost={() => dispatch({ type: 'rotate' })}
          settle={settle} shake={showMine ? shake : null}
          label={showMine ? UK.tabMine : fmt(UK.tabTheirs, { name: names[other] ?? '' })}
          testId="board"
        />
      </div>
      <ActionBar
        me={me} names={names} lands={v.lands} size={v.rules.size} look={showMine ? 'mine' : 'theirs'} setLook={setLook} pulse={pulse}
        canRotate={!!placing && (placing.options.length > 1)} canConfirm={!!pl && canAct} canUndo={!!placing}
        onRotate={() => dispatch({ type: 'rotate' })} onConfirm={confirm} onUndo={() => dispatch({ type: 'undo' })}
      />
      {noSpot && placing ? (
        <Sheet title={UK.noSpotTitle} onClose={() => dispatch({ type: 'undo' })} testId="nospot-sheet">
          <p className="sheet-text">{UK.noSpotText}</p>
          {myTurn
            ? <button type="button" className="btn primary" data-testid="btn-drown" disabled={!canAct} onClick={() => setAsk('drown')}>{UK.btnDrown}</button>
            : <p className="sheet-text muted">{UK.tryOn}</p>}
          <button type="button" className="btn" data-testid="btn-other-tile" onClick={() => dispatch({ type: 'clear' })}>{UK.btnOtherTile}</button>
        </Sheet>
      ) : null}
      {ask === 'drown' ? <Confirm text={UK.drownConfirm} onNo={() => setAsk(null)} onYes={drown} /> : null}
      {ask === 'leave' ? <Confirm text={snap.mode === 'online' ? UK.leaveConfirm : UK.leaveConfirmLocal} onNo={() => setAsk(null)} onYes={() => { setAsk(null); leaveGame(); }} /> : null}
      {sheet === 'howto' ? <HowTo onClose={() => openSheet(null)} /> : null}
      {sheet === 'menu' ? (
        <Sheet title={UK.appTitle} onClose={() => openSheet(null)} testId="menu-sheet">
          <p className="sheet-text muted">{fmt(UK.deckLeft, { n: v.deckLeft })}</p>
          <p className="sheet-text muted">{fmt(UK.drownedCount, { n: v.drowned[me].length })}</p>
          <button type="button" className="btn" data-testid="btn-howto" onClick={() => openSheet('howto')}>{UK.btnHowTo}</button>
          <button type="button" className="btn" data-testid="btn-leave" onClick={() => { openSheet(null); setAsk('leave'); }}>{UK.btnLeave}</button>
        </Sheet>
      ) : null}
    </main>
  );
}
