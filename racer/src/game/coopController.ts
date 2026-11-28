// Co-op (session) race controller: the room decides when the race counts and runs; this steps the engine with
// the session hooks around every tick. No pause: the menu only neutralises the local car.
import { forceFinish } from '../engine';
import type { CoopSession, RaceStartInfo } from '../net';
import { useGame } from '../state';
import type { RaceState } from '../shared/types';
import { CarKind } from '../shared/types';
import { RaceCore, buildOutcome, commitRace, type CoreEnv } from './raceCore';
import type { RaceController } from './runtime';

export interface CoopEnv extends CoreEnv {
  session: CoopSession;
  now(): number;
}

export class CoopController implements RaceController {
  readonly mode = 'coop' as const;
  readonly core: RaceCore;
  private menu = false;
  private suspended = false;
  private over = false;
  private disposed = false;
  private split = false;
  private readonly un: (() => void)[] = [];

  constructor(
    readonly race: RaceState,
    private readonly info: RaceStartInfo,
    private readonly env: CoopEnv,
  ) {
    this.core = new RaceCore(race, env, true, info.partnerSlot);
    this.core.begin();
    const s = env.session;
    this.un.push(
      s.onSplit((reason) => {
        this.split = true;
        this.core.partnerLink = 'lost';
        useGame
          .getState()
          .showToast(reason === 'host-lost' ? 'Host disconnected - finishing solo' : 'Partner disconnected - finishing solo');
      }),
    );
    this.un.push(s.onReaction((from, kind) => this.core.onReaction(from, kind)));
    this.un.push(
      s.onResults((res) => {
        if (this.over) return;
        this.over = true;
        const split = res.partner === null && this.info.partnerSlot >= 0;
        const mode = this.info.partnerSlot < 0 ? 'solo' : split || this.split ? 'coop-split' : 'coop';
        commitRace(buildOutcome(this.race, mode, res.rows, mode === 'coop' ? res.partner : null));
      }),
    );
  }

  get ended(): boolean {
    return this.over;
  }

  /** The room left the race (host aborted the load, we left, ...): go back to the lobby screen. */
  private abandon(): void {
    if (this.over) return;
    this.over = true;
    const inRoom = this.env.session.view().room !== null;
    useGame.getState().nav(inRoom ? 'room' : 'multiplayer');
  }

  tick(): void {
    if (this.over) return;
    const session = this.env.session;
    const view = session.view();
    const room = view.room;
    if (!room) return this.abandon();
    const phase = room.phase;
    const now = this.env.now();
    this.core.loading = phase === 'load';
    if (phase === 'count' || phase === 'race') {
      const core = this.core;
      core.setNeutral(this.menu || this.suspended);
      core.partnerLink = this.split ? 'lost' : (room.partner?.link ?? 'ok');
      core.readInput();
      session.preTick(this.race, now);
      core.step();
      session.postTick(this.race, now);
    } else if (phase === 'lobby' || phase === 'spectate') {
      this.abandon();
    }
    // 'load': the grid stays frozen until both sides have loaded
  }

  render(alpha: number, nowMs: number): void {
    this.core.render(alpha, nowMs);
  }

  setMenu(open: boolean): void {
    this.menu = open;
  }
  setSuspended(on: boolean): void {
    this.suspended = on;
  }
  menuOpen(): boolean {
    return this.menu;
  }

  finishNow(place = 1): void {
    if (this.over || this.disposed) return;
    const race = this.race;
    const me = race.cars[race.cfg.localSlot];
    if (me.kind !== CarKind.Human) return;
    void place;
    forceFinish(race, race.cfg.localSlot, race.timeMs > 0 ? Math.max(race.timeMs, 1000) : 60000);
  }

  dispose(): void {
    this.disposed = true;
    for (const u of this.un) u();
    this.un.length = 0;
    this.core.dispose();
  }
}
