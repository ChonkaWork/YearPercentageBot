// The table (docs/PLAN.md 3.3): top bar, opponent strip, trays, the middle, my board, the action bar. Keeps `data-testid="game-screen"`,
// renders <TipLayer /> once and mounts <TilingOverlay /> (no props); `my-board` wraps my <BoardView>.
import { useEffect, useRef, type ReactElement } from 'react';
import { RULES } from '../../content/rules';
import { UK, fmt } from '../../content/uk';
import { changesSince } from '../../game/changes';
import { shelvesFor, stillLegal } from '../../game/pick';
import { useViewport } from '../../platform/useViewport';
import type { GameView } from '../../shared/types';
import { useApp } from '../../state/store';
import { useBackClose } from '../common/Sheet';
import { ActionBar, actionLines } from './ActionBar';
import { BagSheet } from './BagSheet';
import { BoardView } from './BoardView';
import { Center } from './Center';
import { confirmPick, previewSel, selectGroup, selectTarget, undoPick } from './actions';
import { gameLayout, withPreview } from './layout';
import { LogSheet } from './LogSheet';
import { OppSheet } from './OppSheet';
import { OppStrip } from './OppStrip';
import { TilingOverlay } from './TilingOverlay';
import { TipLayer } from './Tip';
import { TopBar } from './TopBar';
import { Trays } from './Trays';

const clamp = (lo: number, x: number, hi: number): number => Math.max(lo, Math.min(hi, x));

export function GameScreen({ v }: { v: GameView }): ReactElement {
  const names = useApp((s) => s.snap.names);
  const mode = useApp((s) => s.snap.mode);
  const lastError = useApp((s) => s.snap.lastError);
  const sel = useApp((s) => s.sel);
  const sheet = useApp((s) => s.sheet);
  const changed = useApp((s) => s.changed);
  const openShell = useApp((s) => s.openShellSheet);
  const setSheet = useApp((s) => s.setSheet);
  const { w, h } = useViewport();
  const hot = mode === 'hotseat';
  const base = gameLayout(w, h, hot);

  const me = v.you;
  const opp = (1 - me) as 0 | 1;
  const board = v.players[me];
  const oppBoard = v.players[opp];
  const oppName = names[opp] ?? UK.hotseatNames[opp];

  // the back gesture: clears a pick in progress, else asks about leaving (sheets of their own sit above this)
  useBackClose(true, () => { const s = useApp.getState(); if (s.sel) s.setSel(null); else s.openShellSheet('leave'); });

  // a pick that is no longer legal (a new view, a reconnect) is dropped; so is one that the hub refused
  useEffect(() => { const s = useApp.getState().sel; if (s && !stillLegal(RULES, v, s)) useApp.getState().setSel(null); }, [v]);
  useEffect(() => { if (lastError) useApp.getState().setSel(null); }, [lastError]);

  // «what changed» (5.4)
  useEffect(() => {
    const st = useApp.getState();
    if (v.phase !== 'draft') return;
    if (!v.yourTurn) { st.setSeenSeq(v.you, v.seq); return; }
    const since = st.seenSeq[v.you] ?? (hot ? -1 : v.seq);
    if (v.seq > since) {
      const c = changesSince(v, since);
      if (c.entry) st.setChanged({ key: v.seq, from: c.from, color: c.entry.color, n: c.entry.n, to: c.entry.to, pushed: c.pushed, rooster: c.rooster, name: names[c.entry.seat] ?? UK.hotseatNames[c.entry.seat] });
      st.setSeenSeq(v.you, v.seq);
    }
  }, [v.seq, v.you, v.yourTurn, v.phase]);        // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!changed) return;
    const t = setTimeout(() => { if (useApp.getState().changed?.key === changed.key) useApp.getState().setChanged(null); }, 6000);
    return () => clearTimeout(t);
  }, [changed]);
  useEffect(() => { if (v.phase !== 'draft' && useApp.getState().changed) useApp.getState().setChanged(null); }, [v.phase]);

  // hot seat: the phone changes hands
  const lastSeat = useRef<number>(v.you);
  useEffect(() => {
    if (hot && lastSeat.current !== v.you) useApp.getState().pushToast(fmt(UK.hotseatPass, { name: names[v.you] ?? UK.hotseatNames[v.you] }));
    lastSeat.current = v.you;
  }, [v.you, hot, names]);

  const draftMine = v.phase === 'draft' && v.yourTurn;
  const pre = previewSel(sel);
  const shelves = sel ? shelvesFor(RULES, v, sel) : { lit: [], dim: [] };
  const toShelf = sel && typeof sel.to === 'number' ? sel.to : null;
  const ghost = sel && sel.to !== null && pre ? { to: sel.to, color: sel.color, placed: pre.placed, broke: pre.broke, rooster: pre.rooster } : null;
  const pulse = toShelf !== null && pre?.completes && !v.free ? { row: toShelf, col: RULES.layout[toShelf].indexOf(sel!.color) } : null;
  const lines = actionLines(v, sel, pre, changed, names, mode);
  const state = !sel ? 'idle' : sel.to === null ? 'group' : 'target';
  const L = state === 'target' ? withPreview(base) : base;
  const m = clamp(8, Math.floor((L.oppH - 8) / 5.4), 15);
  const sheetCell = Math.min(L.C, Math.floor((Math.min(w, 520) - 28 - 34) / 10));

  return (
    <main className="screen game" data-testid="game-screen" style={{ height: h }}>
      <TopBar v={v} names={names} mode={mode} />
      <div className="slide" key={`o${v.you}`} style={{ flex: 'none' }}>
        <OppStrip board={oppBoard} free={v.free} name={oppName} hasRooster={v.rooster === opp} tall={L.tall} oppH={L.oppH} m={m} flash={!!changed} onOpen={() => setSheet('opp')} />
      </div>
      <Trays trays={v.trays} T={L.T} sel={sel} mine={draftMine} changed={changed} bagLeft={v.bagLeft}
        onTap={(i, k) => selectGroup(i, k)} onBag={() => setSheet('bag')} />
      <Center center={v.center} rooster={v.rooster === 'center'} sel={sel} mine={draftMine} changed={changed} onTap={(k) => selectGroup('center', k)} />
      <div className="slide my-board" key={`b${v.you}`} data-testid="my-board" style={{ flex: 'none' }}>
        <BoardView board={board} free={v.free} cell={L.C} pitch={L.P}
          litShelves={shelves.lit} dimShelves={shelves.dim} litFloor={!!sel}
          ghost={ghost} pulseCell={pulse}
          onShelf={(i) => selectTarget(i)} onFloor={() => selectTarget('floor')} />
      </div>
      {hot ? <div className="hot-banner" data-testid="hotseat-banner">{fmt(UK.hotseatBanner, { name: names[v.turn] ?? UK.hotseatNames[v.turn] })}</div> : null}
      <ActionBar lines={lines} mine={draftMine} state={state} toFloor={sel?.to === 'floor'} disabled={false} h={L.actionH}
        onUndo={undoPick} onConfirm={confirmPick} onLog={() => setSheet('log')} onHelp={() => openShell('howto')} />
      {sheet === 'opp' ? <OppSheet board={oppBoard} free={v.free} name={oppName} cell={sheetCell} onClose={() => setSheet(null)} /> : null}
      {sheet === 'log' ? <LogSheet v={v} names={names} onClose={() => setSheet(null)} /> : null}
      {sheet === 'bag' ? <BagSheet v={v} onClose={() => setSheet(null)} /> : null}
      <TipLayer />
      <TilingOverlay />
    </main>
  );
}
