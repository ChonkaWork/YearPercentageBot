// The game screen (PLAN 5.2): top bar with the live mini board of the opponent, orders strip, own board, dice tray.
// Placement works by tap and by drag; the board shows a ghost until "Намалювати" is pressed.
import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as RPE } from 'react';
import {
  analyze, hasLegalAction, kindsForDie, legalWillowCells, orderFulfilled, orderProgress, usedDice,
} from '../../engine';
import { HAPTICS, vibrate } from '../../platform';
import type { SessionSnapshot } from '../../shared/session';
import type { GameState, Intent, OrderId, PieceKind, RoundScore, Rot, Seat } from '../../shared/types';
import { errorText, fmt, orderRewardText, UK } from '../../content/uk';
import { useGame } from '../../state';
import { gameAudio } from '../../game/audioHost';
import { projectedRound, type RoundEndInfo } from '../../game/completionDirector';
import { onDirectorEvents, reducedMotion, runtime, send, leave } from '../../game/sessionHost';
import { useUi } from '../../game/uiStore';
import { Board } from '../board/Board';
import { PieceIcon } from '../board/PieceGlyph';
import { cellAtPoint, BOARD_SIZE } from '../board/geometry';
import { legalCells, mirrorGhost, moveGhost, nextRot, placeGhost, rotateGhost, type Ghost } from '../board/ghost';
import { DiceRow } from '../components/Dice';
import { DotsIcon, MirrorIcon, Quill, RotateIcon, Seal, UndoIcon } from '../components/Icons';
import { OrderIcon, OrdersStrip, type OrderView } from '../components/OrdersStrip';
import { RollNumber } from '../components/RollNumber';
import { RoundSummary } from '../components/RoundSummary';
import { ScoreTable } from '../components/ScoreTable';
import { Sheet } from '../components/Sheet';
import { TrainLayer } from '../train/TrainLayer';


type Die = 0 | 1 | 2 | 3;
const EMPTY: ReadonlySet<number> = new Set<number>();

function buzz(name: keyof typeof HAPTICS): void {
  if (useGame.getState().settings.haptics) vibrate(HAPTICS[name]);
}
const sfx = (name: Parameters<typeof gameAudio.playSfx>[0]): void => gameAudio.playSfx(name);

export function GameScreen() {
  const snap = useGame((s) => s.session);
  if (!snap || !snap.game) return <div className="game" data-testid="game-screen" />;
  return <GameInner snap={snap} g={snap.game} />;
}

function cellFromClient(svg: SVGSVGElement | null, x: number, y: number): number | null {
  if (!svg) return null;
  const r = svg.getBoundingClientRect();
  if (r.width <= 0) return null;
  return cellAtPoint(((x - r.left) / r.width) * BOARD_SIZE, ((y - r.top) / r.height) * BOARD_SIZE);
}

