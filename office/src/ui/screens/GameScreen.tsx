// The recruit screen (docs/PLAN.md 3.3). Everything is reachable by taps; drag is on top.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties, ReactElement } from 'react';
import { card, emp } from '../../content/cards';
import { BRANCH, coinsText, DEPT, fmt, UI } from '../../content/uk';
import { X } from '../../content/ws3';
import { errorText } from '../../content/uk';
import { partnerName, send } from '../../game/sessionHost';
import { RULES } from '../../shared/constants';
import type { Dept, GameView, Unit } from '../../shared/types';
import { useApp } from '../../state/store';
import { IconCheck, IconFloor, IconFreeze, IconMenu, IconRefresh, IconShred } from '../art/glyphs';
import { BudgetBar, CoinBadge } from '../components/BudgetBar';
import { ConnectionBanner } from '../components/ConnectionBanner';
import { Confirm } from '../components/Confirm';
import { DeckCardTile } from '../components/DeckCardTile';
import { Frame } from '../components/Frame';
import { HowTo } from '../components/HowTo';
import { InspectCard, InspectUnit } from '../components/Inspect';
import { Sheet } from '../components/Sheet';
import { EmptySeat, UnitTile } from '../components/UnitTile';
import { cardShort } from '../names';
import { useDrag } from '../useDrag';
import type { DragState } from '../useDrag';
import { BattleScreen } from './BattleScreen';

type Pick =
  | { k: 'staff'; i: number }
  | { k: 'card'; i: number }
  | { k: 'board'; uid: number }
  | { k: 'hand'; i: number }
  | { k: 'played'; i: number }
  | null;
type Pane = 'deck' | 'opp' | 'shred' | 'menu' | 'bonus' | null;

const sum = (ids: string[]): Map<string, number> => { const m = new Map<string, number>(); for (const id of ids) m.set(id, (m.get(id) ?? 0) + 1); return m; };

/** What a resolved card gave this round: "+1", "⚡", "+1⚡", "·". */
function outcome(id: string): string {
  const c = card(id);
  const coins = c.fx.filter((e) => e.fx === 'coins').reduce((a, e) => a + (e.n ?? 0), 0);
  const bolt = c.kind === 'event' ? '⚡' : '';
  if (c.kind === 'trick') return '✓';
  if (coins > 0) return `+${coins}${bolt}`;
  return bolt || '·';
}

function BoardRow({ v, mode, onTile, tileState, drag, bindFor, rowRef }: {
  v: GameView; mode: 'recruit' | 'target'; onTile(u: Unit): void; tileState(u: Unit): string; drag: DragState | null;
  bindFor(i: number, u: Unit): object; rowRef: React.RefObject<HTMLDivElement>;
}): ReactElement {
  const board = v.me.board;
  const slots: ReactElement[] = [];
  for (let i = 0; i < RULES.boardMax; i++) {
    const u = board[i];
    if (!u) { slots.push(<div className="slot" key={`e${i}`}><EmptySeat testId={`seat-${i}`} label={X.tapEmpty} /></div>); continue; }
    // while dragging, the tiles between the old and the new place slide one step
    let shift = 0;
    if (drag && drag.kind === 'board' && drag.over >= 0 && drag.index !== i) {
      if (drag.index < drag.over && i > drag.index && i <= drag.over) shift = -1;
      if (drag.index > drag.over && i < drag.index && i >= drag.over) shift = 1;
    }
    const dragging = drag?.kind === 'board' && drag.index === i;
    slots.push(
      <div className="slot" key={u.uid} style={shift ? { transform: `translateX(${shift * 100}%)`, transition: 'transform .15s' } : { transition: 'transform .15s' }}>
        <UnitTile unit={u} size="board" uid={u.uid} testId={`board-${i}`} state={`${tileState(u)} ${mode === 'target' ? 'targetable' : ''} ${dragging ? 'dragging' : ''}`}
          style={dragging ? ({ transform: `translate(${drag.x}px, ${drag.y}px) scale(1.08)`, zIndex: 20, transition: 'none' } as CSSProperties) : undefined}
          onClick={() => onTile(u)} {...bindFor(i, u)} />
      </div>,
    );
  }
  return <div className="board-row" ref={rowRef} data-testid="board-row">{slots}</div>;
}

