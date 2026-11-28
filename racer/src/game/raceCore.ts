// Shared per-race machinery for the solo and co-op controllers: input, one tick, event fan-out to audio, haptics
// and banners, the HUD model and the engine sound. Everything on the tick path is allocation free.
import { audio as realAudio, type AudioManager, type SfxName } from '../audio';
import { getCar } from '../content';
import { computeOutcome, newUnlocks } from '../content';
import { botInput } from '../ai';
import { finalDashLeftMs, stepRace } from '../engine';
import type { InputManager } from '../input';
import { releaseWakeLock, requestWakeLock, vibrate } from '../platform';
import type { Renderer } from '../render';
import { carOnScreen } from '../render/bubbles';
import { REACTION_SHOW_MS, reactionEmoji } from '../shared/reactions';
import { FIELD_SIZE } from '../shared/constants';
import { useGame } from '../state';
import { mergeOutcome } from '../state/profile';
import {
  CarFlag,
  type FinalRow,
  type HudModel,
  type InputFrame,
  type RaceEvent,
  type RaceOutcome,
  type RaceState,
} from '../shared/types';
import { runtime } from './runtime';

export function createHudModel(): HudModel {
  return {
    place: FIELD_SIZE,
    field: FIELD_SIZE,
    lap: 1,
    laps: 3,
    speedKmh: 0,
    meter: 25,
    boosting: false,
    drafting: false,
    timeMs: 0,
    countdown: -1,
    progress: new Float32Array(FIELD_SIZE),
    kinds: new Uint8Array(FIELD_SIZE),
    partner: null,
    banner: '',
    wrongWayOrOffroad: false,
    chipNote: '',
  };
}

export interface CoreEnv {
  input: InputManager;
  renderer: Renderer;
  hud: HudModel;
  audio?: AudioManager;
}

const FINAL_LAP_MS = 2500;
const GO_FLASH_MS = 800;
const NEUTRAL_BRAKE = 0.17;

export class RaceCore {
  readonly frame: InputFrame = { steer: 0, throttle: 0, brake: 0, boost: false };
  readonly localSlot: number;
  readonly partnerSlot: number;
  private readonly audio: AudioManager;
  private readonly topSpeed: number;
  private neutral = false;
  private prevV = 0;
  private finalLapUntil = -1;
  private dashSecs = -1;
  private dashText = '';
  private partnerAlpha = 1;
  private engineOn = false;
  private noteText = '';
  private noteUntil = -1;
  private notePending = false;
  private readonly onEvent = (e: RaceEvent): void => this.handle(e);
  partnerName = '';
  /** Co-op: the grid is shown but the room is still loading. */
  loading = false;
  partnerLink: 'ok' | 'weak' | 'lost' = 'ok';

  constructor(
    readonly race: RaceState,
    readonly env: CoreEnv,
    readonly coop: boolean,
    partnerSlot: number,
  ) {
    this.audio = env.audio ?? realAudio;
    this.localSlot = race.cfg.localSlot;
    this.partnerSlot = partnerSlot;
    const me = race.cars[this.localSlot];
    this.topSpeed = getCar(me.carId).topSpeed;
    const hud = env.hud;
    hud.field = FIELD_SIZE;
    hud.laps = race.laps;
    hud.banner = '';
    hud.partner = null;
    for (let i = 0; i < FIELD_SIZE; i++) {
      hud.kinds[i] = i === this.localSlot ? 1 : race.cars[i].isPartner ? 2 : 0;
      hud.progress[i] = 0;
    }
    if (partnerSlot >= 0) this.partnerName = race.cars[partnerSlot].name;
  }

  /** Called once when the grid is shown. */
  begin(): void {
    const me = this.race.cars[this.localSlot];
    this.audio.startEngine(me.carId);
    this.engineOn = true;
    this.audio.playMusic(this.race.trackDef.region);
    requestWakeLock();
  }

  setNeutral(on: boolean): void {
    this.neutral = on;
  }

