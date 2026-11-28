// Public session types (WS0, unchanged) and the real CoopSession state machine (PLAN 3.3-3.9).
// The session never imports the engine: everything it needs comes in through SessionDeps. Time only via
// transport.now() or the nowMs arguments. Presence only: no messages are ever sent.
import { CAR_IDS, SIM_HZ, TRACK_IDS } from '../shared/constants';
import type { CarId, FinalRow, RaceEntry, RaceState, TrackId } from '../shared/types';
import { CountdownClock, GO_TICK, tickForRaceTime } from './clock';
import { RemoteInterp } from './interp';
import {
  CODE_RE,
  MAX_SPEED,
  ROOM_CODE_ALPHABET,
  clampMotion,
  encodeLobbyAd,
  encodeRoomPresence,
  isVersionMismatch,
  parseLobbyAd,
  parseRoomPresence,
  type AiCar,
  type CarPacket,
  type HostGame,
  type HostPhase,
  type RaceResult,
  type RoomPeerMsg,
  type RoomPresenceInput,
  REACTION_KINDS,
} from './protocol';
import type { NetPeer, NetRoom, NetTransport, Unsub } from './transport';

export interface SessionIdentity {
  nick: string;
  paint: number;
  carId: CarId;
  progMask: number;
}
export type RoomPhase = 'lobby' | 'load' | 'count' | 'race' | 'results' | 'spectate';
export interface SessionView {
  status: 'unavailable' | 'idle' | 'joining' | 'in-room';
  transport: 'lan' | 'room' | 'local' | 'memory' | 'none';
  connected: boolean;
  openGames: { code: string; nick: string; paint: number; trackIndex: number }[];
  error: string | null; // last user-facing error, cleared on next action
  room: null | {
    code: string;
    role: 'host' | 'guest';
    phase: RoomPhase;
    raceId: number;
    trackIndex: number;
    meReady: boolean;
    canStart: boolean;
    partner: null | {
      nick: string;
      paint: number;
      carIndex: number;
      ready: boolean;
      progMask: number;
      suggest: number;
      link: 'ok' | 'weak' | 'lost';
    };
    duel: [me: number, partner: number];
    notice: string | null;
  };
}
export interface RaceStartInfo {
  raceId: number;
  trackId: TrackId;
  seed: number;
  entries: RaceEntry[];
  localSlot: number;
  partnerSlot: number;
  isHost: boolean;
}
export interface CoopSession {
  view(): SessionView;
  subscribe(cb: () => void): Unsub; // view() returns the same object until something changes (useSyncExternalStore friendly)
  setIdentity(me: SessionIdentity): void;
  create(): Promise<void>;
  join(code: string): Promise<void>;
  leave(): void;
  setReady(ready: boolean): void;
  suggestTrack(index: number): void;
  selectTrack(index: number): void;
  start(): void;
  continueToLobby(): void; // host only, no-ops for the guest
  // race binding, called by game/coopController
  onRaceStart(cb: (info: RaceStartInfo) => void): Unsub;
  raceLoaded(raceId: number): void; // guest: sets ack; host: marks own load
  preTick(race: RaceState, nowMs: number): void; // writes Remote cars, drives the guest countdown clock, detects split, applies remote finishes
  postTick(race: RaceState, nowMs: number): void; // publishes k (+ ai for the host) every 4th tick, fin when finished
  onSplit(cb: (reason: 'partner-lost' | 'host-lost') => void): Unsub;
  onResults(cb: (res: { rows: FinalRow[]; partner: { orbs: number; bestLapMs: number } | null }) => void): Unsub;
  update(nowMs: number): void; // call at >= 4 Hz outside races (timers: promotion, join timeouts)
  /** Horn (0) or reaction (1..4). False when ignored: not in a room, bad kind, or sent less than REACTION_GAP_MS ago. Echoed to onReaction as 'me'. */
  sendReaction(kind: number): boolean;
  /** Fires once per new partner `rx.seq` ('partner') and for every accepted local send ('me'). */
  onReaction(cb: (from: 'partner' | 'me', kind: number) => void): Unsub;
  dispose(): void;
}
export const REACTION_GAP_MS = 1200;

/** Engine and ai functions the session needs; injected so `net` never imports them. */
export interface SessionDeps {
  setRemoteCar(race: RaceState, slot: number, s: number, x: number, v: number, flags: number, meter: number): void;
  forceFinish(race: RaceState, slot: number, timeMs: number): void;
  dropCar(race: RaceState, slot: number): void;
  adoptCars(race: RaceState, slots: number[]): void;
  finalRows(race: RaceState): FinalRow[];
  buildEntries(opts: {
    trackId: TrackId;
    seed: number;
    mode: 'solo' | 'coop';
    humans: { carId: CarId; paint: number; name: string; isLocal: boolean }[];
    raceId: number;
    localIsHost: boolean;
  }): { entries: RaceEntry[]; localSlot: number; partnerSlot: number };
}


const noop = (): void => {};
const noopUnsub: Unsub = noop;

function unavailableSession(): CoopSession {
  const view: SessionView = {
    status: 'unavailable',
    transport: 'none',
    connected: false,
    openGames: [],
    error: null,
    room: null,
  };
  return {
    view: () => view,
    subscribe: () => noopUnsub,
    setIdentity: noop,
    create: () => Promise.resolve(),
    join: () => Promise.resolve(),
    leave: noop,
    setReady: noop,
    suggestTrack: noop,
    selectTrack: noop,
    start: noop,
    continueToLobby: noop,
    onRaceStart: () => noopUnsub,
    raceLoaded: noop,
    preTick: noop,
    postTick: noop,
    onSplit: () => noopUnsub,
    onResults: () => noopUnsub,
    update: noop,
    sendReaction: () => false,
    onReaction: () => noopUnsub,
    dispose: noop,
  };
}

// ---- tuning (3.3-3.9) ----
const CREATE_WINDOW_MS = 1500;
const JOIN_HOST_WAIT_MS = 4000;
const FULL_WAIT_MS = 2500;
const LOAD_TIMEOUT_MS = 6000;
const PROMOTE_MS = 3000;
const WEAK_MS = 1500;
const LOST_MS = 5000;
const RESULTS_WAIT_MS = 10000;
const FINISH_DIST_TOL = 80;
const SEND_EVERY = 4;
const MAX_CREATE_ATTEMPTS = 3;

export const MSG_VERSION = 'Your partner has a different game version - both reload';
export const MSG_SPLIT = 'Partner disconnected - finishing solo';

const PHASE_RANK: Record<string, number> = { lobby: 0, load: 1, count: 2, race: 3, results: 4 };

// ---- pure helpers (exported for tests) ----

