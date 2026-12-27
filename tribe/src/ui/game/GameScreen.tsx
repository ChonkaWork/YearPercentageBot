// The table (docs/PLAN.md 4.3, 5): one screen, one decision. While a turn is being shown it draws the running table of the
// playback; the new view takes over when that is finished.
import { useEffect, useRef, useState, type ReactElement } from 'react';
import { SunBar } from '../../art/theme';
import { roleOf, RULES } from '../../content/cards';
import { changedText, fmt, NOUNS, plural, previewText, shortName, UK } from '../../content/theme/uk';
import { doable, other } from '../../engine/rules';
import { changesSince, myLastSeq } from '../../game/changes';
import { layoutFor } from '../../game/layout';
import { idleSel, intentOf, previewOf, stillLegal } from '../../game/pick';
import { useViewport } from '../../platform/useViewport';
import type { CardId, GameView, Role, TurnPreview } from '../../shared/types';
import { useApp, type PlayStep, type Selection } from '../../state/store';
import { useBackClose } from '../common/Sheet';
import { ActionBar } from './ActionBar';
import { confirmPick, look, markRead, pickCard, pickGuest, pickRole, pickTask, undoPick } from './actions';
import { LurePanel, MyHome } from './MyHome';
import { OppStrip } from './OppStrip';
import { cardLooks, Row } from './Row';
import { GameSheets } from './Sheets';
import { Tasks } from './Tasks';
import { TopBar } from './TopBar';
import './playbackControl';

/** True for `ms` after `key` changes to something that is not null. */
function useFor(key: string | number | null, ms: number): boolean {
  const [done, setDone] = useState<string | number | null>(null);
  useEffect(() => {
    if (key === null) return;
    const t = setTimeout(() => setDone(key), ms);
    return () => clearTimeout(t);
  }, [key, ms]);
  return key !== null && done !== key;
}

/** Which cards of the path are still flying in during this step, and for how long. */
function landingOf(play: PlayStep | null): Map<CardId, number> {
  const out = new Map<CardId, number>();
  if (!play) return out;
  const e = play.entry;
  const add = (cards: CardId[], wait: number): void => cards.forEach((c, i) => out.set(c, Math.round((wait + i * 80) / play.speed)));
  if (e.k === 'arrive') add([e.card], 230);
  else if (e.k === 'task') add(e.crew, 430);
  else if (e.k === 'back') add(e.cards, 230);
  return out;
}

