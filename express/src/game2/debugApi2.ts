// `window.__chuh.v2` (PLAN-V2 7.4), installed with `?debug` next to v1's `window.__chuh`. V5 implements everything except the two
// reveal calls: V6 registers them through `registerRevealDebug`.
import { botRound2, DEFAULT_WEIGHTS2, SIM_NOISE, withNoise } from '../ai2';
import { legalActions2, legalSpecials2, scoreBoard, type BoardScore } from '../engine2';
import { audioLog } from '../game/audioHost';
import { currentSession, setFast } from '../game/sessionHost';
import { useUi } from '../game/uiStore';
import type { Session2Snapshot } from '../shared/session';
import type { Action2, DieIndex, Expansions, Intent2 } from '../shared/types2';
import { useGame } from '../state';
import { linkLog, linkRuntime, send2, startSolo2 } from './host2';

export interface RevealDebug {
  reveal(): { step: number; total: number; done: boolean; cat: string | null; running: [number, number] };
  revealSkip(): void;
}

export interface Debug2 extends RevealDebug {
  state(): Session2Snapshot;
  startSolo(o?: { seed?: number; bot?: 'greedy' | 'strong'; expansions?: Expansions }): void;
  fast(on: boolean): void;
  legal(die: DieIndex): Action2[];
  legalSpecials(): Action2[];
  send(intent: Intent2): void;
  playRound(): Promise<void>;
  playToEnd(): Promise<void>;
  /** Extra (not in 7.4): plays until the phase is `sealed` and stops there, so a test can look at the overlay. */
  playToSealed(): Promise<void>;
  score(): BoardScore;
  links(): { slots: [number, number]; played: 'run' | 'highlight' | 'pop' }[];
  vehicles(): { board: 'own' | 'stage'; net: 'rail' | 'road'; mode: 'run' | 'ambient' | 'parked'; x: number; y: number }[];
  audioLog(): { name: string; t: number; far: boolean }[];
  net: { cut(ms: number): void };
}

const noReveal: RevealDebug = {
  reveal: () => ({ step: 0, total: 0, done: false, cat: null, running: [0, 0] }),
  revealSkip: () => undefined,
};
let revealApi: RevealDebug = noReveal;

/** V6 calls this once with the live reveal state; until then `reveal()` answers an idle state. */
export function registerRevealDebug(r: RevealDebug): void { revealApi = r; }

const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
const snap = (): Session2Snapshot | null => useGame.getState().session2;

/** Resolves when `pred` holds for a snapshot (or after `ms`, then anyway, so a stuck game never hangs a test). */
function until(pred: (s: Session2Snapshot) => boolean, ms: number): Promise<boolean> {
  const s = currentSession() as unknown as { get(): Session2Snapshot; subscribe(fn: (x: Session2Snapshot) => void): () => void } | null;
  if (!s) return Promise.resolve(false);
  if (pred(s.get())) return Promise.resolve(true);
  return new Promise((resolve) => {
    const t = setTimeout(() => { off(); resolve(false); }, ms);
    const off = s.subscribe((x) => { if (pred(x)) { clearTimeout(t); off(); resolve(true); } });
  });
}

const mark = (s: Session2Snapshot): string => {
  const g = s.game;
  if (!g) return '';
  const me = g.players[s.seat];
  return `${g.round}:${g.phase}:${me.pending.length}:${me.done}:${me.ready}`;
};

/** Sends one intent as my seat and waits until my part of the state changed. */
async function sendAndWait(intent: Intent2): Promise<void> {
  const before = snap();
  send2(intent);
  if (!before) return;
  const key = mark(before);
  await until((s) => mark(s) !== key || s.lastError !== null, 4000);
}

export function installDebugApi2(): void {
  const api: Debug2 = {
    state: () => snap() as Session2Snapshot,
    startSolo: (o) => { startSolo2(o ?? {}); },
    fast: (on) => { setFast(on); },
    legal: (die) => { const s = snap(); return s?.game ? legalActions2(s.game, s.seat, die) : []; },
    legalSpecials: () => { const s = snap(); return s?.game ? legalSpecials2(s.game, s.seat) : []; },
    send: (intent) => { send2(intent); },
    async playRound() {
      const s = snap();
      if (!s?.game) return;
      // the strong bot (safe on the redacted snapshot game); `ready` in `sealed`, nothing in `over`
      for (const intent of botRound2(s.game, s.seat, 'strong', withNoise(DEFAULT_WEIGHTS2, SIM_NOISE))) await sendAndWait(intent);
      await sleep(0);
    },
    async playToSealed() {
      for (let guard = 0; guard < 400; guard++) {
        const s = snap();
        if (!s?.game || s.game.phase !== 'place') return;
        if (!s.game.players[s.seat].done) { await api.playRound(); continue; }
        const key = mark(s);
        await until((x) => !x.game || x.game.phase !== 'place' || mark(x) !== key, 15000);
      }
    },
    async playToEnd() {
      for (let guard = 0; guard < 500; guard++) {
        const s = snap();
        if (!s?.game || s.game.phase === 'over' || s.status === 'over') return;
        const me = s.game.players[s.seat];
        const mine = (s.game.phase === 'place' && !me.done) || (s.game.phase === 'sealed' && !me.ready);
        if (mine) { await api.playRound(); continue; }
        const key = `${mark(s)}:${s.game.players[s.seat === 0 ? 1 : 0].done}:${s.game.players[s.seat === 0 ? 1 : 0].ready}`;
        await until((x) => !x.game || x.game.phase === 'over' || `${mark(x)}:${x.game.players[x.seat === 0 ? 1 : 0].done}:${x.game.players[x.seat === 0 ? 1 : 0].ready}` !== key, 15000);
      }
    },
    score() {
      const s = snap();
      if (!s?.game) throw new Error('no game');
      return scoreBoard(s.game.layout, s.game.players[s.seat].pieces, s.game.expansions);
    },
    links: () => linkLog().flatMap((l) => (l.slots ? [{ slots: l.slots, played: l.played }] : [])),
    vehicles: () => linkRuntime.vehicles(),
    reveal: () => revealApi.reveal(),
    revealSkip: () => revealApi.revealSkip(),
    audioLog: () => audioLog.map((e) => ({ name: e.name, t: e.t, far: e.far })),
    net: { cut: (ms) => { (currentSession() as { debugCut?(ms: number): void } | null)?.debugCut?.(ms); } },
  };
  const w = window as unknown as { __chuh?: Record<string, unknown> };
  w.__chuh = { ...(w.__chuh ?? {}), v2: api };
  useUi.setState({ debug: true });
}