export interface DuelSide {
  timeMs: number;
  orbs: number;
  bestLapMs: number;
}
/** Duel layer of 1.9: ahead +3, more orbs +1, faster best lap +1; nothing unless both finished. */
export function duelPoints(a: DuelSide, b: DuelSide): [number, number] {
  if (a.timeMs < 0 || b.timeMs < 0) return [0, 0];
  let pa = 0;
  let pb = 0;
  if (a.timeMs < b.timeMs) pa += 3;
  else if (b.timeMs < a.timeMs) pb += 3;
  if (a.orbs > b.orbs) pa += 1;
  else if (b.orbs > a.orbs) pb += 1;
  if (a.bestLapMs > 0 && b.bestLapMs > 0) {
    if (a.bestLapMs < b.bestLapMs) pa += 1;
    else if (b.bestLapMs < a.bestLapMs) pb += 1;
  }
  return [pa, pb];
}

/** 3.8: rows from the host's `res.o`, names and cars from the local roster; own time wins on a >100 ms disagreement. */
export function buildGuestRows(res: RaceResult, localRows: FinalRow[], ownSlot: number, ownFinishMs: number): FinalRow[] {
  const bySlot = new Map<number, FinalRow>();
  for (const r of localRows) bySlot.set(r.slot, r);
  let rows: FinalRow[] = [];
  for (let i = 0; i < res.o.length; i++) {
    const base = bySlot.get(res.o[i][0]);
    if (!base) return localRows.slice();
    rows.push({ ...base, timeMs: res.o[i][1], place: i + 1 });
  }
  const own = rows.find((r) => r.slot === ownSlot);
  if (own && ownFinishMs >= 0 && Math.abs(own.timeMs - ownFinishMs) > 100) {
    own.timeMs = ownFinishMs;
    const finished = rows.filter((r) => r.timeMs >= 0);
    const running = rows.filter((r) => r.timeMs < 0);
    finished.sort((a, b) => a.timeMs - b.timeMs);
    rows = [...finished, ...running];
    rows.forEach((r, i) => (r.place = i + 1));
  }
  return rows;
}

function randomUint32(): number {
  const c = (globalThis as { crypto?: Crypto }).crypto;
  if (c && typeof c.getRandomValues === 'function') {
    const a = new Uint32Array(1);
    c.getRandomValues(a);
    return a[0] >>> 0;
  }
  return Math.floor(Math.random() * 4294967296) >>> 0;
}

export function generateRoomCode(): string {
  let code = '';
  const c = (globalThis as { crypto?: Crypto }).crypto;
  for (let tries = 0; code.length < 4 && tries < 8; tries++) {
    const bytes = new Uint8Array(16);
    if (c && typeof c.getRandomValues === 'function') c.getRandomValues(bytes);
    else for (let i = 0; i < 16; i++) bytes[i] = Math.floor(Math.random() * 256);
    for (let i = 0; i < 16 && code.length < 4; i++) if (bytes[i] < 248) code += ROOM_CODE_ALPHABET[bytes[i] % 31];
  }
  while (code.length < 4) code += ROOM_CODE_ALPHABET[Math.floor(Math.random() * 31)];
  return code;
}

export function normalizeCode(raw: string): string {
  return String(raw).replace(/\s+/g, '').toLowerCase();
}

// ---- internals ----

interface Parsed {
  peer: string;
  ref: object;
  msg: RoomPeerMsg | null;
  mismatch: boolean;
}
interface JoinOp {
  kind: 'create' | 'join';
  code: string;
  attempt: number;
  stage: 'joining' | 'window' | 'wait-host' | 'wait-admit';
  deadline: number;
  resolve: () => void;
}
interface RaceCtx {
  id: number;
  info: RaceStartInfo;
  partnerPeer: string | null;
  aiSlots: number[];
  race: RaceState | null;
  loadedOwn: boolean;
  countAt: number | null;
  lastKAt: number;
  link: 'ok' | 'weak' | 'lost';
  split: boolean;
  partnerSolo: boolean;
  pInterp: RemoteInterp;
  aiInterp: RemoteInterp[];
  lastRef: object | null;
  lastT: number;
  lastS: number | null;
  lastRecvAt: number | null;
  aiLastS: (number | null)[];
  pMeter: number;
  pOrbs: number;
  pBest: number;
  partnerFinMs: number | null;
  finApplied: boolean;
  finPublished: boolean;
  clock: CountdownClock;
  clockDone: boolean;
  postCount: number;
  localDone: boolean;
  localDoneAt: number;
  resultsFired: boolean;
}

/** `a` ranks above `b` when it has the higher epoch, or the same epoch and the smaller peer label. */
function outranks(ae: number, ap: string, be: number, bp: string): boolean {
  return ae > be || (ae === be && ap < bp);
}
function bestHost(list: Parsed[]): Parsed | null {
  let best: Parsed | null = null;
  for (const o of list) {
    if (!o.msg || o.msg.role !== 'H' || !o.msg.g) continue;
    if (!best || !best.msg || outranks(o.msg.e, o.peer, best.msg.e, best.peer)) best = o;
  }
  return best;
}

class LiveSession implements CoopSession {
  private listeners = new Set<() => void>();
  private startCbs = new Set<(i: RaceStartInfo) => void>();
  private splitCbs = new Set<(r: 'partner-lost' | 'host-lost') => void>();
  private reactionCbs = new Set<(from: 'partner' | 'me', kind: number) => void>();
  private rxSeq = 0;
  private rxSentAt = -1e9;
  private rxSeen = new Map<string, number>();
  private resultCbs = new Set<(r: { rows: FinalRow[]; partner: { orbs: number; bestLapMs: number } | null }) => void>();
  private cur: SessionView;
  private curJson: string;
  private disposed = false;

  private lobbyPeers: readonly NetPeer[];
  private lobbyUn: Unsub[] = [];
  private lobbyPub: string;

  private room: NetRoom | null = null;
  private roomUn: Unsub[] = [];
  private code = '';
  private op: JoinOp | null = null;
  private opSeq = 0;
  private role: 'H' | 'G' = 'H';
  private epoch = 1;
  private phase: RoomPhase = 'lobby';
  private raceId = 0;
  private trk = 0;
  private seed = 0;
  private gp = '';
  private ready = false;
  private sug = -1;
  private ack = 0;
  private duelMe = 0;
  private duelPartner = 0;
  private notice: string | null = null;
  private error: string | null = null;
  private pub = new Map<string, string>();
  private parsed = new Map<string, Parsed>();
  private seenAt = new Map<string, number>();
  private admitted = false;
  private hostMissingSince: number | null = null;
  private spectateId = -1;
  private loadStartedAt = 0;
  private ctx: RaceCtx | null = null;
  private versionMismatch = false;
  private ended = false;
  private lastHostMsg: RoomPeerMsg | null = null;
  private hostPeer: string | null = null;
  private lastPartner: NonNullable<NonNullable<SessionView['room']>['partner']> | null = null;
  private reconciling = false;
  private again = false;