function GameInner({ snap, g }: { snap: SessionSnapshot; g: GameState }) {
  const nav = useGame((s) => s.nav);
  const fast = useUi((s) => s.fast);
  const seat = snap.seat;
  const opp: Seat = seat === 0 ? 1 : 0;
  const me = g.players[seat], them = g.players[opp];
  const map = g.maps[seat], oppMap = g.maps[opp];
  const reduced = reducedMotion();
  const instant = reduced || fast;

  const used = useMemo(() => usedDice(me, g.dice), [me, g.dice]);
  const canAct = g.phase === 'place' && !me.done;
  const hasMove = useMemo(
    () => ([0, 1, 2, 3] as Die[]).map((d) => canAct && !used[d] && hasLegalAction(g, seat, d)),
    [g, seat, canAct, used],
  );
  const dead = ([0, 1, 2, 3] as Die[]).map((d) => canAct && !used[d] && !hasMove[d]);
  const canDone = canAct && ([0, 1, 2, 3] as Die[]).every((d) => used[d] || !hasMove[d]);

  // ------------------------------------------------------------- selection
  const [die, setDie] = useState<Die | null>(null);
  const [kind, setKind] = useState<PieceKind | null>(null);
  const [ghost, setGhost] = useState<Ghost | null>(null);
  const [flooCell, setFlooCell] = useState<number | null>(null);
  const [willowCell, setWillowCell] = useState<number | null>(null);
  const [labelCell, setLabelCell] = useState<number | null>(null);
  const rot = useRef<Rot>(0);

  const kindsOf = (d: Die): PieceKind[] => kindsForDie(g.dice, d);
  const pickDie = useCallback((d: Die): void => {
    setDie(d);
    const ks = kindsForDie(g.dice, d);
    setKind(ks[0] ?? null);
    setGhost(null);
    setFlooCell(null);
  }, [g.dice]);

  // auto-select the first unused die (with a legal move when there is one) when the round, the dice or the usage change
  const usedKey = used.join('');
  useEffect(() => {
    if (!canAct) { setDie(null); setGhost(null); setFlooCell(null); return; }
    if (die !== null && !used[die]) return;
    const order = ([0, 1, 2, 3] as Die[]).filter((d) => !used[d]);
    const first = order.find((d) => hasMove[d]) ?? order[0];
    if (first === undefined) { setDie(null); setKind(null); } else pickDie(first);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [g.round, g.phase, usedKey, canAct]);

  const floo = die === 3 && g.dice.magic === 'floo';
  const marks = useMemo(
    () => (canAct && die !== null && !floo && kind !== null ? legalCells(g, seat, die, kind) : EMPTY),
    [g, seat, canAct, die, kind, floo],
  );
  const flooSet = useMemo(() => (canAct && floo ? legalCells(g, seat, 3, null) : EMPTY), [g, seat, canAct, floo]);

  // ------------------------------------------------------------- toasts
  const [toast, setToast] = useState<{ id: number; text: string } | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const showToast = useCallback((text: string, ms = 2400): void => {
    setToast({ id: Date.now(), text });
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), ms);
  }, []);
  useEffect(() => () => { if (toastTimer.current) clearTimeout(toastTimer.current); }, []);

  const lastErr = useRef<string | null>(null);
  useEffect(() => {
    if (snap.lastError && snap.lastError !== lastErr.current) { showToast(errorText(snap.lastError)); sfx('invalid'); buzz('error'); }
    lastErr.current = snap.lastError;
  }, [snap.lastError, showToast]);

  // ------------------------------------------------------------- willow
  const willowPhase = g.phase === 'willow';
  const legalWillow = useMemo(() => (willowPhase ? new Set(legalWillowCells(g, opp)) : EMPTY), [g, opp, willowPhase]);
  const mustPick = willowPhase && me.willowPick === null && legalWillow.size > 0;
  const [oppOpen, setOppOpen] = useState(false);
  const autoOpened = useRef(false);
  useEffect(() => {
    if (mustPick) { setOppOpen(true); autoOpened.current = true; }
    else { setWillowCell(null); }
  }, [mustPick]);
  useEffect(() => {
    if (autoOpened.current && (!willowPhase || me.willowPick !== null)) { setOppOpen(false); autoOpened.current = false; }
  }, [willowPhase, me.willowPick]);

  const willows = me.board.willows.length + them.board.willows.length;
  const prevWillows = useRef(willows);
  const [sprouting, setSprouting] = useState<{ own: ReadonlySet<number>; opp: ReadonlySet<number> }>({ own: EMPTY, opp: EMPTY });
  const prevRound = useRef(g.round);
  useEffect(() => {
    if (willows > prevWillows.current && g.round === prevRound.current) {
      sfx('willow');
      showToast(UK.willowGrew, 3200);
      setSprouting({ own: new Set(me.board.willows), opp: new Set(them.board.willows) });
      const t = setTimeout(() => setSprouting({ own: EMPTY, opp: EMPTY }), 1500);
      prevWillows.current = willows;
      return () => clearTimeout(t);
    }
    prevWillows.current = willows;
    return undefined;
  }, [willows, g.round, me.board.willows, them.board.willows, showToast]);

  // ------------------------------------------------------------- round-end presentation
  const [presenting, setPresenting] = useState(false);
  const [flips, setFlips] = useState<Partial<Record<OrderId, number>>>({});
  const [looseFlash, setLooseFlash] = useState<{ cell: number; dir: number }[] | null>(null);
  const finalPlan = useRef(false);
  const presentTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [diceReady, setDiceReady] = useState(true);
  // the round summary is a non-modal card (pointer-events none) that hides itself: it never makes anybody wait
  const [summary, setSummary] = useState<{ id: number; round: number; score: RoundScore } | null>(null);
  const summaryTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (summaryTimer.current) clearTimeout(summaryTimer.current); }, []);
  const looseNow = useMemo(
    () => ([0, 1] as Seat[]).map((s) => analyze(g.maps[s], g.players[s].board).looseEnds.length),
    [g.maps, g.players],
  );

  useEffect(() => onDirectorEvents((events) => {
    for (const e of events) {
      if (e.type !== 'roundEnd') continue;
      const info: RoundEndInfo = e.info;
      const mine = info.seats.find((s) => s.board === 'own');
      if (!mine) continue;
      setSummary({ id: Date.now(), round: info.round, score: mine.score });
      if (summaryTimer.current) clearTimeout(summaryTimer.current);
      summaryTimer.current = setTimeout(() => setSummary(null), 5200);
      const fl: Partial<Record<OrderId, number>> = {};
      for (const o of mine.orders) fl[o.id] = o.points;
      setFlips(fl);
      setTimeout(() => setFlips({}), 1700);
      setPresenting(true);
      if (presentTimer.current) clearTimeout(presentTimer.current);
      presentTimer.current = setTimeout(() => setPresenting(false), 2200);
      if (!info.final) setDiceReady(false);
      if (info.final) {
        finalPlan.current = true;
        setTimeout(() => setLooseFlash(mine.looseEnds), 900);
      }
    }
  }), [showToast]);

  useEffect(() => {
    if (diceReady) return undefined;
    const t = setTimeout(() => setDiceReady(true), instant ? 0 : 1100);
    return () => clearTimeout(t);
  }, [diceReady, instant]);

  const diceStamp = `${g.seed}:${g.round}`;
  useEffect(() => {
    if (g.phase !== 'over' && diceReady && !instant) sfx('dice');
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [diceStamp, diceReady]);

  useEffect(() => {
    if (snap.status !== 'over') return undefined;
    const delay = instant ? 150 : finalPlan.current ? 3300 : 400;
    const t = setTimeout(() => nav('results'), delay);
    return () => clearTimeout(t);
  }, [snap.status, instant, nav]);

  const skip = (): void => {
    if (!presenting) return;
    setPresenting(false);
    runtime.skipRoundEnd();
    if (snap.status === 'over') nav('results');
  };

  useEffect(() => { prevRound.current = g.round; }, [g.round]);

  // ------------------------------------------------------------- actions
  const ownSvg = useRef<SVGSVGElement | null>(null);
  const suppressUntil = useRef(0);

  const selectDie = (d: Die): void => {
    if (Date.now() < suppressUntil.current) return;
    if (!canAct || used[d]) return;
    if (die === d) { setPickerOpen((v) => !v); return; }
    sfx('click'); buzz('select');
    pickDie(d);
    setPickerOpen(kindsForDie(g.dice, d).length > 1);
  };
  const [pickerOpen, setPickerOpen] = useState(false);

  const shakeIllegal = (): void => { sfx('invalid'); buzz('error'); };

  const onCell = (c: number): void => {
    if (Date.now() < suppressUntil.current) return;
    const station = map.stations.find((s) => s.cell === c);
    if (station || c === map.depot) {
      if (floo && station && !me.board.floo.includes(c) && canAct) { setFlooCell(c); setGhost(null); sfx('click'); buzz('select'); return; }
      setLabelCell(c);
      setTimeout(() => setLabelCell((x) => (x === c ? null : x)), 2600);
      return;
    }
    if (!canAct || die === null || used[die]) return;
    if (floo) return;
    if (kind === null) return;
    if (me.board.pieces.some((p) => p.cell === c)) return;
    if (ghost && ghost.cell === c) {
      const r = rotateGhost(map, me.board, ghost);
      rot.current = r.rot; setGhost(r); buzz('select');
      if (!r.legal) shakeIllegal();
      return;
    }
    const gh = placeGhost(map, me.board, kind, c, rot.current);
    rot.current = gh.rot;
    setGhost(gh);
    buzz('select');
    if (!gh.legal) shakeIllegal(); else sfx('click');
  };

  const doRotate = (): void => {
    sfx('click');
    if (ghost) { const r = rotateGhost(map, me.board, ghost); rot.current = r.rot; setGhost(r); if (!r.legal) shakeIllegal(); }
    else if (kind) rot.current = nextRot(kind, rot.current);
  };
  const doMirror = (): void => {
    sfx('click');
    if (ghost) { const r = mirrorGhost(map, me.board, ghost); rot.current = r.rot; setGhost(r); if (!r.legal) shakeIllegal(); }
  };

  const submit = (i: Intent): void => send(i);
  const doConfirm = (): void => {
    if (mustPick) {
      if (!oppOpen) { setOppOpen(true); return; }
      if (willowCell === null) return;
      sfx('click'); buzz('confirm');
      submit({ t: 'willow', cell: willowCell });
      return;
    }
    if (flooCell !== null && die === 3) {
      sfx('floo'); buzz('confirm');
      submit({ t: 'act', action: { t: 'floo', die: 3, cell: flooCell } });
      setFlooCell(null);
      return;
    }
    if (ghost && ghost.legal && die !== null) {
      sfx('scribble'); buzz('confirm');
      submit({ t: 'act', action: { t: 'piece', die, kind: ghost.kind, cell: ghost.cell, rot: ghost.rot } });
      setGhost(null);
    }
  };
  const doDone = (): void => {
    if (!canDone) { showToast(UK.doneHint); sfx('invalid'); return; }
    sfx('done'); buzz('confirm');
    submit({ t: 'done' });
  };

  // undo: tap = undo, long press = reset after a confirm
  const [resetAsk, setResetAsk] = useState(false);
  const undoTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const longFired = useRef(false);
  const undoDown = (): void => {
    longFired.current = false;
    undoTimer.current = setTimeout(() => {
      if (me.pending.length === 0) return;
      longFired.current = true; setResetAsk(true); buzz('select');
      setTimeout(() => setResetAsk(false), 4000);
    }, 600);
  };
  const undoUp = (): void => { if (undoTimer.current) clearTimeout(undoTimer.current); };
  const undoClick = (): void => {
    if (longFired.current) return;
    if (me.pending.length === 0) return;
    sfx('undo'); setGhost(null); setFlooCell(null);
    submit({ t: 'undo' });
  };

  // ------------------------------------------------------------- drag
  const [dragChip, setDragChip] = useState<{ x: number; y: number; kind: PieceKind | null } | null>(null);
  const live = useRef({ g, map, me, kind, ghost, canAct, floo, pickDie, die });
  live.current = { g, map, me, kind, ghost, canAct, floo, pickDie, die };
  const drag = useRef<{ type: 'die' | 'ghost'; die?: Die; x0: number; y0: number; active: boolean; cell: number | null } | null>(null);
  const hintTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [hintDie, setHintDie] = useState<Die | null>(null);

  const onDieDown = (d: Die, e: RPE): void => {
    if (hintTimer.current) clearTimeout(hintTimer.current);
    hintTimer.current = setTimeout(() => { setHintDie(d); setTimeout(() => setHintDie(null), 3200); }, 550);
    if (!live.current.canAct || used[d]) return;
    drag.current = { type: 'die', die: d, x0: e.clientX, y0: e.clientY, active: false, cell: null };
  };
  const onGhostDown = (c: number, e: RPE): void => {
    if (!ghost || ghost.cell !== c) return;
    drag.current = { type: 'ghost', x0: e.clientX, y0: e.clientY, active: false, cell: c };
  };

  useEffect(() => {
    const move = (e: PointerEvent): void => {
      const d = drag.current;
      if (!d) return;
      const L = live.current;
      const dist = Math.hypot(e.clientX - d.x0, e.clientY - d.y0);
      if (!d.active && dist > 9) {
        d.active = true;
        if (hintTimer.current) clearTimeout(hintTimer.current);
        if (d.type === 'die' && d.die !== undefined && L.die !== d.die) L.pickDie(d.die);
      }
      if (!d.active) return;
      const c = cellFromClient(ownSvg.current, e.clientX, e.clientY);
      if (d.type === 'die') setDragChip({ x: e.clientX, y: e.clientY, kind: L.kind ?? (d.die !== undefined ? kindsForDie(L.g.dice, d.die)[0] ?? null : null) });
      if (c === null) return;
      const occupied = L.me.board.pieces.some((p) => p.cell === c) || L.map.stations.some((s) => s.cell === c) || c === L.map.depot;
      if (occupied) return;
      if (L.floo) return;
      if (d.type === 'ghost' && L.ghost) {
        if (c !== L.ghost.cell) { const r = moveGhost(L.map, L.me.board, L.ghost, c); rot.current = r.rot; setGhost(r); }
      } else if (d.type === 'die') {
        const k = L.kind ?? (d.die !== undefined ? kindsForDie(L.g.dice, d.die)[0] : undefined);
        if (k && c !== d.cell) {
          d.cell = c;
          const r = L.ghost && L.ghost.kind === k ? moveGhost(L.map, L.me.board, L.ghost, c) : placeGhost(L.map, L.me.board, k, c, rot.current);
          rot.current = r.rot; setGhost(r);
        }
      }
    };
    const up = (): void => {
      if (hintTimer.current) clearTimeout(hintTimer.current);
      const d = drag.current;
      drag.current = null;
      setDragChip(null);
      if (d?.active) { suppressUntil.current = Date.now() + 350; sfx('click'); }
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    return () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up); };
  }, []);

  // ------------------------------------------------------------- derived view data
  const ownProj = projectedRound(map, me.board);
  const oppProj = projectedRound(oppMap, them.board);
  const bookedOwn = me.rounds.reduce((s, r) => s + r.total, 0);
  const bookedOpp = them.rounds.reduce((s, r) => s + r.total, 0);
  const orderViews: OrderView[] = g.orders.map((id) => ({
    id,
    progress: orderProgress(id, map, me.board),
    own: me.ordersDone[id] !== undefined || orderFulfilled(id, map, me.board),
    opp: them.ordersDone[id] !== undefined || orderFulfilled(id, oppMap, them.board),
    flip: flips[id] ?? null,
  }));
  const [sheet, setSheet] = useState<null | { t: 'order'; id: OrderId } | { t: 'score' } | { t: 'menu' }>(null);

  const doneLabel = (s: Seat, p: typeof me): JSX.Element => {
    const usedN = usedDice(p, g.dice).filter(Boolean).length;
    if (p.done) return <span className="doneflag" data-testid={s === seat ? 'done-own' : 'done-opp'} data-done="1"><Seal />{UK.isDone}</span>;
    return <span className="doneflag" data-testid={s === seat ? 'done-own' : 'done-opp'} data-done="0"><Quill wiggle={!instant && g.phase === 'place'} />{fmt(UK.drawing, { n: usedN })}</span>;
  };

  const selKinds = die !== null ? kindsOf(die) : [];
  const showPicker = pickerOpen && canAct && die !== null && selKinds.length > 1;

  let hint = '';
  let warn = false;
  if (me.done && g.phase === 'place' && !them.done) hint = fmt(UK.waitingOpp, { name: snap.names[opp] });
  else if (willowPhase) hint = mustPick ? UK.willowPrompt : UK.willowWait;
  else if (hintDie !== null) hint = hintDie === 3 ? UK.magicHints[g.dice.magic] : UK.pieces[g.dice.track[hintDie]];
  else if (die !== null && dead[die]) { hint = UK.skipNote; warn = true; }
  else if (canAct && die !== null) hint = die === 3 ? UK.magicHints[g.dice.magic] : UK.pieces[g.dice.track[die]];
  else if (me.done) hint = UK.isDone;

  const confirmMode = mustPick || (canAct && ((ghost !== null) || flooCell !== null));
  const confirmEnabled = mustPick ? oppOpen ? willowCell !== null : true : flooCell !== null || (ghost?.legal ?? false);

  const link = snap.link;
  const banner = link === 'reconnecting' ? UK.netLost : snap.mode === 'online' && !snap.connected[opp] ? UK.oppLost : null;

  const oppName = snap.names[opp];
  const myName = snap.names[seat];

  return (
    <div className="game" data-testid="game-screen" onPointerDownCapture={skip}>
      {banner && <div className="net-banner" data-testid="net-banner">{banner}</div>}
      <div className="board-wrap" data-testid="board-wrap">
        <Board
          map={map} board={me.board} round={g.round} variant="own" testId="board-own" testPrefix="cell" playArea
          marks={marks} floo={flooSet} ghost={ghost} picked={flooCell} labelCell={labelCell}
          animateNew={!instant} looseFlash={looseFlash} sprouting={sprouting.own}
          svgRef={ownSvg} onCell={onCell} onCellDown={(c, e) => onGhostDown(c, e)}
        >
          <TrainLayer runtime={runtime} board="own" variant="full" />
        </Board>
      </div>

      <div className="right">
        <div className="topbar">
          <button type="button" className="mini-btn live" data-testid="board-opp-mini" onClick={() => setOppOpen(true)} aria-label={oppName}>
            <Board map={oppMap} board={them.board} round={g.round} variant="mini" sprouting={sprouting.opp}>
              <TrainLayer runtime={runtime} board="opp" variant="mini" />
            </Board>
          </button>
          <div className="who">
            <div className="who-row me">
              <span className="who-name">{myName}</span>
              {doneLabel(seat, me)}
              <span className="ticket-wrap">
                {ownProj > 0 && <span className="proj">+{ownProj}</span>}
                <button type="button" className="ticket" data-testid="score-own" onClick={() => setSheet({ t: 'score' })}><RollNumber value={bookedOwn} instant={instant} /></button>
              </span>
            </div>
            <div className="who-row">
              <span className="who-name">{oppName}</span>
              {doneLabel(opp, them)}
              <span className="ticket-wrap">
                {oppProj > 0 && <span className="proj">+{oppProj}</span>}
                <button type="button" className="ticket" data-testid="score-opp" onClick={() => setSheet({ t: 'score' })}><RollNumber value={bookedOpp} instant={instant} /></button>
              </span>
            </div>
          </div>
          <div className="roundbox">
            <div className="round-label" data-testid="round-label">{fmt(UK.roundLabel, { n: g.round })}</div>
            <button type="button" className="menu-dot" onClick={() => setSheet({ t: 'menu' })} aria-label={UK.menu} data-testid="btn-menu"><DotsIcon /></button>
          </div>
        </div>

        <OrdersStrip orders={orderViews} onOpen={(id) => setSheet({ t: 'order', id })} />

        <div className="tray" data-testid="tray">
          {showPicker && (
            <div className="picker" data-testid="picker">
              {selKinds.map((k) => (
                <button key={k} type="button" className="kind" data-testid={`kind-${k}`} aria-pressed={kind === k} aria-label={UK.pieces[k]}
                  onClick={() => { setKind(k); sfx('click'); if (ghost) { const r = placeGhost(map, me.board, k, ghost.cell, rot.current); rot.current = r.rot; setGhost(r); } }}>
                  <PieceIcon kind={k} size={40} />
                </button>
              ))}
              <div className="kname">{kind ? UK.pieces[kind] : ''}</div>
            </div>
          )}
          <DiceRow
            dice={g.dice} used={used} dead={dead} selected={canAct ? die : null}
            tumbleKey={diceStamp} tumble={!instant} hidden={!diceReady && g.phase !== 'over'}
            onSelect={selectDie} onDown={onDieDown}
          />
          <div className={`hintline${warn ? ' warn' : ''}`} data-testid="hint">{hint}</div>
          <div className="acts">
            <button type="button" className="iconbtn" data-testid="btn-rotate" aria-label={UK.rotate} disabled={!ghost} onClick={doRotate}><RotateIcon /></button>
            <button type="button" className="iconbtn" data-testid="btn-mirror" aria-label={UK.mirror} disabled={!ghost} onClick={doMirror}><MirrorIcon /></button>
            <span style={{ position: 'relative', display: 'inline-flex' }}>
              <button type="button" className="iconbtn" data-testid="btn-undo" aria-label={UK.undo} disabled={me.pending.length === 0 || me.done || !canAct}
                onPointerDown={undoDown} onPointerUp={undoUp} onPointerLeave={undoUp} onClick={undoClick}><UndoIcon /></button>
              {resetAsk && (
                <button type="button" className="btn small reset-ask" data-testid="btn-reset-confirm" onClick={() => { setResetAsk(false); setGhost(null); sfx('undo'); submit({ t: 'reset' }); }}>{UK.resetAsk}</button>
              )}
            </span>
            {confirmMode ? (
              <button type="button" className="btn primary" data-testid={mustPick && oppOpen ? 'btn-plant-tray' : 'btn-confirm'} disabled={!confirmEnabled} onClick={doConfirm}>
                {mustPick ? UK.plant : UK.confirm}
              </button>
            ) : (
              <button type="button" className="btn primary" data-testid="btn-done" aria-disabled={!canDone} data-enabled={canDone ? '1' : '0'}
                style={canDone ? undefined : { filter: 'grayscale(.7) brightness(.85)', opacity: 0.8 }} onClick={doDone}>
                {me.done ? UK.isDone : UK.done}
              </button>
            )}
          </div>
        </div>
      </div>

      {dragChip && dragChip.kind && (
        <div className="drag-chip" style={{ left: dragChip.x, top: dragChip.y }}><PieceIcon kind={dragChip.kind} size={40} /></div>
      )}
      {toast && <div className="toast" data-testid="toast" key={toast.id}>{toast.text}</div>}
      {summary && <RoundSummary key={summary.id} round={summary.round} score={summary.score} />}

      {oppOpen && (
        <div className="overlay-back" onClick={() => { if (!mustPick) setOppOpen(false); }} data-testid="opp-overlay">
          <div className={`overlay-title${mustPick ? ' prompt' : ''}`}>{mustPick ? UK.willowPrompt : oppName}</div>
          <div className="opp-full" onClick={(e) => e.stopPropagation()}>
            <Board
              map={oppMap} board={them.board} round={g.round} variant="full" testId="board-opp-full" testPrefix="opp-cell" names
              marks={mustPick ? legalWillow : EMPTY} picked={mustPick ? willowCell : null} sprouting={sprouting.opp}
              onCell={mustPick ? (c) => { if (legalWillow.has(c)) { setWillowCell(c); sfx('click'); buzz('select'); } else shakeIllegal(); } : undefined}
            >
              <TrainLayer runtime={runtime} board="opp" variant="full" />
            </Board>
          </div>
          <div className="overlay-actions" onClick={(e) => e.stopPropagation()}>
            {mustPick && <button type="button" className="btn primary" data-testid="btn-confirm" disabled={willowCell === null} onClick={doConfirm}>{UK.plant}</button>}
            <button type="button" className="btn" data-testid="btn-opp-close" onClick={() => setOppOpen(false)}>{UK.close}</button>
          </div>
        </div>
      )}

      {sheet?.t === 'order' && (
        <Sheet onClose={() => setSheet(null)} testId="order-sheet">
          <h2 style={{ display: 'flex', alignItems: 'center', gap: 8 }}><OrderIcon id={sheet.id} size={34} />{UK.orderTitles[sheet.id]}</h2>
          <p className="desc">{UK.orderDescriptions[sheet.id]}</p>
          <p className="hint">{orderRewardText()}</p>
        </Sheet>
      )}
      {sheet?.t === 'score' && (
        <Sheet onClose={() => setSheet(null)} testId="score-sheet">
          <h2>{UK.sheetTitle}</h2>
          <ScoreTable g={g} seat={seat} name={myName} final={g.final ? g.final[seat] : null} loose={looseNow[seat]} />
          <ScoreTable g={g} seat={opp} name={oppName} final={g.final ? g.final[opp] : null} loose={looseNow[opp]} />
        </Sheet>
      )}
      {sheet?.t === 'menu' && (
        <Sheet onClose={() => setSheet(null)} center testId="menu-sheet">
          <h2>{UK.menu}</h2>
          <div className="menu-col" style={{ marginTop: 10 }}>
            <button type="button" className="btn" data-testid="btn-menu-settings" onClick={() => { setSheet(null); nav('settings'); }}>{UK.btnSettings}</button>
            <button type="button" className="btn" data-testid="btn-menu-howto" onClick={() => { setSheet(null); nav('howto'); }}>{UK.btnHowTo}</button>
            <button type="button" className="btn quiet" style={{ color: 'var(--ink)', borderColor: '#8a6a3a' }} data-testid="btn-home" onClick={() => { setSheet(null); leave(); }}>{UK.home}</button>
          </div>
        </Sheet>
      )}
    </div>
  );
}
