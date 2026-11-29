// The game screen of «Нічний рейс» (PLAN-V2 7.2): top bar with the opponent's mini board (last revealed state), quest strip, own
// board, tray with four dice, the row of specials and the action buttons. No score number anywhere: the notebook is the only place
// with per-category values, and only for my own board. Placement works by tap and by drag; the board shows a ghost until
// «Намалювати» is pressed.
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type PointerEvent as RPE } from 'react';
import { errorText, fmt, UK } from '../../content/uk';
import { questRewardText, errorText2, fmt2, UK2 } from '../../content2/uk2';
import {
  analyze2, hasLegalAction2, kindsForDie2, orientsOf, questProgress, specialsLeft, usedDice2,
} from '../../engine2';
import { gameAudio } from '../../game/audioHost';
import { reducedMotion } from '../../game/sessionHost';
import { useUi } from '../../game/uiStore';
import { linkRuntime, onLinkEvents } from '../../game2/host2';
import { leave2, send2 } from '../../game2/host2';
import { SealedSlot } from '../reveal';
import { HAPTICS, vibrate } from '../../platform';
import { CASTLE_CELLS, ROUNDS2 } from '../../shared/constants2';
import type { Session2Snapshot } from '../../shared/session';
import type { Rot, Seat } from '../../shared/types';
import type { DieKind, Game2State, Kind2, QuestId, SpecialKind } from '../../shared/types2';
import { hintsOn } from '../../state/settings';
import { useGame } from '../../state';
import { Sheet } from '../../ui/components/Sheet';
import { DotsIcon, MirrorIcon, Quill, RotateIcon, Seal, UndoIcon } from '../../ui/components/Icons';
import { Board2 } from '../board/Board2';
import { PieceIcon2 } from '../board/Glyph2';
import { cellAtPoint } from '../board/geometry2';
import { canFlip2, flipGhost2, legalCells2, moveGhost2, placeGhost2, rotateGhost2, type Ghost2, type GhostCtx } from '../board/ghost2';
import { DiceRow2 } from '../components/Dice2';
import { Notebook } from '../components/Notebook';
import { QuestIcon, QuestStrip, questRank, Rosette2 } from '../components/QuestStrip';
import { SpecialsRow } from '../components/SpecialsRow';
import { VehicleLayer } from '../vehicles/VehicleLayer';

type Die = 0 | 1 | 2 | 3;
type Sel = { src: 'die'; die: Die } | { src: 'special'; kind: SpecialKind } | null;
const EMPTY: ReadonlySet<number> = new Set<number>();
const DICE: Die[] = [0, 1, 2, 3];

const buzz = (name: keyof typeof HAPTICS): void => { if (useGame.getState().settings.haptics) vibrate(HAPTICS[name]); };
const sfx = (name: Parameters<typeof gameAudio.playSfx>[0]): void => gameAudio.playSfx(name);

export function Game2Screen() {
  const snap = useGame((s) => s.session2);
  if (!snap || !snap.game) return <div className="game2" data-testid="game2-screen" />;
  return <GameInner snap={snap} g={snap.game} />;
}

/** The cell under a client point of the own board (view box -50..750), or null. */
function cellFromClient(svg: SVGSVGElement | null, x: number, y: number): number | null {
  if (!svg) return null;
  const r = svg.getBoundingClientRect();
  if (r.width <= 0) return null;
  return cellAtPoint(((x - r.left) / r.width) * 800 - 50, ((y - r.top) / r.height) * 800 - 50);
}

function nextPref(kind: Kind2, pref: { rot: Rot; flip: boolean }): { rot: Rot; flip: boolean } {
  const same = orientsOf(kind).filter((o) => o.flip === pref.flip);
  if (same.length === 0) return pref;
  const i = same.findIndex((o) => o.rot === pref.rot);
  const n = same[(i + 1) % same.length];
  return { rot: n.rot, flip: n.flip };
}