  constructor(
    private t: NetTransport,
    private me: SessionIdentity,
    private deps: SessionDeps | undefined,
  ) {
    this.lobbyPeers = t.lobby.peers();
    this.lobbyPub = JSON.stringify(encodeLobbyAd(null));
    this.lobbyUn.push(
      t.lobby.onPeers((p) => {
        this.lobbyPeers = p;
        this.refresh();
      }),
    );
    this.lobbyUn.push(t.lobby.onConnection(() => this.refresh()));
    this.cur = this.buildView();
    this.curJson = JSON.stringify(this.cur);
    // React hands these to useSyncExternalStore as bare functions
    this.view = this.view.bind(this);
    this.subscribe = this.subscribe.bind(this);
  }

  // ---- view ----

  view(): SessionView {
    return this.cur;
  }
  subscribe(cb: () => void): Unsub {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  }
  private refresh(): void {
    if (this.disposed) return;
    const v = this.buildView();
    const j = JSON.stringify(v);
    if (j === this.curJson) return;
    this.cur = v;
    this.curJson = j;
    for (const cb of [...this.listeners]) cb();
  }

  private selfLabel(): string | null {
    if (!this.room) return null;
    for (const p of this.room.peers()) if (p.self) return p.peer;
    return null;
  }
  private partnerParsed(): Parsed | null {
    if (!this.room) return null;
    if (this.role === 'H') return this.gp ? (this.parsed.get(this.gp) ?? null) : null;
    return this.admitted && this.hostPeer ? (this.parsed.get(this.hostPeer) ?? null) : null;
  }
  private canStartNow(): boolean {
    if (this.role !== 'H' || this.phase !== 'lobby' || this.op || !this.room || !this.deps || this.ended) return false;
    if (!this.gp) return true;
    return this.partnerParsed()?.msg?.rdy === 1;
  }

  private buildView(): SessionView {
    const open: SessionView['openGames'] = [];
    const list: { ad: NonNullable<ReturnType<typeof parseLobbyAd>>; at: number; peer: string }[] = [];
    for (const p of this.lobbyPeers) {
      if (p.self) continue;
      const ad = parseLobbyAd(p.presence);
      if (ad && ad.st === 'open' && ad.code !== this.code) list.push({ ad, at: p.updatedAt, peer: p.peer });
    }
    list.sort((a, b) => b.at - a.at || (a.peer < b.peer ? -1 : 1));
    for (const e of list.slice(0, 8)) open.push({ code: e.ad.code, nick: e.ad.n, paint: e.ad.p, trackIndex: e.ad.trk });
    const inRoom = this.room !== null && this.op === null;
    let room: SessionView['room'] = null;
    if (inRoom) {
      const pp = this.partnerParsed();
      let partner: NonNullable<SessionView['room']>['partner'] = null;
      const inRace = this.ctx !== null && (this.phase === 'count' || this.phase === 'race' || this.ctx.split);
      if (pp?.msg) {
        partner = {
          nick: pp.msg.n,
          paint: pp.msg.p,
          carIndex: pp.msg.c,
          ready: pp.msg.rdy === 1,
          progMask: pp.msg.prog,
          suggest: pp.msg.sug,
          link: inRace && this.ctx ? this.ctx.link : 'ok',
        };
        this.lastPartner = partner;
      } else if (this.ctx?.split && this.lastPartner) {
        partner = { ...this.lastPartner, link: 'lost' }; // the partner left: keep showing who, marked lost
      }
      room = {
        code: this.code,
        role: this.role === 'H' ? 'host' : 'guest',
        phase: this.phase,
        raceId: this.raceId,
        trackIndex: this.trk,
        meReady: this.ready,
        canStart: this.canStartNow(),
        partner,
        duel: [this.duelMe, this.duelPartner],
        notice: this.notice ?? (this.versionMismatch ? MSG_VERSION : null),
      };
    }
    const connected = this.room ? this.room.connected() && !this.ended : this.t.lobby.connected();
    return {
      status: this.op ? 'joining' : this.room ? 'in-room' : 'idle',
      transport: this.t.kind,
      connected,
      openGames: open,
      error: this.error,
      room,
    };
  }

  // ---- publishing (diffed: an unchanged key is never written again) ----

  private publish(input: RoomPresenceInput): void {
    const room = this.room;
    if (!room || this.ended) return;
    const wire = encodeRoomPresence(input);
    const patch: Record<string, unknown> = {};
    let any = false;
    for (const key of Object.keys(wire)) {
      const val = wire[key];
      const prev = this.pub.get(key);
      if (val === null) {
        if (prev === undefined || prev === 'null') continue;
        this.pub.set(key, 'null');
        patch[key] = null;
        any = true;
      } else {
        const j = JSON.stringify(val);
        if (prev === j) continue;
        this.pub.set(key, j);
        patch[key] = val;
        any = true;
      }
    }
    if (any) room.setPresence(patch);
  }
  private identityInput(): RoomPresenceInput {
    return { n: this.me.nick, p: this.me.paint, c: Math.max(0, CAR_IDS.indexOf(this.me.carId)), prog: this.me.progMask };
  }
  private gObj(): HostGame {
    return {
      ph: this.phase === 'spectate' ? 'lobby' : (this.phase as HostPhase),
      id: this.raceId,
      trk: this.trk,
      seed: this.seed,
      gp: this.gp,
      d: [this.duelMe, this.duelPartner],
    };
  }
  private publishG(): void {
    if (this.role === 'H') this.publish({ g: this.gObj() });
  }
  private publishBase(): void {
    this.publish({
      role: this.role,
      e: this.epoch,
      ...this.identityInput(),
      rdy: this.ready ? 1 : 0,
      sug: this.sug,
      ack: this.ack,
      ...(this.role === 'H' ? { g: this.gObj() } : {}),
    });
  }
  private syncAd(): void {
    let ad: Parameters<typeof encodeLobbyAd>[0] = null;
    if (this.room && !this.op && this.role === 'H' && !this.ended) {
      const racing = this.phase === 'load' || this.phase === 'count' || this.phase === 'race';
      ad = {
        n: this.me.nick,
        p: this.me.paint,
        code: this.code,
        st: racing ? 'racing' : this.gp ? 'full' : 'open',
        trk: this.trk,
      };
    }
    const patch = encodeLobbyAd(ad);
    const j = JSON.stringify(patch);
    if (j === this.lobbyPub) return;
    this.lobbyPub = j;
    this.t.lobby.setPresence(patch);
  }

  // ---- public: identity and rooms ----

  setIdentity(me: SessionIdentity): void {
    this.me = me;
    if (this.room) {
      this.publish(this.identityInput());
      this.syncAd();
    }
    this.refresh();
  }