  /** Fill `frame` from the autopilot, the debug override or the real input. */
  readInput(): void {
    const f = this.frame;
    if (this.neutral) {
      f.steer = 0;
      f.throttle = 0;
      f.brake = NEUTRAL_BRAKE;
      f.boost = false;
      return;
    }
    const rt = runtime;
    if (rt.autopilot.on) {
      botInput(this.race, this.localSlot, rt.autopilot.skill, f);
      return;
    }
    this.env.input.read(f);
    const o = rt.inputOverride;
    if (o) {
      if (o.steer !== undefined) f.steer = o.steer;
      if (o.throttle !== undefined) f.throttle = o.throttle;
      if (o.brake !== undefined) f.brake = o.brake;
      if (o.boost !== undefined) f.boost = o.boost;
    }
  }

  /** One engine step with the current `frame`, then fan the events out. */
  step(): void {
    const me = this.race.cars[this.localSlot];
    this.prevV = me.v;
    stepRace(this.race, this.frame);
    this.race.events.drain(this.onEvent);
  }

  private sfx(name: SfxName, intensity?: number): void {
    if (runtime.timeScale > 1) return; // debug fast-forward stays quiet
    this.audio.playSfx(name, intensity);
  }

  private buzz(ms: number): void {
    if (runtime.timeScale > 1) return;
    if (useGame.getState().settings.haptics) vibrate(ms);
  }

  private handle(e: RaceEvent): void {
    const mine = e.slot === this.localSlot;
    switch (e.type) {
      case 'countdown':
        this.sfx('count', e.value === 1 ? 1.15 : 1);
        break;
      case 'go':
        this.sfx('go');
        break;
      case 'orb':
        if (mine) this.sfx('orb', 0.75 + 0.12 * (e.value % 6));
        break;
      case 'prism':
        if (mine) this.sfx('prism');
        break;
      case 'boost':
        if (mine) {
          this.sfx('boost');
          this.buzz(15);
        }
        break;
      case 'bump':
        if (mine) {
          const me = this.race.cars[this.localSlot];
          const dv = this.prevV - me.v;
          this.sfx('bump', Math.min(1.5, Math.max(0.1, dv / 12)));
          this.buzz(15);
        }
        break;
      case 'pass':
        if (e.value === 1) this.sfx('pass');
        break;
      case 'lap':
        if (mine) this.sfx('lap');
        break;
      case 'finalLap':
        if (mine) {
          this.finalLapUntil = this.race.timeMs + FINAL_LAP_MS;
          this.audio.playMusic('finalLap');
        }
        break;
      case 'finish':
        if (mine) {
          this.sfx('finish');
          if (this.engineOn) {
            this.audio.stopEngine();
            this.engineOn = false;
          }
        }
        break;
      case 'glowLink':
        this.sfx('link');
        break;
      case 'partnerFinish':
        useGame.getState().showToast(`${this.partnerName || 'Partner'} finished`);
        break;
      default:
        break;
    }
  }

  /** A co-op reaction: a bubble above the sender's car, or a chip banner when the partner is off screen. */
  onReaction(from: 'partner' | 'me', kind: number): void {
    const slot = from === 'me' ? this.localSlot : this.partnerSlot;
    if (slot < 0) return;
    this.env.renderer.showBubble(slot, kind);
    if (from === 'partner' && !carOnScreen(this.race, slot)) {
      this.noteText = `${this.partnerName || 'Partner'} ${reactionEmoji(kind)}`;
      this.notePending = true;
    }
  }

  /** Per rendered frame: HUD model, engine sound, renderer. */
  render(alpha: number, nowMs: number): void {
    if (this.notePending) {
      this.notePending = false;
      this.noteUntil = nowMs + REACTION_SHOW_MS;
    }
    this.env.hud.chipNote = nowMs < this.noteUntil ? this.noteText : '';
    this.updateHud();
    const me = this.race.cars[this.localSlot];
    if (this.engineOn) {
      this.audio.updateEngine(
        Math.min(1.2, me.v / this.topSpeed),
        this.frame.throttle,
        (me.flags & CarFlag.Boosting) !== 0,
        (me.flags & CarFlag.Offroad) !== 0,
      );
    }
    if (this.partnerSlot >= 0) {
      const a = this.partnerLink === 'weak' ? 0.5 : 1;
      if (a !== this.partnerAlpha) {
        this.partnerAlpha = a;
        this.env.renderer.setCarAlpha(this.partnerSlot, a);
      }
    }
    this.env.renderer.draw(this.race, alpha, nowMs, useGame.getState().settings.reducedMotion);
    runtime.drawCalls = this.env.renderer.stats().drawCalls;
  }