export function GameScreen(): ReactElement | null {
  const snap = useApp((s) => s.snap);
  const play = useApp((s) => s.play);
  const picked = useApp((s) => s.sel);
  const sent = useApp((s) => s.sent);
  const said = useApp((s) => s.said);
  const sheet = useApp((s) => s.sheet);
  const sheetArg = useApp((s) => s.sheetArg);
  const seen = useApp((s) => s.seenSeq);
  const setSheet = useApp((s) => s.setSheet);
  const openShell = useApp((s) => s.openShellSheet);
  const vp = useViewport();
  const real = snap.view;

  // the back gesture puts a pick back, else it asks about leaving (sheets sit above this)
  useBackClose(true, () => { const s = useApp.getState(); if (s.sel) undoPick(); else s.openShellSheet('leave'); });
  // a pick that a new view no longer allows is dropped
  useEffect(() => { const s = useApp.getState().sel; if (s && real && !stillLegal(RULES, real, s)) useApp.getState().setSel(null); }, [real]);

  const youNow = play ? play.you : real?.you ?? 0;
  const hot = snap.mode === 'hotseat';
  // hot seat: the phone changes hands
  const lastSeat = useRef(youNow);
  const [passes, setPasses] = useState(0);
  useEffect(() => {
    if (hot && lastSeat.current !== youNow) {
      useApp.getState().pushToast(fmt(UK.hotseatPass, { name: snap.names[youNow] ?? UK.hotseatNames[youNow] }));
      setPasses((n) => n + 1);
    }
    lastSeat.current = youNow;
  }, [youNow, hot, snap.names]);
  const banner = useFor(passes || null, 2000);
  const justSaid = useFor(said?.at ?? null, 2000);

  const myTurnKey = real && !play && real.yourTurn ? `${real.game}:${real.turnNo}:${real.you}` : null;
  const telling = useFor(myTurnKey, 6000);

  if (!real) return null;
  // what is drawn: the view, or the running table of a playback from the mover's side
  const v: GameView = play ? { ...real, ...play.table, you: play.you, turn: play.actor, yourTurn: false } : real;
  const L = layoutFor(vp.w, vp.h);
  const me = v.you;
  const foe = other(me);
  const names: [string, string] = [snap.names[0] ?? UK.hotseatNames[0], snap.names[1] ?? UK.hotseatNames[1]];
  const down = snap.link !== 'online' && snap.link !== 'local';
  const acting = !play && real.phase === 'play' && real.yourTurn;

  const sel: Selection | null = acting ? (picked && stillLegal(RULES, v, picked) ? picked : idleSel(RULES, v)) : null;
  const preview: TurnPreview | null = sel ? previewOf(RULES, v, sel) : null;
  const changes = acting ? changesSince(v, Math.max(myLastSeq(v), seen[me] ?? 0)) : null;

  // the hint line
  let main: string;
  let note: string | null = null;
  const waiting = fmt(snap.mode === 'bot' ? UK.waitBot : UK.waitTheirTurn, { name: shortName(names[v.turn]) });
  if (sel?.kind === 'pass') main = preview && preview.possible.length ? UK.passTextTask : UK.passText;
  else if (sel?.kind === 'lure' && sel.role === null) main = UK.lureHint;
  else if (sel && preview && intentOf(sel)) {
    const words = previewText(intentOf(sel)!, preview);
    main = words.main;
    // below 600 px a second line would cover the guests of the lure panel
    note = preview.task || (vp.h < 600 && sel.kind === 'lure') ? null : words.note;          // with a job the sentence takes both lines
  }
  else if (acting) {
    const told = telling && changes ? changedText(changes.entries, foe, names[foe]) : null;
    if (hot && banner) main = fmt(UK.hotseatBanner, { name: names[me] });
    else if (told) main = told;
    else main = doable(v.tasks, v.camps[me].home).length ? UK.pickHintReady : v.flipsLeft > 0 && v.deckLeft > 0 ? UK.pickHintLook : UK.pickHint;
  } else {
    const mineShowing = play ? play.actor === play.you : justSaid;
    main = mineShowing && said && justSaid ? said.text : mineShowing && play ? UK.pickHint : waiting;
  }

  const looks = cardLooks(v.row, sel, preview, changes?.fresh ?? [], v.deckLeft > 0);
  const e = play?.entry;
  const bumpRole = (seat: number): Role | null => {
    if (e?.k === 'call' && e.seat === seat) return e.role;
    if (e?.k === 'lure' && e.seat === seat) return roleOf(e.card);
    return null;
  };
  const crew = new Set<Role>((preview?.crew ?? []).map((c) => roleOf(c)!));
  const tight = vp.h < 600;

  return (
    <main className={'screen game' + (tight ? ' tight' : '')} data-testid="game-screen" style={{ height: L.H, width: L.W }}>
      <TopBar v={v} names={names} mode={snap.mode} actor={play ? play.actor : v.turn} onScore={() => setSheet('score')} />
      <div className={'g-sun' + (e?.k === 'last' ? ' sunset' : '')} data-testid="sun-bar" role="img"
        aria-label={fmt(UK.sunAria, { cards: plural(v.deckLeft, NOUNS.card) })}>
        <SunBar progress={1 - v.deckLeft / v.deckTotal} left={v.deckLeft} width={L.W} last={v.lastRound ? (v.turn === me && !play && !hot ? UK.sunLastYou : UK.sunLast) : false} />
      </div>
      <div className={passes % 2 ? 'g-swap-a' : passes ? 'g-swap-b' : undefined}>
        <OppStrip camp={v.camps[foe]} name={names[foe]} bump={bumpRole(foe)} onOpen={() => setSheet('opp')} />
      </div>
      <Tasks v={v} preview={preview} chosen={sel?.task ?? null} width={L.jobW} height={L.jobH} opening={e?.k === 'open' ? e.slot : null} showing={play !== null} onTap={pickTask} />
      <div className="g-spring" />
      <Row row={v.row} looks={looks} cardW={L.cardW} cardH={L.cardH} dim={!acting && v.turn !== me} landing={landingOf(play)}
        onTap={pickCard} />
      <div className="g-spring" />
      <div className={passes % 2 ? 'g-swap-a' : passes ? 'g-swap-b' : undefined}>
        {sel?.kind === 'lure'
          ? <LurePanel theirs={v.camps[foe].home} chosen={sel.role} onTap={pickGuest} />
          : <MyHome home={v.camps[me].home} row={v.row} crew={crew} width={L.cellW} bump={bumpRole(me)} onTap={pickRole} onLong={(r) => setSheet('craft', r)} />}
      </div>
      <div className="g-hint" data-testid="hint-line" aria-live="polite" style={{ height: L.hintH }}>
        <div>
          <p>{main}</p>
          {note ? <p className="g-note">{note}</p> : null}
        </div>
      </div>
      <ActionBar v={v} sel={sel} preview={preview} acting={acting} busy={sent || down} onFlip={look} onUndo={undoPick} onConfirm={confirmPick}
        onHome={() => { markRead(); setSheet('home'); }} onLog={() => { markRead(); setSheet('log'); }} onHelp={() => openShell('howto')} />
      <GameSheets v={v} names={names} sheet={sheet} arg={sheetArg} onClose={() => setSheet(null)} />
    </main>
  );
}