  create(): Promise<void> {
    if (this.disposed) return Promise.resolve();
    this.leaveInternal();
    this.error = null;
    this.notice = null;
    return new Promise<void>((resolve) => {
      this.op = { kind: 'create', code: '', attempt: 0, stage: 'joining', deadline: 0, resolve };
      this.refresh();
      this.beginCreate();
    });
  }

  private beginCreate(): void {
    const op = this.op;
    if (!op) return;
    const seq = ++this.opSeq;
    const code = generateRoomCode();
    op.code = code;
    op.stage = 'joining';
    this.t.join('agr-' + code).then(
      (room) => {
        if (this.disposed || seq !== this.opSeq || this.op !== op) {
          room.leave();
          return;
        }
        this.attachRoom(room, code);
        this.role = 'H';
        this.epoch = 1;
        this.publishBase();
        op.stage = 'window';
        op.deadline = this.t.now() + CREATE_WINDOW_MS;
        this.refresh();
      },
      () => {
        if (seq === this.opSeq && this.op === op) this.finishOp('Could not create a game');
      },
    );
  }

  join(codeRaw: string): Promise<void> {
    if (this.disposed) return Promise.resolve();
    this.leaveInternal();
    this.error = null;
    this.notice = null;
    const code = normalizeCode(codeRaw);
    if (!CODE_RE.test(code)) {
      this.error = 'Enter the 4-character code';
      this.refresh();
      return Promise.resolve();
    }
    return new Promise<void>((resolve) => {
      const op: JoinOp = { kind: 'join', code, attempt: 0, stage: 'joining', deadline: 0, resolve };
      this.op = op;
      this.refresh();
      const seq = ++this.opSeq;
      this.t.join('agr-' + code).then(
        (room) => {
          if (this.disposed || seq !== this.opSeq || this.op !== op) {
            room.leave();
            return;
          }
          this.attachRoom(room, code);
          this.role = 'G';
          this.epoch = 1;
          this.publishBase();
          op.stage = 'wait-host';
          op.deadline = this.t.now() + JOIN_HOST_WAIT_MS;
          this.refresh();
        },
        () => {
          if (seq === this.opSeq && this.op === op) this.finishOp('Could not join that game');
        },
      );
    });
  }

  leave(): void {
    if (this.disposed) return;
    this.leaveInternal();
    this.error = null;
    this.notice = null;
    this.refresh();
  }

  private leaveInternal(): void {
    this.opSeq++;
    const op = this.op;
    this.op = null;
    this.dropRoom();
    if (op) op.resolve();
  }

  private attachRoom(room: NetRoom, code: string): void {
    this.dropRoom();
    this.room = room;
    this.code = code;
    this.ended = false;
    this.roomUn.push(room.onPeers(() => this.reconcile(this.t.now())));
    this.roomUn.push(room.onConnection(() => this.refresh()));
    this.roomUn.push(
      room.onEnded(() => {
        this.ended = true;
        this.notice = 'Connection lost';
        this.refresh();
      }),
    );
  }

  /** Leave the game room and forget everything about it (the join/create op is untouched). */
  private dropRoom(): void {
    const room = this.room;
    this.room = null;
    for (const u of this.roomUn) u();
    this.roomUn = [];
    this.code = '';
    this.pub.clear();
    this.parsed.clear();
    this.seenAt.clear();
    this.rxSeen.clear();
    this.pub.delete('rx');
    this.role = 'H';
    this.epoch = 1;
    this.phase = 'lobby';
    this.raceId = 0;
    this.trk = 0;
    this.seed = 0;
    this.gp = '';
    this.ready = false;
    this.sug = -1;
    this.ack = 0;
    this.duelMe = 0;
    this.duelPartner = 0;
    this.admitted = false;
    this.hostMissingSince = null;
    this.spectateId = -1;
    this.ctx = null;
    this.versionMismatch = false;
    this.ended = false;
    this.lastHostMsg = null;
    this.hostPeer = null;
    this.lastPartner = null;
    this.syncAd();
    if (room) {
      try {
        room.leave();
      } catch {
        /* ignore */
      }
    }
  }

  private finishOp(err: string | null): void {
    const op = this.op;
    this.op = null;
    this.opSeq++;
    this.dropRoom();
    if (err) this.error = err;
    this.refresh();
    if (op) op.resolve();
  }
  private completeOp(): void {
    const op = this.op;
    this.op = null;
    this.syncAd();
    this.again = true;
    this.refresh();
    if (op) op.resolve();
  }

  // ---- public: lobby actions ----

  setReady(ready: boolean): void {
    if (!this.room || this.op) return;
    this.notice = null;
    this.ready = !!ready;
    this.publish({ rdy: this.ready ? 1 : 0 });
    this.refresh();
  }
  suggestTrack(index: number): void {
    if (!this.room || this.op) return;
    this.sug = Number.isFinite(index) ? Math.max(-1, Math.min(TRACK_IDS.length - 1, Math.round(index))) : -1;
    this.publish({ sug: this.sug });
    this.refresh();
  }
  selectTrack(index: number): void {
    if (!this.room || this.op || this.role !== 'H' || this.phase !== 'lobby' || !Number.isFinite(index)) return;
    this.notice = null;
    this.trk = Math.max(0, Math.min(TRACK_IDS.length - 1, Math.round(index)));
    this.publishG();
    this.syncAd();
    this.refresh();
  }

  start(): void {
    const deps = this.deps;
    if (!deps || !this.canStartNow()) return;
    const now = this.t.now();
    this.notice = null;
    const pp = this.gp ? this.partnerParsed() : null;
    const partnerMsg = pp?.msg ?? null;
    const raceId = this.raceId + 1;
    const seed = randomUint32();
    const humans = [{ carId: this.me.carId, paint: this.me.paint, name: this.me.nick, isLocal: true }];
    if (partnerMsg) humans.push({ carId: CAR_IDS[partnerMsg.c] ?? 'ember', paint: partnerMsg.p, name: partnerMsg.n || 'PARTNER', isLocal: false });
    const built = deps.buildEntries({
      trackId: TRACK_IDS[this.trk],
      seed,
      mode: partnerMsg ? 'coop' : 'solo',
      humans,
      raceId,
      localIsHost: true,
    });
    this.raceId = raceId;
    this.seed = seed;
    this.phase = 'load';
    this.loadStartedAt = now;
    const info: RaceStartInfo = {
      raceId,
      trackId: TRACK_IDS[this.trk],
      seed,
      entries: built.entries,
      localSlot: built.localSlot,
      partnerSlot: partnerMsg ? built.partnerSlot : -1,
      isHost: true,
    };
    this.ctx = this.newCtx(info, partnerMsg && pp ? pp.peer : null);
    this.publish({ k: null, ai: null, fin: null, res: null, solo: 0 });
    this.publishG();
    this.syncAd();
    this.refresh();
    for (const cb of [...this.startCbs]) cb(info);
  }

