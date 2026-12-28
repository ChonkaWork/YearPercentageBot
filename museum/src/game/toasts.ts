// The toasts about the game (docs/PLAN.md 8.4), as a hook on the snapshots (game/sessionHost.ts `snapshotHooks`). `toastsFor`
// is pure: the previous and the next snapshot in, the toasts out. Refused intents are toasted by sessionHost.ts, and
// «ніч ще зачинена» and «уже зайнятий» by the setup screen.
import { UK, cardName, fmt, HALL_UK } from '../content/uk.ts';
import { forecast } from '../engine/preview.ts';
import { RULES } from '../content/cards.ts';
import { vibrate } from '../platform/index.ts';
import type { Snapshot } from '../shared/session.ts';
import { other, type GameView, type Level, type NightNo } from '../shared/types.ts';
import { useApp } from '../state/store.ts';
import { snapshotHooks } from './sessionHost.ts';

export interface ToastOut {
  text: string;
  /** About the night: said only after the playback of what led to it is over. */
  late?: boolean;
  /** «Твій хід»: the phone buzzes, and the toast is stale as soon as the turn has passed. */
  turn?: boolean;
  /** «Тут уже небезпечно»: once in a turn. */
  risk?: number;
}

/** A change of night or level this phone has asked for itself: it is not news. */
export type Mine = { night?: NightNo; level?: Level };

const playing = (v: GameView | null): v is GameView => !!v && v.phase === 'play';

export function toastsFor(prev: Snapshot, next: Snapshot, mine: Mine = {}): ToastOut[] {
  const out: ToastOut[] = [];
  const a = prev.view;
  const b = next.view;
  if (next.status !== 'game' || !b) return out;
  const me = b.you;
  const mateName = next.names[other(me)] ?? '';
  const online = next.mode === 'online';

  // the partner's connection (only while my own link is fine)
  if (online && prev.status === 'game' && prev.link === 'online' && next.link === 'online') {
    if (prev.connected[other(me)] && !next.connected[other(me)]) out.push({ text: fmt(UK.partnerAway, { name: mateName }) });
    if (!prev.connected[other(me)] && next.connected[other(me)]) out.push({ text: fmt(UK.partnerBack, { name: mateName }) });
  }

  // the partner changed the night or the level after I was ready
  if (online && a && a.phase === 'setup' && b.phase === 'setup' && a.setup.ready[me] && !b.setup.ready[me]) {
    const night = a.setup.night !== b.setup.night && mine.night !== b.setup.night;
    const level = a.setup.level !== b.setup.level && mine.level !== b.setup.level;
    if (night || level) out.push({ text: fmt(UK.setupChanged, { name: mateName }) });
  }

  // the rest happens at the table. A view that is not a continuation of the last one (a reload, a new night) says nothing
  // about what has happened, only whose turn it is.
  if (!playing(b) || !a || a.game !== b.game || b.seq < a.seq) return out;
  const hot = next.mode === 'hotseat';
  const fresh = b.log.filter((e) => e.seq > a.seq);
  for (const e of fresh) {
    if (e.k === 'toss' && !hot && e.seat === me) out.push({ text: fmt(UK.toastTossed, { name: mateName, card: cardName(e.card.c) }), late: true });
    else if (e.k === 'late' && !a.events.late) out.push({ text: UK.toastLate, late: true });
    else if (e.k === 'dawn' && e.turn === RULES.dawn) out.push({ text: UK.toastDawn, late: true });
  }
  // «my turn begins»: a log entry of this turn, so that one phone that looks from another seat is not told
  if (!hot && b.yourTurn && fresh.some((e) => e.k === 'turn' && e.seat === me)) out.push({ text: UK.toastYourTurn, late: true, turn: true });

  if (b.yourTurn) {
    const risk = forecast(b);
    const before = playing(a) && a.yourTurn && a.turnNo === b.turnNo ? forecast(a).risk : 0;
    if (risk.risk > 0 && before === 0 && risk.hall) out.push({ text: fmt(UK.toastRisk, { hall: HALL_UK[risk.hall].name }), late: true, risk: b.turnNo });
  }
  return out;
}

let mine: Mine = {};
/** The setup screen says what it is about to change. */
export function noteMySetupChange(m: Mine): void { mine = { ...mine, ...m }; }

let waiting: ToastOut[] = [];
let unsubscribe: (() => void) | null = null;
let scheduled = false;
let riskTurn = '';

/** Says what is waiting, unless a playback is on the screen: then as soon as it is over. */
function flush(): void {
  scheduled = false;
  if (waiting.length === 0) return;
  const st = useApp.getState();
  if (st.queue.length > 0) {
    unsubscribe ??= useApp.subscribe((s) => {
      if (s.queue.length > 0) return;
      unsubscribe?.();
      unsubscribe = null;
      flush();
    });
    return;
  }
  const view = st.snap.view;
  const texts = waiting;
  waiting = [];
  // the end of the night is told by the result, not by toasts
  if (!view || view.phase !== 'play') return;
  for (const t of texts) {
    if (t.turn && !view.yourTurn) continue;
    st.pushToast(t.text);
    if (t.turn) vibrate(30);
  }
}

function onSnapshot(prev: Snapshot, next: Snapshot): void {
  const v = next.view;
  const phase = v?.phase;
  if (v && (phase === 'won' || phase === 'lost') && prev.view?.phase !== phase) {
    waiting = [];
    useApp.getState().clearToasts();
    return;
  }
  // what was said over the setup (a closed night, a change) is stale once the night begins
  if (phase === 'intro' && prev.view?.phase === 'setup') useApp.getState().clearToasts();
  // «Твій хід» is stale once the turn has passed
  if (v && !v.yourTurn && useApp.getState().toasts.some((t) => t.text === UK.toastYourTurn)) {
    useApp.setState((s) => ({ toasts: s.toasts.filter((t) => t.text !== UK.toastYourTurn) }));
  }
  for (const t of toastsFor(prev, next, mine)) {
    if (t.risk !== undefined) {
      const turn = `${v!.game}:${t.risk}`;
      if (riskTurn === turn) continue;
      riskTurn = turn;
    }
    if (t.late) waiting.push(t);
    else useApp.getState().pushToast(t.text);
  }
  // the playback takes the same snapshot in another hook, and the store gets both after this: look once that is done
  if (waiting.length > 0 && !scheduled) { scheduled = true; setTimeout(flush, 0); }
}

export function installToasts(): void {
  if (!snapshotHooks.includes(onSnapshot)) snapshotHooks.push(onSnapshot);
}