export function GameScreen({ v }: { v: GameView }): ReactElement {
  const snap = useApp((s) => s.snap);
  const openSheet = useApp((s) => s.openSheet);
  const sheet = useApp((s) => s.sheet);
  const toast = useApp((s) => s.pushToast);
  const [pick, setPick] = useState<Pick>(null);
  const [pane, setPane] = useState<Pane>(null);
  const [target, setTarget] = useState<number | null>(null);        // index in me.hand of the trick being played
  const [confirm, setConfirm] = useState<null | { kind: 'sell'; uid: number } | { kind: 'ready'; text: string } | { kind: 'leave' }>(null);
  const [bonusPick, setBonusPick] = useState(0);
  const boardRef = useRef<HTMLDivElement>(null);
  const pendingMove = useRef<{ before: Set<number>; to: number } | null>(null);

  const me = v.me;
  const oppName = partnerName(snap);
  const link = snap.link === 'online' || snap.link === 'local';
  const locked = !link || me.ready || !!me.bonus;
  const coinsPrev = useRef(me.coins);
  const [bump, setBump] = useState(false);
  useEffect(() => {
    if (coinsPrev.current !== me.coins) { coinsPrev.current = me.coins; setBump(true); const t = setTimeout(() => setBump(false), 400); return () => clearTimeout(t); }
    return undefined;
  }, [me.coins]);

  // a dragged market employee is hired first, then moved to the place it was dropped on
  useEffect(() => {
    const p = pendingMove.current;
    if (!p) return;
    const fresh = me.board.findIndex((u) => !p.before.has(u.uid));
    if (fresh < 0) return;
    pendingMove.current = null;
    if (fresh !== p.to) send({ t: 'move', uid: me.board[fresh].uid, to: Math.min(p.to, me.board.length - 1) });
  }, [me.board]);

  // leaving target mode on any tap outside the board
  useEffect(() => {
    if (target === null) return undefined;
    const h = (e: MouseEvent): void => {
      const t = e.target as HTMLElement | null;
      if (t?.closest('.board-row .tile:not(.empty)') || t?.closest('[data-testid="btn-hand-cancel"]')) return;
      setTarget(null);
    };
    const id = setTimeout(() => document.addEventListener('click', h, true), 0);
    return () => { clearTimeout(id); document.removeEventListener('click', h, true); };
  }, [target]);

  const boardDepts = useMemo<Dept[]>(() => me.board.map((u) => emp(u.id).dept), [me.board]);
  const copies = useMemo(() => {
    const m = new Map<string, number>();
    for (const u of me.board) if (!u.gold) m.set(u.id, (m.get(u.id) ?? 0) + 1);
    return m;
  }, [me.board]);
  const tripleOk = (id: string): boolean => (copies.get(id) ?? 0) >= 2;
  const canHire = (id: string): boolean => me.coins >= me.staffCost && (me.board.length < RULES.boardMax || tripleOk(id));

  const measure = useCallback(() => {
    const row = boardRef.current;
    if (!row) return null;
    const slots = [...row.querySelectorAll('.slot')].map((s) => s.getBoundingClientRect());
    return { slots, row: row.getBoundingClientRect() };
  }, []);
  const onDrop = useCallback((d: DragState) => {
    if (d.kind === 'board') {
      if (d.uid !== undefined && d.over >= 0 && d.over !== d.index) send({ t: 'move', uid: d.uid, to: Math.min(d.over, v.me.board.length - 1) });
    } else if (d.over >= 0) {
      const id = v.me.staff[d.index];
      if (!id) return;
      const full = v.me.board.length >= RULES.boardMax && (v.me.board.filter((u) => !u.gold && u.id === id).length < 2);
      if (v.me.coins < v.me.staffCost || full) { toast(errorText(full ? 'board_full' : 'no_coins'), 'error'); return; }
      pendingMove.current = { before: new Set(v.me.board.map((u) => u.uid)), to: d.over };
      send({ t: 'buy', slot: d.index });
    }
  }, [v.me.board, v.me.staff, v.me.coins, v.me.staffCost, toast]);
  const { drag, bind, consumeClick } = useDrag({ measure, onDrop, enabled: !locked && target === null });

  const act = (fn: () => void): void => { if (!locked) fn(); };

  // ---- taps ----
  const onBoardTile = (u: Unit): void => {
    if (consumeClick()) return;
    if (target !== null) {
      send({ t: 'play', hand: target, target: u.uid });
      setTarget(null);
      return;
    }
    setPick({ k: 'board', uid: u.uid });
  };
  const onHandTile = (isHand: boolean, i: number): void => {
    if (isHand && !locked) { setTarget(i); setPick(null); return; }
    setPick(isHand ? { k: 'hand', i } : { k: 'played', i });
  };
  const askReady = (): void => {
    if (me.ready) { send({ t: 'ready', on: false }); return; }
    if (me.hand.length > 0) { setConfirm({ kind: 'ready', text: fmt(UI.readyUnplayed, { card: card(me.hand[0]).name }) }); return; }
    if (me.coins >= RULES.staffCost) { setConfirm({ kind: 'ready', text: fmt(UI.readyCoins, { coins: coinsText(me.coins) }) }); return; }
    send({ t: 'ready', on: true });
  };

  // ---- the hand row: waiting tricks first (bright), then what resolved ----
  const handItems = [
    ...me.hand.map((id, i) => ({ id, isHand: true, i })),
    ...me.played.map((id, i) => ({ id, isHand: false, i })),
  ];
  const handN = me.hand.length + me.played.length;

  const picked = pick;
  const pickedBoard = picked?.k === 'board' ? me.board.find((u) => u.uid === picked.uid) : undefined;
  const pickedIdx = pickedBoard ? me.board.indexOf(pickedBoard) : -1;

  const closePick = (): void => setPick(null);
  const targetCard = target !== null ? me.hand[target] : null;

  const bonusUnits = me.bonus ?? [];
  const goldName = (() => { const g = [...me.board].filter((u) => u.gold).sort((a, b) => b.uid - a.uid)[0]; return g ? emp(g.id).name : ''; })();

  return (
    <Frame testId="game-screen" phase="recruit" className={me.ready ? 'is-ready' : ''}>
      <header className="topbar">
        <span className="tb-round" data-testid="top-round">{fmt(UI.round, { n: v.round })}</span>
        <BudgetBar health={me.health} testId="top-budget" />
        <CoinBadge n={me.coins} bump={bump} testId="top-coins" />
        <span className="tb-floor" data-testid="top-floor"><IconFloor size={14} />{me.floor}</span>
        <button type="button" className="oppchip" data-testid="opp-chip" data-ready={v.opp.ready ? 'true' : 'false'} onClick={() => setPane('opp')} aria-label={UI.opp}>
          <span className="oc-name">{oppName || BRANCH[v.opp.branch].name}</span>
          <span className="oc-hp">♥{v.opp.health}</span>
          {v.opp.ready ? <span className="oc-tick"><IconCheck size={12} /></span> : null}
        </button>
        <button type="button" className="iconbtn menu" data-testid="btn-menu" aria-label={X.menu} onClick={() => setPane('menu')}><IconMenu /></button>
      </header>
      <ConnectionBanner />

      <div className={`recruit ${me.ready ? 'dimmed' : ''}`}>
        <section className={`market ${me.frozen ? 'frozen' : ''}`} data-testid="market" aria-label={UI.market}>
          <h2 className="sec">{UI.market}{me.frozen ? <em> · {UI.frozen}</em> : null}</h2>
          <div className="staff-row">
            {me.staff.map((id, i) => id ? (
              <div className="slot" key={`${i}-${id}`}>
                <UnitTile unit={{ id, gold: false, atk: emp(id).atk, hp: emp(id).hp, kw: emp(id).kw }} size="market" floor testId={`market-${i}`}
                  dim={!canHire(id)} badge={tripleOk(id) ? '×3' : (copies.get(id) ?? 0) === 1 ? '×2' : null}
                  state={drag?.kind === 'market' && drag.index === i ? 'dragging' : ''}
                  style={drag?.kind === 'market' && drag.index === i ? ({ transform: `translate(${drag.x}px, ${drag.y}px) scale(1.06)`, zIndex: 30, transition: 'none' } as CSSProperties) : undefined}
                  onClick={() => { if (!consumeClick()) setPick({ k: 'staff', i }); }} {...bind('market', i)} />
              </div>
            ) : <div className="slot" key={`${i}-x`}><div className="tile sz-market gone" data-testid={`market-${i}`}><span>{UI.marketEmpty}</span></div></div>)}
          </div>
          <h2 className="sec">{UI.marketCards}</h2>
          <div className="card-row">
            {me.cards.map((id, i) => id ? (
              <DeckCardTile key={`${i}-${id}`} id={id} size="row" testId={`card-${i}`} dim={me.coins < card(id).cost}
                ally={!!card(id).dept && boardDepts.includes(card(id).dept as Dept)} onClick={() => setPick({ k: 'card', i })} />
            ) : <div className="ctile cz-row gone" key={`${i}-x`} data-testid={`card-${i}`}><span>{UI.marketEmpty}</span></div>)}
          </div>
          <div className="actions">
            <button type="button" className="btn small act" data-testid="btn-refresh" disabled={locked || (me.coins < RULES.refreshCost && me.freeRefresh === 0)} onClick={() => act(() => send({ t: 'refresh' }))}>
              <IconRefresh size={16} /><span>{me.freeRefresh > 0 ? UI.refreshFree : `${UI.refresh} ${RULES.refreshCost}`}</span>
            </button>
            <button type="button" className={`btn small act ${me.frozen ? 'on' : ''}`} data-testid="btn-freeze" aria-pressed={me.frozen} disabled={locked} onClick={() => act(() => send({ t: 'freeze', on: !me.frozen }))}>
              <IconFreeze size={16} /><span>{me.frozen ? UI.frozen : UI.freeze}</span>
            </button>
            <button type="button" className="btn small act" data-testid="btn-up" disabled={locked || me.upCost === null || me.coins < me.upCost} onClick={() => act(() => send({ t: 'up' }))}>
              <IconFloor size={16} /><span>{me.upCost === null ? UI.upMax : `${UI.up} ${me.upCost}`}</span>
            </button>
          </div>
        </section>

        <section className="office" aria-label={UI.board}>
          <h2 className="sec">{UI.board}<em>{target !== null ? '' : ` · ${me.board.length}/${RULES.boardMax}`}</em></h2>
          {target !== null && targetCard ? (
            <div className="target-banner" data-testid="target-banner" role="status">
              <span>{fmt(UI.handPlayHint, { card: card(targetCard).name })}</span>
              <button type="button" className="btn small" data-testid="btn-hand-cancel" onClick={() => setTarget(null)}>{UI.handCancel}</button>
            </div>
          ) : null}
          <BoardRow v={v} mode={target !== null ? 'target' : 'recruit'} onTile={onBoardTile} tileState={() => ''} drag={drag} rowRef={boardRef}
            bindFor={(i, u) => bind('board', i, u.uid)} />
          {me.board.length === 0 ? <p className="note board-note">{UI.boardEmpty}</p> : <p className="note board-note">{UI.boardHint}</p>}
        </section>

        <section className="hand" aria-label={UI.hand}>
          <div className="hand-head">
            <h2 className="sec">{UI.hand}</h2>
            <button type="button" className="counter" data-testid="btn-deck" onClick={() => setPane('deck')}>{fmt(UI.deck, { n: me.deck.length })} · {fmt(UI.discard, { n: me.discard.length })}</button>
          </div>
          <div className="hand-line">
            <div className="hand-row" data-testid="hand-row">
              {handItems.length === 0 ? <p className="note">{X.nothingDrawn}</p> : null}
              {handItems.map((it) => (
                <DeckCardTile key={`${it.isHand ? 'h' : 'p'}${it.i}-${it.id}`} id={it.id} size="hand" dim={!it.isHand}
                  state={it.isHand && target === it.i ? 'selected' : it.isHand ? 'play' : ''} badge={it.isHand ? 'ГРАЙ' : outcome(it.id)}
                  testId={it.isHand ? `hand-${it.i}` : `played-${it.i}`} onClick={() => onHandTile(it.isHand, it.i)} />
              ))}
              {handN > 5 ? <span className="hand-more" aria-hidden="true" /> : null}
            </div>
            <button type="button" className="shredbtn" data-testid="btn-shred" aria-label={UI.shred} onClick={() => setPane('shred')}><IconShred size={20} /><span>{RULES.shredCost}</span></button>
          </div>
          {me.events.length > 0 ? <p className="events-line" data-testid="events-line">⚡ {UI.eventsQueued}: {me.events.map((id) => cardShort(id)).join(', ')}</p> : null}
        </section>
      </div>

      <footer className="readybar">
        {me.ready ? <p className="ready-wait" data-testid="ready-wait">{fmt(UI.readyWait, { name: oppName })}</p> : null}
        <button type="button" className={`btn ready ${me.ready ? '' : 'primary'}`} data-testid="btn-ready" disabled={!link || !!me.bonus} onClick={askReady}>
          {me.ready ? UI.readyUndo : UI.ready}
        </button>
      </footer>

      {/* inspect sheets */}
      {picked?.k === 'staff' && me.staff[picked.i] ? (() => {
        const id = me.staff[picked.i] as string;
        const ok = canHire(id);
        return (
          <InspectUnit unit={{ id, gold: false, atk: emp(id).atk, hp: emp(id).hp, kw: emp(id).kw }} onClose={closePick}
            badge={tripleOk(id) ? '×3' : (copies.get(id) ?? 0) === 1 ? '×2' : null}
            footer={(
              <>
                {tripleOk(id) ? <p className="triple-note">{X.triple}</p> : null}
                {!ok && me.coins >= me.staffCost ? <p className="err">{errorText('board_full')}</p> : null}
                <button type="button" className="btn primary wide" data-testid="btn-buy" disabled={locked || !ok} onClick={() => { send({ t: 'buy', slot: picked.i }); closePick(); }}>{fmt(UI.buy, { n: me.staffCost })}</button>
              </>
            )} />
        );
      })() : null}
      {picked?.k === 'card' && me.cards[picked.i] ? (() => {
        const id = me.cards[picked.i] as string;
        const c = card(id);
        return (
          <InspectCard id={id} boardDepts={boardDepts} onClose={closePick}
            footer={(
              <>
                <p className="note">{UI.buyCardHint}</p>
                <button type="button" className="btn primary wide" data-testid="btn-buy-card" disabled={locked || me.coins < c.cost} onClick={() => { send({ t: 'buyCard', slot: picked.i }); closePick(); }}>{fmt(UI.buyCard, { n: c.cost })}</button>
              </>
            )} />
        );
      })() : null}
      {pickedBoard ? (
        <InspectUnit unit={pickedBoard} onClose={closePick}
          footer={(
            <div className="row2 three">
              <button type="button" className="btn" data-testid="btn-move-left" disabled={locked || pickedIdx <= 0} onClick={() => send({ t: 'move', uid: pickedBoard.uid, to: pickedIdx - 1 })}>← {UI.moveLeft}</button>
              <button type="button" className="btn" data-testid="btn-move-right" disabled={locked || pickedIdx >= me.board.length - 1} onClick={() => send({ t: 'move', uid: pickedBoard.uid, to: pickedIdx + 1 })}>{UI.moveRight} →</button>
              <button type="button" className="btn danger" data-testid="btn-sell" disabled={locked} onClick={() => setConfirm({ kind: 'sell', uid: pickedBoard.uid })}>{fmt(UI.sell, { n: RULES.sellValue })}</button>
            </div>
          )} />
      ) : null}
      {picked?.k === 'hand' && me.hand[picked.i] ? <InspectCard id={me.hand[picked.i]} boardDepts={boardDepts} onClose={closePick} /> : null}
      {picked?.k === 'played' && me.played[picked.i] ? <InspectCard id={me.played[picked.i]} boardDepts={boardDepts} onClose={closePick} /> : null}

      {/* panes */}
      {pane === 'deck' ? (
        <Sheet title={UI.deckTitle} onClose={() => setPane(null)} testId="deck-sheet">
          {([[UI.deckInDeck, me.deck], [UI.deckInDiscard, me.discard], [UI.deckPlayed, me.played]] as [string, string[]][]).map(([title, ids]) => (
            <section key={title} className="deck-group">
              <h3>{title} <em>{ids.length}</em></h3>
              <div className="deck-grid">
                {ids.length === 0 ? <p className="note">{X.noCardsHere}</p> : [...sum(ids)].map(([id, n]) => <DeckCardTile key={id} id={id} size="hand" badge={n > 1 ? `×${n}` : undefined} />)}
              </div>
            </section>
          ))}
        </Sheet>
      ) : null}
      {pane === 'opp' ? (
        <Sheet title={`${UI.opp}: ${oppName || BRANCH[v.opp.branch].name}`} onClose={() => setPane(null)} testId="opp-sheet">
          <div className="opp-stats">
            <span><b>{BRANCH[v.opp.branch].name}</b></span>
            <span>♥ {v.opp.health}</span>
            <span><IconFloor size={14} /> {v.opp.floor}</span>
          </div>
          <p className="note">{v.opp.ready ? fmt(UI.oppReady, { name: oppName }) : fmt(UI.oppThinking, { name: oppName })}</p>
          <h3 className="sec-sub">{UI.oppBoard}</h3>
          <div className="mini-row">{v.opp.board.length === 0 ? <p className="note">{UI.oppBoardNone}</p> : v.opp.board.map((u) => <UnitTile key={u.uid} unit={u} size="board" />)}</div>
        </Sheet>
      ) : null}
      {pane === 'shred' ? (
        <Sheet title={UI.shred} onClose={() => setPane(null)} testId="shred-sheet">
          <p className="note">{UI.shredHint}</p>
          {me.shredded ? <p className="err" data-testid="shred-done">{UI.shredDone}</p> : <p className="ability">{UI.shredPick}</p>}
          <div className="deck-grid">
            {handN === 0 ? <p className="note">{X.nothingDrawn}</p> : null}
            {handItems.map((it) => (
              <DeckCardTile key={`${it.isHand ? 'h' : 'p'}${it.i}`} id={it.id} size="hand" testId={`shred-${it.isHand ? 'hand' : 'played'}-${it.i}`}
                dim={me.shredded || me.coins < RULES.shredCost}
                onClick={() => { if (!me.shredded && me.coins >= RULES.shredCost && !locked) { send({ t: 'shred', from: it.isHand ? 'hand' : 'played', index: it.i }); setPane(null); } }} />
            ))}
          </div>
        </Sheet>
      ) : null}
      {pane === 'menu' ? (
        <Sheet title={X.menu} onClose={() => setPane(null)} testId="menu-sheet">
          <div className="menu-list">
            <button type="button" className="btn wide" data-testid="btn-menu-howto" onClick={() => { setPane(null); openSheet('howto'); }}>{UI.howTo}</button>
            <section className="chronicle">
              <h3 className="sec-sub">{UI.history}</h3>
              {v.history.length === 0 ? <p className="note">{X.noHistory}</p> : (
                <ul className="hist">{v.history.map((h) => <li key={h.round}>{fmt(h.winner === null ? X.roundDraw : h.winner === v.seat ? X.roundWon : X.roundLost, { n: h.round })}{h.damage ? ` (−${h.damage})` : ''}</li>)}</ul>
              )}
            </section>
            <button type="button" className="btn danger wide" data-testid="btn-menu-leave" onClick={() => { setPane(null); setConfirm({ kind: 'leave' }); }}>{X.menuLeave}</button>
          </div>
        </Sheet>
      ) : null}
      {sheet === 'howto' ? <HowTo onClose={() => openSheet(null)} /> : null}

      {me.bonus ? (
        <Sheet title={UI.bonusTitle} testId="bonus-sheet" locked onClose={() => undefined}
          footer={<button type="button" className="btn primary wide" data-testid="btn-bonus-pick" disabled={!link} onClick={() => { send({ t: 'pick', option: bonusPick }); setBonusPick(0); }}>{UI.bonusPick}</button>}>
          <p className="ability">{fmt(UI.bonusHint, { name: goldName })}</p>
          <div className="bonus-row">
            {bonusUnits.map((id, i) => (
              <UnitTile key={id + i} unit={{ id, gold: false, atk: emp(id).atk, hp: emp(id).hp, kw: emp(id).kw }} size="market" testId={`bonus-${i}`}
                state={bonusPick === i ? 'selected' : ''} onClick={() => setBonusPick(i)} />
            ))}
          </div>
          {bonusUnits[bonusPick] ? (
            <div className="bonus-detail" data-testid="bonus-detail">
              <b>{emp(bonusUnits[bonusPick]).name}</b> · {DEPT[emp(bonusUnits[bonusPick]).dept].name}
              <p className="ability">{emp(bonusUnits[bonusPick]).text || X.noAbility}</p>
              <p className="flavor">{emp(bonusUnits[bonusPick]).flavor}</p>
            </div>
          ) : null}
        </Sheet>
      ) : null}

      {confirm?.kind === 'sell' ? (() => {
        const u = me.board.find((x) => x.uid === confirm.uid);
        return (
          <Confirm text={fmt(UI.sellConfirm, { name: u ? emp(u.id).name : '', n: RULES.sellValue })} yes={UI.sell.replace(' (+{n})', '')} no={UI.readyBack}
            onNo={() => setConfirm(null)} onYes={() => { send({ t: 'sell', uid: confirm.uid }); setConfirm(null); closePick(); }} />
        );
      })() : null}
      {confirm?.kind === 'ready' ? (
        <Confirm text={confirm.text} yes={UI.readyGo} no={UI.readyBack} testId="confirm-ready" onNo={() => setConfirm(null)} onYes={() => { setConfirm(null); send({ t: 'ready', on: true }); }} />
      ) : null}
      {confirm?.kind === 'leave' ? (
        <Confirm text={UI.leaveConfirm} yes={UI.leave} no={UI.readyBack} testId="confirm-leave" onNo={() => setConfirm(null)}
          onYes={() => { setConfirm(null); void import('../../game/sessionHost').then((m) => m.leaveGame()); }} />
      ) : null}
    </Frame>
  );
}

/** The game screen is the recruit screen with the battle overlay over it whenever the view has a battle. */
export function GameFlow({ v }: { v: GameView }): ReactElement {
  if (v.battle) return <BattleScreen key={`${v.battle.round}-${v.battle.log.length}`} v={v} />;
  return <GameScreen v={v} />;
}