  updateHud(): void {
    const race = this.race;
    const m = this.env.hud;
    const me = race.cars[this.localSlot];
    const total = race.laps * race.track.length;
    m.place = me.place;
    m.lap = me.lap;
    m.laps = race.laps;
    m.speedKmh = Math.round(me.v * 3.6);
    m.meter = me.meter;
    m.boosting = (me.flags & CarFlag.Boosting) !== 0;
    m.drafting = (me.flags & CarFlag.Drafting) !== 0;
    m.wrongWayOrOffroad = (me.flags & CarFlag.Offroad) !== 0;
    const t = race.timeMs;
    m.timeMs = me.finishMs >= 0 ? me.finishMs : t > 0 ? t : 0;
    let cd = -1;
    if (t < 0) cd = t < -3000 ? -1 : Math.ceil(-t / 1000);
    else if (t < GO_FLASH_MS && race.phase !== 'done') cd = 0;
    m.countdown = cd;
    for (let i = 0; i < FIELD_SIZE; i++) {
      const c = race.cars[i];
      const p = c.flags & CarFlag.Finished ? 1 : c.s / total;
      m.progress[i] = p < 0 ? 0 : p > 1 ? 1 : p;
    }

    let partnerFinished = false;
    if (this.partnerSlot >= 0) {
      const pc = race.cars[this.partnerSlot];
      partnerFinished = (pc.flags & CarFlag.Finished) !== 0;
      const link = pc.flags & CarFlag.Lost ? 'lost' : this.partnerLink;
      const gap = pc.s - me.s;
      let p = m.partner;
      if (!p) {
        p = { name: this.partnerName, gapM: 0, link: 'ok', finished: false };
        m.partner = p;
      }
      p.gapM = gap;
      p.link = link;
      p.finished = partnerFinished;
    } else m.partner = null;

    // banner
    const localDone = (me.flags & CarFlag.Finished) !== 0;
    let banner = '';
    if (localDone) banner = this.coop && this.partnerSlot >= 0 && !partnerFinished && !(race.cars[this.partnerSlot].flags & CarFlag.Lost) ? 'WAITING FOR PARTNER' : 'FINISH';
    else if (this.coop && race.firstHumanFinishMs >= 0) {
      const secs = Math.ceil(finalDashLeftMs(race) / 1000);
      if (secs !== this.dashSecs) {
        this.dashSecs = secs;
        this.dashText = `FINAL DASH ${secs}`;
      }
      banner = this.dashText;
    } else if (t < this.finalLapUntil) banner = 'FINAL LAP';
    if (this.loading && banner === '') banner = 'GET READY';
    m.banner = banner;
  }

  dispose(): void {
    if (this.engineOn) this.audio.stopEngine();
    this.engineOn = false;
    releaseWakeLock();
    this.env.renderer.setCarAlpha(Math.max(0, this.partnerSlot), 1);
  }
}

export function buildOutcome(
  race: RaceState,
  mode: RaceOutcome['mode'],
  rows: FinalRow[],
  partner: { orbs: number; bestLapMs: number } | null,
): RaceOutcome {
  const me = race.cars[race.cfg.localSlot];
  return computeOutcome({
    trackId: race.cfg.trackId,
    mode,
    rows,
    laps: race.laps,
    orbsPerLap: race.orbsPerLap,
    me: { orbs: me.orbs, bestLapMs: me.bestLapMs },
    partner,
  });
}

/** Merge the outcome into the profile and go to the results screen. */
export function commitRace(outcome: RaceOutcome): void {
  const st = useGame.getState();
  const after = mergeOutcome(st.profile, outcome).results;
  st.commitOutcome(outcome, newUnlocks(st.profile.results, after));
}