  continueToLobby(): void {
    if (this.role !== 'H' || this.phase !== 'results' || !this.room) return;
    this.notice = null;
    this.phase = 'lobby';
    this.ctx = null;
    this.ready = false;
    this.publish({ k: null, ai: null, fin: null, res: null, solo: 0, rdy: 0 });
    this.publishG();
    this.syncAd();
    this.refresh();
    this.again = true;
    this.reconcile(this.t.now());
  }

  private newCtx(info: RaceStartInfo, partnerPeer: string | null): RaceCtx {
    const aiSlots: number[] = [];
    for (let i = 0; i < 8; i++) if (i !== info.localSlot && i !== info.partnerSlot) aiSlots.push(i);
    return {
      id: info.raceId,
      info,
      partnerPeer,
      aiSlots,
      race: null,
      loadedOwn: false,
      countAt: null,
      lastKAt: 0,
      link: 'ok',
      split: false,
      partnerSolo: false,
      pInterp: new RemoteInterp(),
      aiInterp: [0, 1, 2, 3, 4, 5].map(() => new RemoteInterp()),
      lastRef: null,
      lastT: Number.NEGATIVE_INFINITY,
      lastS: null,
      lastRecvAt: null,
      aiLastS: [null, null, null, null, null, null],
      pMeter: 0,
      pOrbs: 0,
      pBest: -1,
      partnerFinMs: null,
      finApplied: false,
      finPublished: false,
      clock: new CountdownClock(),
      clockDone: false,
      postCount: 0,
      localDone: false,
      localDoneAt: 0,
      resultsFired: false,
    };
  }

  // ---- public: race binding ----

  onRaceStart(cb: (info: RaceStartInfo) => void): Unsub {
    this.startCbs.add(cb);
    return () => this.startCbs.delete(cb);
  }
  onSplit(cb: (reason: 'partner-lost' | 'host-lost') => void): Unsub {
    this.splitCbs.add(cb);
    return () => this.splitCbs.delete(cb);
  }
  onResults(cb: (res: { rows: FinalRow[]; partner: { orbs: number; bestLapMs: number } | null }) => void): Unsub {
    this.resultCbs.add(cb);
    return () => this.resultCbs.delete(cb);
  }

  raceLoaded(raceId: number): void {
    const c = this.ctx;
    if (!c || c.id !== raceId || !this.room) return;
    c.loadedOwn = true;
    if (this.role === 'G') {
      this.ack = Math.max(this.ack, raceId);
      this.publish({ ack: this.ack });
    } else this.reconcile(this.t.now());
  }

  update(nowMs: number): void {
    if (this.disposed) return;
    this.reconcile(nowMs);
  }

  onReaction(cb: (from: 'partner' | 'me', kind: number) => void): Unsub {
    this.reactionCbs.add(cb);
    return () => this.reactionCbs.delete(cb);
  }
  private fireReaction(from: 'partner' | 'me', kind: number): void {
    for (const cb of [...this.reactionCbs]) {
      try {
        cb(from, kind);
      } catch {
        /* a listener never breaks the session */
      }
    }
  }
  sendReaction(kind: number): boolean {
    if (this.disposed || !this.room || this.op || this.ended) return false;
    if (typeof kind !== 'number' || !Number.isInteger(kind) || kind < 0 || kind >= REACTION_KINDS) return false;
    const now = this.t.now();
    if (now - this.rxSentAt < REACTION_GAP_MS) return false;
    this.rxSentAt = now;
    this.rxSeq = this.rxSeq >= 999_999_999 ? 1 : this.rxSeq + 1;
    this.publish({ rx: { seq: this.rxSeq, kind } });
    this.fireReaction('me', kind);
    return true;
  }
  /** Presence is latest-value-wins: fire once per new `seq` of a peer. First sight only records (no stale replay). */
  private ingestReactions(others: Parsed[]): void {
    const partner = this.partnerParsed();
    for (const o of others) {
      if (!o.msg) continue; // not a usable presence yet: nothing to baseline against
      const rx = o.msg.rx;
      const seen = this.rxSeen.get(o.peer);
      if (seen === undefined) {
        this.rxSeen.set(o.peer, rx ? rx.seq : 0);
        continue;
      }
      if (!rx || rx.seq === seen) continue;
      this.rxSeen.set(o.peer, rx.seq); // greater = new; smaller = the sender restarted its counter: new as well
      if (o === partner) this.fireReaction('partner', rx.kind);
    }
  }

  dispose(): void {
    if (this.disposed) return;
    this.leaveInternal();
    this.disposed = true;
    for (const u of this.lobbyUn) u();
    this.lobbyUn = [];
    this.listeners.clear();
    this.startCbs.clear();
    this.splitCbs.clear();
    this.resultCbs.clear();
    this.reactionCbs.clear();
  }

  // ---- reconcile: derive everything from the set of current presence states ----

  private reconcile(now: number): void {
    if (this.disposed) return;
    if (this.reconciling) {
      this.again = true;
      return;
    }
    this.reconciling = true;
    try {
      for (let i = 0; i < 6; i++) {
        this.again = false;
        this.reconcileOnce(now);
        if (!this.again) break;
      }
    } finally {
      this.reconciling = false;
    }
    this.refresh();
  }

  private refreshParsed(): Parsed[] {
    const room = this.room;
    if (!room) return [];
    const out: Parsed[] = [];
    const seen = new Set<string>();
    for (const p of room.peers()) {
      if (p.self) continue;
      seen.add(p.peer);
      let e = this.parsed.get(p.peer);
      if (!e || e.ref !== p.presence) {
        e = { peer: p.peer, ref: p.presence, msg: parseRoomPresence(p.presence), mismatch: isVersionMismatch(p.presence) };
        this.parsed.set(p.peer, e);
      }
      out.push(e);
    }
    for (const k of [...this.parsed.keys()]) if (!seen.has(k)) this.parsed.delete(k);
    for (const k of [...this.rxSeen.keys()]) if (!seen.has(k)) this.rxSeen.delete(k);
    return out;
  }

  private reconcileOnce(now: number): void {
    if (!this.room) return;
    const others = this.refreshParsed();
    const me = this.selfLabel();
    this.versionMismatch = others.some((o) => o.mismatch);
    if (this.op) {
      this.stepOp(now, others, me);
      return;
    }
    if (this.role === 'H') this.stepHost(now, others, me);
    else this.stepGuest(now, others, me);
    if (!this.room) return;
    this.ingestReactions(others);
    this.ingestRace(now);
    if (this.role === 'G') this.tryGuestResults(now);
  }

