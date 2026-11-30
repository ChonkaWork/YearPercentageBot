// The table (docs/PLAN.md 3.3): one screen, no scroll. All state of the game comes from the view; the ui state from the store block.
import { useEffect, useMemo, useRef, type CSSProperties, type ReactElement } from 'react';
import { UK, fmt } from '../../content/uk';
import { changesSince } from '../../game/changes';
import { debugHooks } from '../../game/debugApi';
import { pickLegal } from '../../game/take';
import { useViewport } from '../../platform/useViewport';
import type { GameView } from '../../shared/types';
import { useApp, type GameSheet } from '../../state/store';
import { useBackClose } from '../common/Sheet';
import { ActionBar } from './ActionBar';
import { Bank } from './Bank';
import { BasketSheet } from './BasketSheet';
import { CardSheet } from './CardSheet';
import { DeckSheet } from './DeckSheet';
import { DiscardSheet } from './DiscardSheet';
import { LogSheet } from './LogSheet';
import { MyTable } from './MyTable';
import { OppSheet } from './OppSheet';
import { OppStrip } from './OppStrip';
import { PatronSheet } from './PatronSheet';
import { Patrons } from './Patrons';
import { Rows } from './Rows';
import { Table, type TableCtx } from './table';
import { TopBar } from './TopBar';

const MARKS_MS = 6000;

/** Row height from the visual viewport (3.3): 80 at 360x560, 107 at 360x640, 112 on a Pixel 7. `extra` is the hot-seat strip. */
export function cardHeightFor(h: number, extra = 0): number {
  return Math.max(74, Math.min(112, Math.floor((h - 334 - extra) / 3)));
}

// the debug API's `ui` (9.2): a side effect of importing this module
debugHooks.ui = {
  pick: (colors) => useApp.getState().setPick(colors),
  open: (what) => {
    const s = useApp.getState();
    if (what === null) s.openGameSheet(null);
    else if (what === 'howto') s.openShellSheet('howto');
    else if (what === 'basket' || what === 'opp' || what === 'log') s.openGameSheet({ k: what });
    else if ('card' in what) s.openGameSheet({ k: 'card', id: what.card });
    else if ('deck' in what) s.openGameSheet({ k: 'deck', tier: what.deck });
    else s.openGameSheet({ k: 'patron', id: what.patron });
  },
  state: () => { const s = useApp.getState(); return { pick: s.pick, sheet: s.gameSheet, seen: s.seen, marks: s.marks, peek: s.peek }; },
};

function Sheets({ sheet, discarding }: { sheet: GameSheet; discarding: boolean }): ReactElement | null {
  if (discarding) return <DiscardSheet />;
  if (!sheet) return null;
  switch (sheet.k) {
    case 'card': return <CardSheet id={sheet.id} />;
    case 'deck': return <DeckSheet tier={sheet.tier} />;
    case 'basket': return <BasketSheet />;
    case 'patron': return <PatronSheet id={sheet.id} />;
    case 'opp': return <OppSheet />;
    case 'log': return <LogSheet />;
  }
}

export function GameScreen({ v }: { v: GameView }): ReactElement {
  const snap = useApp((s) => s.snap);
  const sheet = useApp((s) => s.gameSheet);
  const marks = useApp((s) => s.marks);
  const pick = useApp((s) => s.pick);
  const hotseat = snap.mode === 'hotseat';
  const { w, h } = useViewport();
  const extra = hotseat ? 20 : 0;
  const cardH = cardHeightFor(h, extra);
  const cardW = Math.floor((Math.min(w, 520) - 16 - 52 - 12) / 3);
  const names = useMemo<[string, string]>(() => [snap.names[0] ?? '', snap.names[1] ?? ''], [snap.names]);
  const live = snap.link === 'online' || snap.link === 'local';
  const ctx: TableCtx = useMemo(() => ({
    v, me: v.players[v.you], opp: v.players[v.you === 0 ? 1 : 0], names, myName: names[v.you], oppName: names[v.you === 0 ? 1 : 0],
    mode: snap.mode, live, cardW, cardH,
  }), [v, names, snap.mode, live, cardW, cardH]);

  // a game-level back gesture asks to leave; open sheets sit above this hook and catch it first
  const openShell = useApp((s) => s.openShellSheet);
  useBackClose(true, () => openShell('leave'));

  // «what changed» (4.4) and the bookkeeping of what I have seen
  const prev = useRef<GameView | null>(null);
  useEffect(() => {
    const p = prev.current;
    prev.current = v;
    const st = useApp.getState();
    if (!p || p.game !== v.game) { st.setSeen(v.you, v.seq); st.setMarks(null); st.setPick([]); return; }
    if (p.seq !== v.seq && st.pick.length) st.setPick([]);
    if (v.phase !== 'play') return;
    if (!v.yourTurn) { st.setSeen(v.you, v.seq); return; }
    if (p.you !== v.you) st.setSeen(p.you, v.seq);           // hot seat: the phone changed hands
    if (!p.yourTurn || p.you !== v.you) {
      const ch = changesSince(v, useApp.getState().seen[v.you] ?? 0);
      st.setMarks(ch.entries.length ? { changes: ch, at: Date.now() } : null);
    } else if (v.seq > p.seq) {
      // my turn again with no view in between (an instant reply): what the other seat did since my last view
      const ch = changesSince(v, p.seq);
      if (ch.entries.length) st.setMarks({ changes: ch, at: Date.now() });
    }
  }, [v]);
  // marks end after 6 s
  useEffect(() => {
    if (!marks) return;
    const t = setTimeout(() => { if (useApp.getState().marks === marks) useApp.getState().setMarks(null); }, MARKS_MS);
    return () => clearTimeout(t);
  }, [marks]);
  // a pick survives a reconnect; it goes when it is no longer legal
  useEffect(() => {
    if (pick.length && (!v.yourTurn || v.pending > 0 || !pickLegal(pick, v.bank))) useApp.getState().setPick([]);
  }, [v, pick]);

  const discarding = v.yourTurn && v.pending > 0;
  const bump = marks?.changes.theirCard ? marks.changes.theirCard.split('-')[1] : null;
  const style = { '--card-h': `${cardH}px`, '--card-w': `${cardW}px` } as CSSProperties;
  const down = !live;
  return (
    <Table.Provider value={ctx}>
      <main className={'game' + (down ? ' disabled' : '') + (marks ? ' marked' : '')} data-testid="game-screen" style={style}>
        <div className="embroidery top-edge" aria-hidden="true" />
        <TopBar />
        <OppStrip bump={bump} />
        <Patrons />
        <Rows />
        <Bank />
        <MyTable bump={null} />
        {hotseat ? <div className="hotseat-strip" data-testid="hotseat-banner">{fmt(UK.hotseatBanner, { name: ctx.myName })}</div> : null}
        <ActionBar />
        <Sheets sheet={sheet} discarding={discarding} />
      </main>
    </Table.Provider>
  );
}