function GameInner({ snap, g }: { snap: Session2Snapshot; g: Game2State }) {
  const nav = useGame((s) => s.nav);
  const settings = useGame((s) => s.settings);
  const fast = useUi((s) => s.fast);
  const seat = snap.seat;
  const opp: Seat = seat === 0 ? 1 : 0;
  const me = g.players[seat], them = g.players[opp];
  const reduced = reducedMotion();
  const instant = reduced || fast;
  const hints = hintsOn(settings);

  const used = useMemo(() => usedDice2(me), [me]);
  const canAct = g.phase === 'place' && !me.done;
  const hasMove = useMemo(
    () => DICE.map((d) => canAct && !used[d] && hasLegalAction2(g, seat, d)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [g, seat, canAct, used],
  );
  const dead = DICE.map((d) => canAct && !used[d] && !hasMove[d]);
  const canDone = canAct && DICE.every((d) => used[d] || !hasMove[d]);
  const sl = useMemo(() => specialsLeft(me), [me]);

  // ------------------------------------------------------------- selection
  const [sel, setSel] = useState<Sel>(null);
  const [kind, setKind] = useState<Kind2 | null>(null);
  const [ghost, setGhost] = useState<Ghost2 | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const pref = useRef<{ rot: Rot; flip: boolean }>({ rot: 0, flip: false });
  const ctx = useMemo<GhostCtx>(() => ({ layout: g.layout, pieces: me.pieces }), [g.layout, me.pieces]);

  const kindsOfSel = (s: Sel): Kind2[] => (s === null ? [] : s.src === 'die' ? kindsForDie2(g.dice, s.die) : [s.kind]);
  const select = useCallback((s: Sel): void => {
    setSel(s);
    const ks = s === null ? [] : s.src === 'die' ? kindsForDie2(g.dice, s.die) : [s.kind];
    setKind(ks[0] ?? null);
    setGhost(null);
    setPickerOpen(false);
  }, [g.dice]);

  const usedKey = used.join('');
  const specKey = `${sl.thisRound}:${me.specialsUsed.join()}`;
  useEffect(() => {
    if (!canAct) { setSel(null); setKind(null); setGhost(null); setPickerOpen(false); return; }
    if (sel?.src === 'die' && !used[sel.die]) return;
    if (sel?.src === 'special' && sl.thisRound && sl.kinds.includes(sel.kind)) return;
    const order = DICE.filter((d) => !used[d]);
    const first = order.find((d) => hasMove[d]) ?? order[0];
    if (first === undefined) select(null); else select({ src: 'die', die: first });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [g.round, g.phase, usedKey, canAct, specKey]);

  const marks = useMemo(
    () => (canAct && kind !== null ? legalCells2(ctx, kind) : EMPTY),
    [ctx, canAct, kind],
  );

  // ------------------------------------------------------------- toasts
  const [toast, setToast] = useState<{ id: number; text: string } | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const showToast = useCallback((text: string, ms = 2400): void => {
    setToast({ id: Date.now(), text });
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), ms);
  }, []);
  useEffect(() => () => { if (toastTimer.current) clearTimeout(toastTimer.current); }, []);

  const errMsg = (e: string): string => errorText2(e) ?? errorText(e as Parameters<typeof errorText>[0]);
  const lastErr = useRef<string | null>(null);
  useEffect(() => {
    if (snap.lastError && snap.lastError !== lastErr.current) { showToast(errMsg(snap.lastError)); sfx('invalid'); buzz('error'); }
    lastErr.current = snap.lastError;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [snap.lastError, showToast]);

  // ------------------------------------------------------------- round end: draw-ins, flips, dice
  const [oppDraw, setOppDraw] = useState<{ cells: number[]; shown: number } | null>(null);
  const [flip, setFlip] = useState<Partial<Record<QuestId, boolean>>>({});
  const [diceReady, setDiceReady] = useState(true);
  const endTimers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const later = (fn: () => void, ms: number): void => { endTimers.current.push(setTimeout(fn, ms)); };
  useEffect(() => () => { endTimers.current.forEach(clearTimeout); }, []);

  useEffect(() => onLinkEvents((events) => {
    for (const e of events) {
      if (e.type !== 'roundEnd') continue;
      const info = e.info;
      if (info.toast === 'roundEnd') showToast(fmt2(UK2.roundEndToast, { n: info.round }), 2500);
      else if (info.toast === 'lastRound') showToast(UK2.lastRoundToast, 2500);
      if (info.drawIn.length > 0 && !instant) {
        setOppDraw({ cells: info.drawIn, shown: 0 });
        info.drawIn.forEach((_, i) => later(() => setOppDraw((d) => (d ? { ...d, shown: i + 1 } : d)), 120 * (i + 1)));
        later(() => setOppDraw(null), 120 * info.drawIn.length + 600);
      }
      if (info.questFlips.length > 0) {
        const f: Partial<Record<QuestId, boolean>> = {};
        for (const q of info.questFlips) f[q.quest] = true;
        setFlip(f);
        later(() => setFlip({}), 1700);
        if (!instant) later(() => sfx('fanfare'), 500);
      }
      if (!info.last && !instant) { setDiceReady(false); later(() => setDiceReady(true), 1100); }
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [showToast, instant]);

  const diceStamp = `${g.seed}:${g.round}`;
  useEffect(() => {
    if (g.phase === 'place' && diceReady && !instant) sfx('dice');
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [diceStamp, diceReady]);

  const skip = (): void => {
    if (oppDraw === null && diceReady) return;
    endTimers.current.forEach(clearTimeout);
    endTimers.current = [];
    setOppDraw(null);
    setDiceReady(true);
    linkRuntime.skipRoundEnd();
  };

  // ------------------------------------------------------------- the link layer
  const version = useSyncExternalStore(linkRuntime.onStructure, () => linkRuntime.structureVersion);
  useEffect(() => { linkRuntime.refresh(); }, [settings.reducedMotion, settings.trainAfter]);
  void version;

  // ------------------------------------------------------------- board data
  const an = useMemo(() => analyze2(g.layout, me.pieces), [g.layout, me.pieces]);
  const litExits = useMemo(() => [...new Set(an.networks.flatMap((n) => n.exits))], [an]);
  const progress = useMemo(() => {
    const out = {} as Record<QuestId, number>;
    for (const q of g.quests) out[q] = questProgress(q, g.layout, me.pieces);
    return out;
  }, [g.quests, g.layout, me.pieces]);
  const oppPieces = useMemo(() => {
    if (!oppDraw) return them.pieces;
    const hide = new Set(oppDraw.cells.slice(oppDraw.shown));
    return them.pieces.filter((p) => !hide.has(p.cell));
  }, [them.pieces, oppDraw]);
  const oppDrawIn = useMemo(() => (oppDraw ? oppDraw.cells.slice(0, oppDraw.shown) : []), [oppDraw]);

  const [drawCells, setDrawCells] = useState<number[]>([]);
  const [labelSlot, setLabelSlot] = useState<number | null>(null);
  const [pick, setPick] = useState<{ cells: number[]; tone: 'rail' | 'road' | 'gold' | 'castle' } | null>(null);
  const pickTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (pickTimer.current) clearTimeout(pickTimer.current); }, []);
  const castleFlash = linkRuntime.castleFlash();
  const highlight = pick ?? (castleFlash ? { cells: [...CASTLE_CELLS], tone: 'castle' as const } : null);

  // ------------------------------------------------------------- actions
  const ownSvg = useRef<SVGSVGElement | null>(null);
  const suppressUntil = useRef(0);
  const shake = (): void => { sfx('invalid'); buzz('error'); };
  const setG = (gh: Ghost2): void => {
    pref.current = { rot: gh.rot, flip: gh.flip };
    setGhost(gh);
    if (!gh.legal) { shake(); if (gh.reason !== 'ok') showToast(errMsg(gh.reason)); } else sfx('click');
  };

  const selectDie = (d: Die): void => {
    if (Date.now() < suppressUntil.current) return;
    if (!canAct || used[d]) return;
    if (sel?.src === 'die' && sel.die === d) { if (kindsForDie2(g.dice, d).length > 1) setPickerOpen((v) => !v); return; }
    sfx('click'); buzz('select');
    select({ src: 'die', die: d });
    setPickerOpen(kindsForDie2(g.dice, d).length > 1);
  };
  const selectSpecial = (k: SpecialKind): void => {
    if (Date.now() < suppressUntil.current) return;
    if (!canAct || !sl.thisRound || !sl.kinds.includes(k)) return;
    sfx('click'); buzz('select');
    select({ src: 'special', kind: k });
  };
  const pickKind = (k: Kind2): void => {
    sfx('click');
    setKind(k);
    setPickerOpen(false);
    if (ghost) setG(placeGhost2(ctx, k, ghost.cell, pref.current));
  };

  const onCell = (c: number): void => {
    if (Date.now() < suppressUntil.current) return;
    if (!canAct || kind === null) return;
    if (me.pieces.some((p) => p.cell === c)) { showToast(errMsg('occupied')); shake(); return; }
    if (ghost && ghost.cell === c) { setG(rotateGhost2(ctx, ghost)); buzz('select'); return; }
    buzz('select');
    setG(placeGhost2(ctx, kind, c, pref.current));
  };

  const doRotate = (): void => {
    sfx('click');
    if (ghost) setG(rotateGhost2(ctx, ghost));
    else if (kind) pref.current = nextPref(kind, pref.current);
  };
  const doFlip = (): void => {
    sfx('click');
    if (ghost) setG(flipGhost2(ctx, ghost));
    else if (kind) pref.current = { ...pref.current, flip: !pref.current.flip };
  };
  const flipOk = kind !== null && canFlip2(kind);

  const doConfirm = (): void => {
    if (!ghost || !ghost.legal || sel === null) return;
    sfx('scribble'); buzz('confirm');
    send2({
      t: 'act',
      action: sel.src === 'die'
        ? { t: 'die', die: sel.die, kind: ghost.kind as DieKind, cell: ghost.cell, rot: ghost.rot, flip: ghost.flip }
        : { t: 'special', kind: sel.kind, cell: ghost.cell, rot: ghost.rot, flip: ghost.flip },
    });
    if (!instant) {
      const c = ghost.cell;
      setDrawCells((d) => [...d, c]);
      setTimeout(() => setDrawCells((d) => d.filter((x) => x !== c)), 700);
    }
    setGhost(null);
  };
  const doDone = (): void => {
    if (!canDone) { showToast(UK.doneHint); sfx('invalid'); return; }
    sfx('done'); buzz('confirm');
    send2({ t: 'done' });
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
    if (longFired.current || me.pending.length === 0) return;
    sfx('undo'); setGhost(null);
    send2({ t: 'undo' });
  };

  // ------------------------------------------------------------- drag from a die or special tile, and of the ghost
  const [dragChip, setDragChip] = useState<{ x: number; y: number; kind: Kind2 | null } | null>(null);
  const live = useRef({ g, me, kind, ghost, canAct, ctx, sel });
  live.current = { g, me, kind, ghost, canAct, ctx, sel };
  const drag = useRef<{ type: 'die' | 'special' | 'ghost'; die?: Die; special?: SpecialKind; x0: number; y0: number; active: boolean; cell: number | null } | null>(null);

  const onDieDown = (d: Die, e: RPE): void => {
    if (!live.current.canAct || used[d]) return;
    drag.current = { type: 'die', die: d, x0: e.clientX, y0: e.clientY, active: false, cell: null };
  };
  const onSpecialDown = (k: SpecialKind, e: RPE): void => {
    if (!live.current.canAct) return;
    drag.current = { type: 'special', special: k, x0: e.clientX, y0: e.clientY, active: false, cell: null };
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
      if (!d.active && Math.hypot(e.clientX - d.x0, e.clientY - d.y0) > 9) {
        d.active = true;
        if (d.type === 'die' && d.die !== undefined && !(L.sel?.src === 'die' && L.sel.die === d.die)) select({ src: 'die', die: d.die });
        if (d.type === 'special' && d.special) select({ src: 'special', kind: d.special });
      }
      if (!d.active) return;
      const dragKind = ((): Kind2 | null => {
        if (d.type === 'die' && d.die !== undefined) return L.sel?.src === 'die' && L.sel.die === d.die ? L.kind : kindsForDie2(L.g.dice, d.die)[0] ?? null;
        if (d.type === 'special') return d.special ?? null;
        return L.ghost?.kind ?? null;
      })();
      if (d.type !== 'ghost') setDragChip({ x: e.clientX, y: e.clientY, kind: dragKind });
      const c = cellFromClient(ownSvg.current, e.clientX, e.clientY);
      if (c === null || dragKind === null) return;
      if (L.me.pieces.some((p) => p.cell === c)) return;
      if (c === d.cell) return;
      d.cell = c;
      const r = L.ghost && L.ghost.kind === dragKind ? moveGhost2(L.ctx, L.ghost, c) : placeGhost2(L.ctx, dragKind, c, pref.current);
      pref.current = { rot: r.rot, flip: r.flip };
      setGhost(r);
    };
    const up = (): void => {
      const d = drag.current;
      drag.current = null;
      setDragChip(null);
      if (d?.active) { suppressUntil.current = Date.now() + 350; sfx('click'); }
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    return () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ------------------------------------------------------------- sheets
  const [oppOpen, setOppOpen] = useState(false);
  const [nbOpen, setNbOpen] = useState(false);
  const [sheet, setSheet] = useState<null | { t: 'quest'; id: QuestId } | { t: 'menu' }>(null);

  const myName = snap.names[seat], oppName = snap.names[opp];
  const doneLabel = (s: Seat, p: typeof me): JSX.Element => {
    const n = Math.min(4, p.pendingCount);
    const tid = s === seat ? 'done2-own' : 'done2-opp';
    if (p.done) return <span className="doneflag" data-testid={tid} data-done="1" title={UK.isDone}><Seal /><span className="sr-only">{UK.isDone}</span></span>;
    return <span className="doneflag" data-testid={tid} data-done="0" data-n={n} title={fmt(UK.drawing, { n })}><Quill wiggle={!instant && g.phase === 'place'} />{n}/4</span>;
  };

  // ------------------------------------------------------------- hint line
  const selKinds = kindsOfSel(sel);
  const selDead = sel?.src === 'die' && dead[sel.die];
  let hint = '';
  let warn = false;
  if (g.phase === 'sealed') hint = '';
  else if (me.done && !them.done) hint = fmt(UK.waitingOpp, { name: oppName });
  else if (selDead) { hint = UK.skipNote; warn = true; }
  else if (canAct && sel?.src === 'special') hint = UK2.hint[sel.kind];
  else if (canAct && sel?.src === 'die' && selKinds.length > 1 && kind !== null) hint = UK2.kind[kind];
  else if (canAct && sel?.src === 'die') {
    const d = sel.die;
    hint = d === 2 ? UK2.hint.free : d === 3 ? (UK2.hint as Record<string, string>)[g.dice.magic] : UK2.kind[(d === 0 ? g.dice.rail : g.dice.road)];
  } else if (me.done) hint = UK.isDone;

  const showPicker = pickerOpen && canAct && sel?.src === 'die' && selKinds.length > 1;
  const pickerTitle = sel?.src === 'die' ? (sel.die === 2 ? UK2.pickNet : g.dice.magic === 'owl' ? UK2.pickOwl : UK2.pickWand) : '';
  const confirmMode = canAct && ghost !== null;

  const banner = snap.link === 'reconnecting' ? UK.netLost : snap.mode === 'online' && !snap.connected[opp] ? UK.oppLost : null;
  const oppTitle = fmt2(UK2.oppFullTitle, { name: oppName, n: g.phase === 'place' ? Math.max(0, g.round - 1) : g.round });

  const questSheet = sheet?.t === 'quest' ? sheet.id : null;
  const qMine = me.questsDone, qTheirs = them.questsDone;

  return (
    <div className="game2" data-testid="game2-screen" onPointerDownCapture={skip}>
      {banner && <div className="net-banner" data-testid="net-banner">{banner}</div>}

      <div className="g2-right">
      <div className="g2-top">
        <button type="button" className="mini2" data-testid="board2-opp-mini" onClick={() => setOppOpen(true)} aria-label={oppName}>
          <Board2 layout={g.layout} pieces={oppPieces} round={g.round} variant="mini" drawIn={oppDrawIn}>
            <VehicleLayer data={linkRuntime.layer('opp')} subscribeFrame={linkRuntime.onFrame} variant="mini" version={version} />
          </Board2>
        </button>
        <div className="who2">
          <div className="who2-row me"><span className="who2-name">{myName}</span>{doneLabel(seat, me)}</div>
          <div className="who2-row"><span className="who2-name">{oppName}</span>{doneLabel(opp, them)}</div>
        </div>
        <div className="roundbox2">
          <div className="round2-label" data-testid="round2-label">{fmt(UK.roundOf, { n: g.round, total: ROUNDS2 })}</div>
          <div className="top-btns">
            <button type="button" className="nbbtn" data-testid="btn-notebook" onClick={() => setNbOpen(true)} aria-label={UK2.notebookBtn}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h11a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H6z" /><path d="M6 3v18M9 8h6M9 12h6M9 16h4" /></svg>
            </button>
            <button type="button" className="menu-dot2" onClick={() => setSheet({ t: 'menu' })} aria-label={UK.menu} data-testid="btn-menu"><DotsIcon /></button>
          </div>
        </div>
      </div>

      <QuestStrip quests={g.quests} progress={progress} mine={qMine} theirs={qTheirs} flip={flip} onOpen={(id) => setSheet({ t: 'quest', id })} />

      <div className="tray2" data-testid="tray2">
        {showPicker && (
          <div className="picker2" data-testid="picker2">
            <div className="ptitle">{pickerTitle}</div>
            <div className="pkinds">
              {selKinds.map((k) => (
                <button key={k} type="button" className="kind2" data-testid={`kind2-${k}`} aria-pressed={kind === k} aria-label={UK2.kind[k]} onClick={() => pickKind(k)}>
                  <PieceIcon2 kind={k} size={40} />
                </button>
              ))}
            </div>
            <div className="kname">{kind ? UK2.kind[kind] : ''}</div>
          </div>
        )}
        <DiceRow2
          dice={g.dice} used={used} dead={dead} selected={canAct && sel?.src === 'die' ? sel.die : null}
          tumbleKey={diceStamp} tumble={!instant} hidden={!diceReady && g.phase === 'place'}
          onSelect={selectDie} onDown={onDieDown}
        />
        <SpecialsRow used={me.specialsUsed} thisRound={canAct && sl.thisRound} selected={canAct && sel?.src === 'special' ? sel.kind : null} onSelect={selectSpecial} onDown={(k, e) => onSpecialDown(k, e)} />
        <div className={`hintline2${warn ? ' warn' : ''}`} data-testid="hint2">{hint}</div>
        <div className="acts2">
          <button type="button" className="iconbtn" data-testid="btn2-rotate" aria-label={UK.rotate} disabled={!canAct || kind === null} onClick={doRotate}><RotateIcon /></button>
          <button type="button" className="iconbtn" data-testid="btn2-flip" aria-label={UK2.flip} disabled={!canAct || !flipOk} onClick={doFlip}><MirrorIcon /></button>
          <span style={{ position: 'relative', display: 'inline-flex' }}>
            <button type="button" className="iconbtn" data-testid="btn2-undo" aria-label={UK.undo} disabled={me.pending.length === 0 || me.done || !canAct}
              onPointerDown={undoDown} onPointerUp={undoUp} onPointerLeave={undoUp} onClick={undoClick}><UndoIcon /></button>
            {resetAsk && (
              <button type="button" className="btn small reset-ask" data-testid="btn2-reset-confirm" onClick={() => { setResetAsk(false); setGhost(null); sfx('undo'); send2({ t: 'reset' }); }}>{UK.resetAsk}</button>
            )}
          </span>
          {confirmMode ? (
            <button type="button" className="btn primary" data-testid="btn2-confirm" disabled={!ghost?.legal} onClick={doConfirm}>{UK.confirm}</button>
          ) : (
            <button type="button" className="btn primary" data-testid="btn2-done" aria-disabled={!canDone} data-enabled={canDone ? '1' : '0'}
              style={canDone ? undefined : { filter: 'grayscale(.7) brightness(.85)', opacity: 0.8 }} onClick={doDone}>
              {me.done ? UK.isDone : UK.done}
            </button>
          )}
        </div>
      </div>
      </div>

      <div className="board2-wrap" data-testid="board2-wrap">
        <Board2
          layout={g.layout} pieces={me.pieces} round={g.round} variant="own" testId="board2-own" testIdPrefix="c2-" playArea
          ghost={ghost} dots={marks} litExits={litExits} looseMarks={an.loose} drawIn={drawCells} highlight={highlight}
          labelSlot={labelSlot} onExit={(s) => { setLabelSlot(s); setTimeout(() => setLabelSlot((x) => (x === s ? null : x)), 2600); }}
          svgRef={ownSvg} onCell={onCell} onCellDown={(c, e) => onGhostDown(c, e)}
        >
          <VehicleLayer data={linkRuntime.layer('own')} subscribeFrame={linkRuntime.onFrame} variant="full" version={version} />
        </Board2>
      </div>


      {dragChip && dragChip.kind && <div className="drag-chip2" style={{ left: dragChip.x, top: dragChip.y }}><PieceIcon2 kind={dragChip.kind} size={40} /></div>}
      {toast && <div className="toast" data-testid="toast" key={toast.id}>{toast.text}</div>}

      {oppOpen && (
        <div className="overlay-back" onClick={() => setOppOpen(false)} data-testid="opp2-overlay">
          <div className="overlay-title">{oppTitle}</div>
          <div className="overlay-sub">{UK2.oppHidden}</div>
          <div className="opp2-full" onClick={(e) => e.stopPropagation()}>
            <Board2 layout={g.layout} pieces={oppPieces} round={g.round} variant="full" testId="board2-opp-full" names drawIn={oppDrawIn}>
              <VehicleLayer data={linkRuntime.layer('opp')} subscribeFrame={linkRuntime.onFrame} variant="full" version={version} />
            </Board2>
          </div>
          <div className="overlay-actions" onClick={(e) => e.stopPropagation()}>
            <button type="button" className="btn" data-testid="btn2-opp-close" onClick={() => setOppOpen(false)}>{UK.close}</button>
          </div>
        </div>
      )}

      {nbOpen && (
        <Notebook
          g={g} seat={seat} hints={hints} onClose={() => setNbOpen(false)}
          onPick={(cells, tone) => {
            setNbOpen(false);
            setPick({ cells, tone });
            if (pickTimer.current) clearTimeout(pickTimer.current);
            pickTimer.current = setTimeout(() => setPick(null), 3000);
          }}
        />
      )}

      {questSheet && (
        <Sheet onClose={() => setSheet(null)} testId="quest-sheet">
          <h2 className="qsheet-title"><span className="qbig"><QuestIcon id={questSheet} /></span>{UK2.questTitle[questSheet]}</h2>
          <p className="desc">{UK2.questDesc[questSheet]}</p>
          <p className="hint">{questRewardText()}</p>
          <div className="qstatus">
            {qMine[questSheet] === undefined && qTheirs[questSheet] === undefined && <span>{UK2.questNobody}</span>}
            {qMine[questSheet] !== undefined && <span><Rosette2 rank={questRank(questSheet, qMine, qTheirs, 'mine') ?? 'first'} mine />{fmt2(UK2.questMine, { n: qMine[questSheet] as number })}</span>}
            {qTheirs[questSheet] !== undefined && <span><Rosette2 rank={questRank(questSheet, qMine, qTheirs, 'theirs') ?? 'first'} mine={false} />{fmt2(UK2.questOpp, { name: oppName, n: qTheirs[questSheet] as number })}</span>}
          </div>
        </Sheet>
      )}
      {sheet?.t === 'menu' && (
        <Sheet onClose={() => setSheet(null)} center testId="menu-sheet">
          <h2>{UK.menu}</h2>
          <div className="menu-col" style={{ marginTop: 10 }}>
            <button type="button" className="btn" data-testid="btn-menu-settings" onClick={() => { setSheet(null); nav('settings'); }}>{UK.btnSettings}</button>
            <button type="button" className="btn" data-testid="btn-menu-howto" onClick={() => { setSheet(null); nav('howto2'); }}>{UK.btnHowTo}</button>
            <button type="button" className="btn quiet" style={{ color: 'var(--ink)', borderColor: '#8a6a3a' }} data-testid="btn-home" onClick={() => { setSheet(null); leave2(); }}>{UK.home}</button>
          </div>
        </Sheet>
      )}

      <SealedSlot />
    </div>
  );
}