  private stepOp(now: number, others: Parsed[], me: string | null): void {
    const op = this.op;
    if (!op || op.stage === 'joining') return;
    if (op.kind === 'create') {
      if (now < op.deadline) return;
      const rival = bestHost(others);
      if (rival?.msg && me && outranks(rival.msg.e, rival.peer, this.epoch, me)) {
        this.dropRoom();
        op.attempt++;
        if (op.attempt >= MAX_CREATE_ATTEMPTS) this.finishOp('That code is already in use. Try again.');
        else this.beginCreate();
        return;
      }
      this.completeOp();
      return;
    }
    const host = bestHost(others);
    if (op.stage === 'wait-host') {
      if (host) {
        op.stage = 'wait-admit';
        op.deadline = now + FULL_WAIT_MS;
      } else if (now >= op.deadline) {
        this.finishOp(this.versionMismatch ? MSG_VERSION : 'No game with that code');
        return;
      }
    }
    if (op.stage === 'wait-admit') {
      const g = host?.msg?.g;
      if (!host || !g) {
        op.stage = 'wait-host';
        if (now >= op.deadline + JOIN_HOST_WAIT_MS) this.finishOp('No game with that code');
        return;
      }
      if (me && g.gp === me) this.completeOp();
      else if (now >= op.deadline) this.finishOp(g.gp ? 'That game is full' : 'Could not join that game');
    }
  }

  // ---- host side ----

  private stepHost(now: number, others: Parsed[], me: string | null): void {
    const rival = bestHost(others);
    if (rival?.msg && me && outranks(rival.msg.e, rival.peer, this.epoch, me) && (this.phase === 'lobby' || this.phase === 'results')) {
      this.demote(rival);
      return;
    }
    const guests = others.filter((o) => o.msg?.role === 'G');
    for (const g of guests) if (!this.seenAt.has(g.peer)) this.seenAt.set(g.peer, now);
    let gChanged = false;
    if (this.gp) {
      const gpo = others.find((o) => o.peer === this.gp);
      const idle = this.phase === 'lobby' || this.phase === 'results';
      if (!gpo || (idle && gpo.msg?.role !== 'G')) {
        this.gp = '';
        gChanged = true;
      }
    }
    if (!this.gp) {
      const cands = guests.slice().sort((a, b) => (this.seenAt.get(a.peer) ?? 0) - (this.seenAt.get(b.peer) ?? 0) || (a.peer < b.peer ? -1 : 1));
      if (cands.length) {
        this.gp = cands[0].peer;
        gChanged = true;
      }
    }
    const c = this.ctx;
    if (this.phase === 'load' && c) {
      const pp = c.partnerPeer;
      const po = pp ? others.find((o) => o.peer === pp) : undefined;
      if (pp && !po) this.abortLoad('Partner left');
      else if (c.loadedOwn && (!pp || (po?.msg?.ack ?? 0) >= c.id)) {
        this.phase = 'count';
        c.countAt = now;
        c.lastKAt = now;
        gChanged = true;
      } else if (now - this.loadStartedAt >= LOAD_TIMEOUT_MS) this.abortLoad('Partner did not load');
    }
    if (gChanged) this.publishG();
    this.syncAd();
  }

  private abortLoad(notice: string): void {
    this.phase = 'lobby';
    this.ctx = null;
    this.notice = notice;
    this.publish({ k: null, ai: null, fin: null, res: null, solo: 0 });
    this.publishG();
  }

  private demote(rival: Parsed): void {
    if (!rival.msg) return;
    this.role = 'G';
    this.epoch = rival.msg.e;
    this.admitted = false;
    this.phase = 'lobby';
    this.ctx = null;
    this.raceId = 0;
    this.gp = '';
    this.ready = false;
    this.spectateId = -1;
    this.hostMissingSince = null;
    this.publish({ role: 'G', e: this.epoch, g: null, ai: null, res: null, k: null, fin: null, solo: 0, rdy: 0 });
    this.syncAd();
    this.again = true;
  }

  // ---- guest side ----

  private stepGuest(now: number, others: Parsed[], me: string | null): void {
    const host = bestHost(others);
    this.lastHostMsg = host?.msg ?? null;
    this.hostPeer = host?.peer ?? null;
    if (!host?.msg?.g) {
      if (this.hostMissingSince === null) this.hostMissingSince = now;
      const racing = this.phase === 'count' || this.phase === 'race';
      if (this.admitted && now - this.hostMissingSince >= PROMOTE_MS && !racing) this.promote();
      return;
    }
    this.hostMissingSince = null;
    const hm = host.msg;
    const g = hm.g as HostGame;
    if (this.epoch !== hm.e) {
      this.epoch = hm.e;
      this.publish({ e: this.epoch });
    }
    const mine = me !== null && g.gp === me;
    if (!mine) {
      if (this.admitted) {
        // After a long cut the host may briefly hold our stale peer in `gp` before it re-admits us under the new
        // label. A race of ours that is still running (or waiting for results) must survive that window.
        const racing = this.ctx !== null && !this.ctx.resultsFired;
        if (racing) return;
        if (g.gp !== '') {
          this.finishOp('That game is full');
          return;
        }
        this.admitted = false;
      }
      return;
    }
    if (!this.admitted) {
      this.admitted = true;
      if (g.ph !== 'lobby') this.spectateId = g.id;
    }
    this.followHost(now, host.peer, hm, g);
  }

  private followHost(now: number, hostPeer: string, hm: RoomPeerMsg, g: HostGame): void {
    this.trk = g.trk;
    this.seed = g.seed;
    this.duelMe = g.d[1];
    this.duelPartner = g.d[0];
    if (this.spectateId >= 0) {
      if (g.ph === 'lobby') {
        this.spectateId = -1;
        this.resetToLobby();
        this.raceId = g.id;
      } else {
        this.phase = 'spectate';
        this.raceId = g.id;
        return;
      }
    }
    if (g.ph === 'lobby') {
      if (this.phase !== 'lobby' || this.ctx) this.resetToLobby();
      this.raceId = g.id;
      return;
    }
    if (g.id > this.raceId) {
      if (g.ph === 'load') this.guestBeginLoad(now, hostPeer, hm, g);
      else {
        this.spectateId = g.id;
        this.phase = 'spectate';
        this.raceId = g.id;
      }
      return;
    }
    const c = this.ctx;
    if (g.id !== this.raceId || !c) return;
    const rank = PHASE_RANK[this.phase] ?? 0;
    if (g.ph === 'count' && rank < 2) {
      this.phase = 'count';
      c.countAt = now;
      c.lastKAt = now;
      c.clock.begin(now);
    } else if (g.ph === 'race' && rank < 3) {
      if (!c.clock.started) c.clock.begin(now);
      if (c.countAt === null) {
        c.countAt = now;
        c.lastKAt = now;
      }
      this.phase = 'race';
    }
  }

