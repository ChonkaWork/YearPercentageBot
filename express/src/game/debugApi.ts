// Debug API of PLAN 5.8: `window.__chuh`, installed only with `?debug`.
import { legalActions } from '../engine';
import { mulberry32 } from '../shared/rng';
import type { SessionSnapshot } from '../shared/session';
import type { Action, Intent, PieceKind, Rot, Seat } from '../shared/types';
import { useGame } from '../state';
import { audioLog } from './audioHost';
import { botTurn } from './devBot';
import { director, currentSession, latestSnapshot, runtime, setFast, startSolo } from './sessionHost';
import { useUi } from './uiStore';

export interface DebugApi {
  state(): SessionSnapshot;
  startSolo(o?: { seed?: number; bot?: 'greedy' | 'strong' }): void;
  fast(on: boolean): void;
  legal(die: 0 | 1 | 2 | 3): Action[];
  playRound(): Promise<void>;
  playToEnd(): Promise<void>;
  completions(): { seat: Seat; kind: string; played: 'run' | 'highlight' | 'pop' }[];
  trains(): { board: 'own' | 'opp'; mode: 'run' | 'ambient' | 'parked'; x: number; y: number }[];
  audioLog(): { name: string; t: number; far: boolean }[];
  net: { cut(ms: number): void };
  /** Extra (not in 5.8): sends an intent as my seat; `dev.addPiece` works on the dev session only. */
  send(intent: Intent): void;
  dev: { addPiece(seat: Seat, pc: { kind: PieceKind; cell: number; rot: Rot }): void };
}

const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

/** Resolves when `pred` holds for a snapshot (or after `ms`, then resolves anyway so a stuck game does not hang a test). */
function until(pred: (s: SessionSnapshot) => boolean, ms: number): Promise<boolean> {
  const s = currentSession();
  if (!s) return Promise.resolve(false);
  if (pred(s.get())) return Promise.resolve(true);
  return new Promise((resolve) => {
    const t = setTimeout(() => { off(); resolve(false); }, ms);
    const off = s.subscribe((snap) => {
      if (pred(snap)) { clearTimeout(t); off(); resolve(true); }
    });
  });
}

export function installDebugApi(): void {
  const rng = mulberry32(0xc0ffee);
  const api: DebugApi = {
    state: () => (latestSnapshot() ?? useGame.getState().session) as SessionSnapshot,
    startSolo: (o) => { startSolo(o); },
    fast: (on) => { setFast(on); },
    legal: (die) => {
      const s = latestSnapshot();
      return s?.game ? legalActions(s.game, s.seat, die) : [];
    },
    async playRound() {
      const sess = currentSession();
      const first = sess?.get();
      if (!sess || !first?.game) return;
      const round0 = first.game.round;
      const phase0 = first.game.phase;
      // wait for the phase we can act in
      const seat = first.seat;
      const intents = botTurn(first.game, seat, rng);
      for (const intent of intents) {
        const before = sess.get().game;
        sess.send(intent);
        await until((s) => {
          const g = s.game;
          if (!g || !before) return true;
          return g.round !== before.round || g.phase !== before.phase || g.players[seat].pending.length !== before.players[seat].pending.length
            || g.players[seat].done !== before.players[seat].done || g.players[seat].willowPick !== before.players[seat].willowPick;
        }, 4000);
      }
      void round0; void phase0;
      await sleep(0);
    },
    async playToEnd() {
      for (let guard = 0; guard < 400; guard++) {
        const s = currentSession()?.get();
        if (!s?.game || s.status === 'over' || s.game.phase === 'over') return;
        const g = s.game;
        const me = g.players[s.seat];
        const mine = g.phase === 'willow' ? me.willowPick === null : g.phase === 'place' && !me.done;
        if (mine) { await api.playRound(); continue; }
        // waiting for the other side (the bot): wait until something changes
        const key = `${g.round}:${g.phase}:${g.players[s.seat === 0 ? 1 : 0].done}:${g.players[s.seat === 0 ? 1 : 0].willowPick}`;
        await until((x) => !x.game || x.game.phase === 'over' || `${x.game.round}:${x.game.phase}:${x.game.players[s.seat === 0 ? 1 : 0].done}:${x.game.players[s.seat === 0 ? 1 : 0].willowPick}` !== key, 15000);
      }
    },
    completions: () => director.log.map((l) => ({ ...l })),
    trains: () => runtime.trains(),
    audioLog: () => audioLog.map((e) => ({ name: e.name, t: e.t, far: e.far })),
    net: { cut: (ms) => { currentSession()?.debugCut?.(ms); } },
    send: (intent) => { currentSession()?.send(intent); },
    dev: { addPiece: (seat, pc) => { currentSession()?.devAddPiece?.(seat, pc); } },
  };
  (window as unknown as { __chuh: DebugApi }).__chuh = api;
  useUi.setState({ debug: true });
}
