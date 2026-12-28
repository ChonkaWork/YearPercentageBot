// The taps on the table: `game/choose.ts` says what each one means, this file does it (docs/PLAN.md 5).
import { UK } from '../../content/uk.ts';
import * as choose from '../../game/choose.ts';
import type { Deed } from '../../game/choose.ts';
import { debugHooks } from '../../game/debugApi.ts';
import { send } from '../../game/sessionHost.ts';
import { vibrate } from '../../platform/haptics.ts';
import type { GameView, Hall, Seat, Spot } from '../../shared/types.ts';
import { useApp, type AppState, type TableSheet } from '../../state/store.ts';
import type { Names } from '../../content/uk.ts';
import { blocking, drawnView, sayWhy, settle } from './playbackControl.ts';

const st = (): AppState => useApp.getState();
const namesOf = (s: AppState): Names => [s.snap.names[0] ?? '', s.snap.names[1] ?? ''];
/** What stands at a place, to notice that a tap was meant for something that has just gone. */
const whoIs = (v: GameView | null, at: Spot): string | null => (!v ? null : at === 'roam' ? v.roam?.id ?? null : v.halls[at].awake?.id ?? null);

function perform(d: Deed): void {
  useApp.setState({ note: null });
  switch (d.k) {
    case 'send': useApp.setState({ chosen: null, warned: false }); send(d.intent, d.as); break;
    case 'choose': useApp.setState({ chosen: d.chosen, warned: false }); break;
    case 'sheet': useApp.setState({ sheet: d.sheet, warned: false }); break;
    case 'say': vibrate(15); sayWhy(d.text); break;
    case 'warn': vibrate(15); useApp.setState({ warned: true, chosen: null }); break;
  }
}
/** Asks `choose.ts` about the newest view, once nothing stands in the way. `same` = is what was tapped still there? */
function act(what: (v: GameView, s: AppState) => Deed, same?: (v: GameView | null) => unknown): void {
  let s = st();
  if (!s.snap.view) return;
  if (s.snap.link === 'reconnecting') { sayWhy(UK.reconnecting); return; }
  if (blocking(s)) { vibrate(15); sayWhy(UK.why.wait); return; }
  const was = same?.(drawnView(s));
  if (s.snap.view.yourTurn) settle();
  s = st();
  const v = s.snap.view;
  if (!v || v.phase !== 'play' || (same && same(v) !== was)) return;
  perform(what(v, s));
}

export const tap = {
  card: (u: number): void => act((v, s) => choose.tapCard(v, s.chosen, u)),
  mateCard: (u: number): void => act((v, s) => choose.tapMateCard(v, s.chosen, u)),
  half: (pick: 0 | 1): void => act((v, s) => choose.tapHalf(v, s.chosen, pick)),
  hall: (hall: Hall): void => {
    const s = st();
    // the sheet of a hall may be opened at any time
    if (blocking(s)) openSheet({ k: 'hall', hall }); else act((v, x) => choose.tapHall(v, x.chosen, hall));
  },
  exhibit: (at: Spot): void => act((v, s) => choose.tapExhibit(v, s.chosen, at), (v) => whoIs(v, at)),
  take: (at: Spot): void => act((v) => choose.tapTake(v, at), (v) => whoIs(v, at)),
  store: (slot: number): void => act((v, s) => choose.tapStore(v, s.chosen, slot), (v) => v?.store.open[slot]?.u),
  playAll: (): void => act((v, s) => choose.tapPlayAll(v, namesOf(s))),
  buy: (): void => act((v, s) => choose.tapBuy(v, s.chosen)),
  toss: (): void => act((v, s) => choose.tapToss(v, s.chosen)),
  end: (): void => act((v, s) => choose.tapEnd(v, s.warned, namesOf(s))),
  cancel: (): void => { useApp.setState({ chosen: null, warned: false, note: null }); },
  /** Somewhere on the floor: nothing is chosen any more. */
  floor: (): void => { const s = st(); if (s.chosen || s.warned) tap.cancel(); },
};

/** The sheets only look; the playback waits behind them. */
export function openSheet(sheet: TableSheet): void { useApp.setState({ sheet, warned: false, note: null }); }
export const openPerson = (seat: Seat): void => openSheet({ k: 'person', seat });
export function closeSheet(): void {
  const s = st();
  useApp.setState({ sheet: null, ...(s.sheet?.k === 'mateHand' ? { chosen: null } : {}) });
}

debugHooks.ui.choose = (what) => {
  const m = /^(card|store)-(\d+)$/.exec(what ?? '');
  tap.cancel();
  if (m?.[1] === 'card') tap.card(Number(m[2]));
  if (m?.[1] === 'store') tap.store(Number(m[2]));
};