  private guestBeginLoad(now: number, hostPeer: string, hm: RoomPeerMsg, g: HostGame): void {
    const deps = this.deps;
    if (!deps) {
      this.spectateId = g.id;
      this.phase = 'spectate';
      this.raceId = g.id;
      return;
    }
    const built = deps.buildEntries({
      trackId: TRACK_IDS[g.trk],
      seed: g.seed,
      mode: 'coop',
      humans: [
        { carId: CAR_IDS[hm.c] ?? 'ember', paint: hm.p, name: hm.n || 'HOST', isLocal: false },
        { carId: this.me.carId, paint: this.me.paint, name: this.me.nick, isLocal: true },
      ],
      raceId: g.id,
      localIsHost: false,
    });
    const info: RaceStartInfo = {
      raceId: g.id,
      trackId: TRACK_IDS[g.trk],
      seed: g.seed,
      entries: built.entries,
      localSlot: built.localSlot,
      partnerSlot: built.partnerSlot,
      isHost: false,
    };
    this.raceId = g.id;
    this.phase = 'load';
    this.loadStartedAt = now;
    this.ctx = this.newCtx(info, hostPeer);
    for (const cb of [...this.startCbs]) cb(info);
  }

  private resetToLobby(): void {
    this.ctx = null;
    this.phase = 'lobby';
    this.ready = false;
    this.publish({ rdy: 0, k: null, fin: null, solo: 0 });
  }

  private promote(): void {
    const wasResults = this.phase === 'results';
    this.role = 'H';
    this.epoch += 1;
    this.admitted = false;
    this.gp = '';
    this.spectateId = -1;
    this.hostMissingSince = null;
    this.seenAt.clear();
    this.ready = false;
    if (!wasResults) {
      this.phase = 'lobby';
      this.ctx = null;
    }
    this.notice = 'Host left - you are now hosting';
    this.publish({ role: 'H', e: this.epoch, g: this.gObj(), k: null, fin: null, solo: 0, ai: null, res: null, rdy: 0 });
    this.syncAd();
    this.again = true;
  }

  // ---- ingest: apply the partner's latest race data (untrusted, already parsed and clamped) ----

  private ingestRace(now: number): void {
    const c = this.ctx;
    if (!c || c.split || !c.partnerPeer) return;
    if (this.phase !== 'count' && this.phase !== 'race') return;
    const po = this.parsed.get(c.partnerPeer);
    if (!po || !po.msg || po.ref === c.lastRef) return;
    c.lastRef = po.ref;
    const msg = po.msg;
    if (msg.solo === c.id) c.partnerSolo = true;
    if (msg.fin && msg.fin.raceId === c.id) c.partnerFinMs = msg.fin.finishMs;
    const k = msg.k;
    if (!k || k.raceId !== c.id || !(k.tMs > c.lastT)) return;
    const dtReal = c.lastRecvAt === null ? 0 : now - c.lastRecvAt;
    const m = clampMotion(c.lastS, dtReal, k.s, k.x, k.v, k.meter);
    c.lastT = k.tMs;
    c.lastS = m.s;
    c.lastRecvAt = now;
    c.lastKAt = now;
    c.pInterp.push(k.tMs, m.s, m.x, m.v, k.flags);
    c.pMeter = m.meter;
    c.pOrbs = k.orbs;
    c.pBest = k.bestLapMs;
    if (this.role === 'G') {
      if (!c.clockDone) c.clock.sample(k.tMs, now);
      const ai = msg.ai;
      if (ai) {
        for (let i = 0; i < 6; i++) {
          const a = clampMotion(c.aiLastS[i], dtReal, ai[i].s, ai[i].x, ai[i].v, 0);
          c.aiLastS[i] = a.s;
          c.aiInterp[i].push(k.tMs, a.s, a.x, a.v, ai[i].flags);
        }
      }
    }
  }

  // ---- race hooks ----

  private bindRace(race: RaceState): RaceCtx | null {
    const c = this.ctx;
    if (!c || !this.room || this.disposed) return null;
    if (c.race !== race) c.race = race;
    return c;
  }

  preTick(race: RaceState, nowMs: number): void {
    const c = this.bindRace(race);
    if (!c || (this.phase !== 'count' && this.phase !== 'race')) return;
    // Presence changes already trigger a reconcile; per tick only re-read the latest peer states, and run the
    // full state machine at about 4 Hz for the time-based rules.
    if ((c.postCount & 15) === 0) this.reconcile(nowMs);
    else {
      this.refreshParsed();
      this.ingestRace(nowMs);
    }
    if (this.ctx !== c) return;
    if (this.role === 'G' && !c.clockDone) this.driveGuestClock(race, c, nowMs);
    if (!c.split) this.applyRemote(race, c);
    if (!c.split) this.applyRemoteFinish(race, c);
    if (!c.split) this.checkLink(race, c, nowMs);
  }

  private driveGuestClock(race: RaceState, c: RaceCtx, now: number): void {
    if (race.phase !== 'countdown') {
      c.clockDone = true;
      return;
    }
    c.clock.begin(now);
    const est = c.clock.estimate(now);
    if (est >= 0) {
      c.clockDone = true;
      race.tick = GO_TICK;
      race.timeMs = 0;
      return;
    }
    const tick = tickForRaceTime(est);
    race.tick = tick;
    race.timeMs = ((tick - GO_TICK) * 1000) / SIM_HZ;
  }

  private applyRemote(race: RaceState, c: RaceCtx): void {
    const deps = this.deps;
    if (!deps) return;
    const T = race.timeMs;
    if (c.info.partnerSlot >= 0) {
      const s = c.pInterp.sample(T);
      if (s) deps.setRemoteCar(race, c.info.partnerSlot, s.s, s.x, s.v, s.flags, c.pMeter);
    }
    if (this.role === 'G' && c.aiSlots.length === 6) {
      for (let i = 0; i < 6; i++) {
        const s = c.aiInterp[i].sample(T);
        if (s) deps.setRemoteCar(race, c.aiSlots[i], s.s, s.x, s.v, s.flags, 0);
      }
    }
  }

  private applyRemoteFinish(race: RaceState, c: RaceCtx): void {
    const deps = this.deps;
    if (!deps || c.finApplied || c.partnerFinMs === null || c.info.partnerSlot < 0 || c.lastS === null) return;
    const dist = race.laps * race.track.length;
    if (c.lastS < dist - FINISH_DIST_TOL) return;
    const minMs = (dist / MAX_SPEED) * 1000;
    const maxMs = Math.max(minMs, race.timeMs + 3000);
    const ms = Math.round(Math.min(maxMs, Math.max(minMs, c.partnerFinMs)));
    c.finApplied = true;
    deps.forceFinish(race, c.info.partnerSlot, ms);
  }

  private checkLink(race: RaceState, c: RaceCtx, now: number): void {
    if (c.info.partnerSlot < 0 || !c.partnerPeer) return;
    let lost = false;
    if (this.ended || c.partnerSolo) lost = true;
    else if (!this.parsed.has(c.partnerPeer)) lost = true;
    let link: 'ok' | 'weak' | 'lost' = 'ok';
    if (lost) link = 'lost';
    else {
      const since = now - c.lastKAt;
      link = since >= LOST_MS ? 'lost' : since >= WEAK_MS ? 'weak' : 'ok';
    }
    if (link !== c.link) {
      c.link = link;
      this.refresh();
    }
    if (link === 'lost') this.doSplit(race, c);
  }

  private doSplit(race: RaceState, c: RaceCtx): void {
    const deps = this.deps;
    if (c.split) return;
    c.split = true;
    c.link = 'lost';
    this.publish({ solo: c.id });
    if (deps) {
      deps.dropCar(race, c.info.partnerSlot);
      if (this.role === 'G') deps.adoptCars(race, c.aiSlots);
    }
    if (this.role === 'H') {
      this.gp = '';
      this.publishG();
    }
    this.notice = MSG_SPLIT;
    this.refresh();
    const reason = this.role === 'G' ? 'host-lost' : 'partner-lost';
    for (const cb of [...this.splitCbs]) cb(reason);
  }

  postTick(race: RaceState, nowMs: number): void {
    const c = this.bindRace(race);
    if (!c || (this.phase !== 'count' && this.phase !== 'race')) return;
    if (this.role === 'H' && this.phase === 'count' && race.timeMs >= 0) {
      this.phase = 'race';
      this.publishG();
      this.refresh();
    }
    const car = race.cars[c.info.localSlot];
    if (!car) return;
    const done = race.phase === 'done';
    const patch: RoomPresenceInput = {};
    if (c.postCount++ % SEND_EVERY === 0 || done) {
      const k: CarPacket = {
        raceId: c.id,
        tMs: Math.round(race.timeMs),
        s: car.s,
        x: car.x,
        v: car.v,
        flags: car.flags & 127,
        meter: car.meter,
        orbs: car.orbs,
        lap: car.lap,
        bestLapMs: car.bestLapMs,
      };
      patch.k = k;
      if (this.role === 'H' && !c.split && c.aiSlots.length === 6 && c.info.partnerSlot >= 0) {
        const ai: AiCar[] = c.aiSlots.map((slot) => {
          const a = race.cars[slot];
          return { s: a.s, x: a.x, v: a.v, flags: a.flags & 127 };
        });
        patch.ai = ai;
      }
    }
    if (car.finishMs >= 0 && !c.finPublished) {
      c.finPublished = true;
      patch.fin = { raceId: c.id, finishMs: Math.round(car.finishMs) };
    }
    this.publish(patch);
    if (done && !c.localDone) {
      c.localDone = true;
      c.localDoneAt = nowMs;
      if (this.role === 'H') this.hostFinish(race, c);
      else this.tryGuestResults(nowMs);
    }
  }

  private hostFinish(race: RaceState, c: RaceCtx): void {
    const deps = this.deps;
    if (!deps || c.resultsFired) return;
    c.resultsFired = true;
    const rows = deps.finalRows(race).map((r) => ({ ...r, timeMs: r.timeMs >= 0 ? Math.round(r.timeMs) : -1 })); // wire precision, so both sides agree
    const sorted = rows.slice().sort((a, b) => a.place - b.place);
    const me = race.cars[c.info.localSlot];
    const hasPartner = c.info.partnerSlot >= 0;
    const partnerCar = hasPartner ? race.cars[c.info.partnerSlot] : null;
    const orbs: [number, number] = [me.orbs, hasPartner ? c.pOrbs : 0];
    const bl: [number, number] = [me.bestLapMs, hasPartner ? c.pBest : -1];
    if (hasPartner && !c.split && partnerCar) {
      const mine = rows.find((r) => r.slot === c.info.localSlot);
      const theirs = rows.find((r) => r.slot === c.info.partnerSlot);
      if (mine && theirs) {
        const [a, b] = duelPoints(
          { timeMs: mine.timeMs, orbs: orbs[0], bestLapMs: bl[0] },
          { timeMs: theirs.timeMs, orbs: orbs[1], bestLapMs: bl[1] },
        );
        this.duelMe += a;
        this.duelPartner += b;
      }
    }
    let res: RaceResult | null = null;
    if (sorted.length === 8 && new Set(sorted.map((r) => r.slot)).size === 8) {
      res = { id: c.id, o: sorted.map((r): [number, number] => [r.slot, r.timeMs]), orb: orbs, bl };
    }
    this.phase = 'results';
    this.publish({ res, g: this.gObj() });
    this.syncAd();
    this.refresh();
    const partner = hasPartner && !c.split ? { orbs: c.pOrbs, bestLapMs: c.pBest } : null;
    for (const cb of [...this.resultCbs]) cb({ rows, partner });
  }

  private tryGuestResults(now: number): void {
    const deps = this.deps;
    const c = this.ctx;
    if (!deps || !c || c.resultsFired || !c.localDone || !c.race || this.role !== 'G') return;
    const race = c.race;
    const localRows = deps.finalRows(race);
    const hm = this.lastHostMsg;
    const res = hm?.res && hm.g && hm.g.ph === 'results' && hm.g.id === c.id && hm.res.id === c.id ? hm.res : null;
    if (c.split || !c.partnerPeer) {
      this.fireGuestResults(c, localRows, null);
    } else if (res) {
      const own = race.cars[c.info.localSlot];
      const rows = buildGuestRows(res, localRows, c.info.localSlot, own ? own.finishMs : -1);
      this.fireGuestResults(c, rows, { orbs: res.orb[0], bestLapMs: res.bl[0] });
    } else if (now - c.localDoneAt >= RESULTS_WAIT_MS) {
      this.fireGuestResults(c, localRows, { orbs: c.pOrbs, bestLapMs: c.pBest });
    }
  }

  private fireGuestResults(c: RaceCtx, rows: FinalRow[], partner: { orbs: number; bestLapMs: number } | null): void {
    c.resultsFired = true;
    this.phase = 'results';
    this.refresh();
    for (const cb of [...this.resultCbs]) cb({ rows, partner });
  }
}

/** With `transport === null` the session is the permanent `unavailable` one; otherwise a live state machine. */
export function createSession(transport: NetTransport | null, me: SessionIdentity, deps?: SessionDeps): CoopSession {
  if (!transport) return unavailableSession();
  return new LiveSession(transport, me, deps);
}
