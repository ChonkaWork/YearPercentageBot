// Wire format of the presence-only protocol (PLAN 3.3-3.5). Everything read from another peer is
// untrusted: every parser here type-checks, clamps and returns null (or drops a block) instead of throwing.
import { CAR_IDS, TRACK_IDS } from '../shared/constants';

/** v2: the `c` car index follows CAR_IDS (garage order, 10 cars). */
export const PROTOCOL_VERSION = 2;
export const ROOM_CODE_ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789';
export const CODE_RE = /^[abcdefghjkmnpqrstuvwxyz23456789]{4}$/;
export const ROOM_NAME_RE = /^[a-z0-9][a-z0-9_.-]{0,47}$/;
export const MAX_NICK = 12;
export const MAX_PRESENCE_BYTES = 4096;
export const MASK_MAX = (1 << 18) - 1;
export const MAX_TIME_MS = 7_200_000;

export type HostPhase = 'lobby' | 'load' | 'count' | 'race' | 'results';
const PHASES: readonly HostPhase[] = ['lobby', 'load', 'count', 'race', 'results'];
export type AdState = 'open' | 'full' | 'racing';
const AD_STATES: readonly AdState[] = ['open', 'full', 'racing'];

export interface LobbyAd {
  n: string;
  p: number;
  code: string;
  st: AdState;
  trk: number;
}
export interface CarPacket {
  raceId: number;
  tMs: number;
  s: number;
  x: number;
  v: number;
  flags: number;
  meter: number;
  orbs: number;
  lap: number;
  bestLapMs: number;
}
export interface AiCar {
  s: number;
  x: number;
  v: number;
  flags: number;
}
export interface HostGame {
  ph: HostPhase;
  id: number;
  trk: number;
  seed: number;
  gp: string;
  d: [number, number];
}
export interface RaceResult {
  id: number;
  o: [slot: number, finishMs: number][];
  orb: [number, number];
  bl: [number, number];
}
export interface RoomPeerMsg {
  v: typeof PROTOCOL_VERSION;
  role: 'H' | 'G';
  e: number;
  n: string;
  p: number;
  c: number;
  prog: number;
  rdy: 0 | 1;
  sug: number;
  ack: number;
  k: CarPacket | null;
  fin: { raceId: number; finishMs: number } | null;
  solo: number;
  g: HostGame | null;
  ai: AiCar[] | null;
  res: RaceResult | null;
  /** Co-op reaction: `seq` counts the sender's sends, `kind` 0 = horn, 1..4 = reactions. Additive and optional. */
  rx: Reaction | null;
}
export interface Reaction {
  seq: number;
  kind: number;
}
export const REACTION_KINDS = 5;
export const MAX_REACTION_SEQ = 1e9;
/** Input of encodeRoomPresence: `undefined` leaves a key out of the patch, `null` deletes it. */
export type RoomPresenceInput = {
  [K in keyof Omit<RoomPeerMsg, 'v'>]?: RoomPeerMsg[K];
};

const CTRL_RE = /[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202f\u2060-\u206f\ufeff]/g;

export function sanitizeText(raw: unknown, maxPoints: number = MAX_NICK): string {
  if (typeof raw !== 'string') return '';
  const clean = raw.replace(CTRL_RE, '');
  return Array.from(clean).slice(0, maxPoints).join('');
}

export function presenceBytes(obj: unknown): number {
  let json: string | undefined;
  try {
    json = JSON.stringify(obj);
  } catch {
    return Number.POSITIVE_INFINITY;
  }
  if (json === undefined) return 0;
  return new TextEncoder().encode(json).length;
}

function isObj(raw: unknown): raw is Record<string, unknown> {
  return typeof raw === 'object' && raw !== null && !Array.isArray(raw);
}
/** Finite number rounded to an integer and clamped, or null when not a finite number. */
function intIn(raw: unknown, lo: number, hi: number): number | null {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return null;
  const r = Math.round(raw);
  return r < lo ? lo : r > hi ? hi : r;
}
function intOr(raw: unknown, lo: number, hi: number, def: number): number {
  const v = intIn(raw, lo, hi);
  return v === null ? def : v;
}
function isArr(raw: unknown, len: number): raw is unknown[] {
  return Array.isArray(raw) && raw.length === len;
}
function clampNum(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

// ---- lobby ad ----

/** Patch for the lobby room: `{ ag: ad }` or `{ ag: null }`. */
export function encodeLobbyAd(ad: LobbyAd | null): Record<string, unknown> {
  if (ad === null) return { ag: null };
  return {
    ag: {
      v: PROTOCOL_VERSION,
      n: sanitizeText(ad.n),
      p: intOr(ad.p, 0, 9, 0),
      code: ad.code,
      st: ad.st,
      trk: intOr(ad.trk, 0, TRACK_IDS.length - 1, 0),
    },
  };
}

/** `presence` is a whole lobby presence object; returns the parsed `ag` or null. */
export function parseLobbyAd(presence: unknown): LobbyAd | null {
  if (!isObj(presence)) return null;
  const ag = presence['ag'];
  if (!isObj(ag)) return null;
  if (ag['v'] !== PROTOCOL_VERSION) return null;
  const code = ag['code'];
  if (typeof code !== 'string' || !CODE_RE.test(code)) return null;
  const st = ag['st'];
  if (typeof st !== 'string' || !(AD_STATES as readonly string[]).includes(st)) return null;
  const trk = intIn(ag['trk'], 0, TRACK_IDS.length - 1);
  if (trk === null) return null;
  return { n: sanitizeText(ag['n']), p: intOr(ag['p'], 0, 9, 0), code, st: st as AdState, trk };
}

// ---- room presence ----

function encodeK(k: CarPacket): unknown[] {
  return [
    intOr(k.raceId, 0, 1e9, 0),
    intOr(k.tMs, -10000, MAX_TIME_MS, 0),
    intOr(k.s * 10, -5000, 1e7, 0),
    intOr(k.x * 1000, -2500, 2500, 0),
    intOr(k.v * 10, 0, 1100, 0),
    intOr(k.flags, 0, 127, 0),
    intOr(k.meter, 0, 100, 0),
    intOr(k.orbs, 0, 9999, 0),
    intOr(k.lap, 1, 99, 1),
    intOr(k.bestLapMs, -1, MAX_TIME_MS, -1),
  ];
}
function parseK(raw: unknown): CarPacket | null {
  if (!isArr(raw, 10)) return null;
  const nums: number[] = [];
  const ranges: [number, number][] = [
    [0, 1e9],
    [-10000, MAX_TIME_MS],
    [-5000, 1e7],
    [-2500, 2500],
    [0, 1100],
    [0, 127],
    [0, 100],
    [0, 9999],
    [1, 99],
    [-1, MAX_TIME_MS],
  ];
  for (let i = 0; i < 10; i++) {
    const v = intIn(raw[i], ranges[i][0], ranges[i][1]);
    if (v === null) return null;
    nums.push(v);
  }
  return {
    raceId: nums[0],
    tMs: nums[1],
    s: nums[2] / 10,
    x: nums[3] / 1000,
    v: nums[4] / 10,
    flags: nums[5],
    meter: nums[6],
    orbs: nums[7],
    lap: nums[8],
    bestLapMs: nums[9],
  };
}
function encodeRx(r: Reaction): [number, number] {
  return [intOr(r.seq, 1, MAX_REACTION_SEQ, 1), intOr(r.kind, 0, REACTION_KINDS - 1, 0)];
}
/** Exact `[seq, kind]` of integers in range; anything else is ignored (null), never thrown on. */
export function parseRx(raw: unknown): Reaction | null {
  if (!isArr(raw, 2)) return null;
  const seq = intIn(raw[0], 1, MAX_REACTION_SEQ);
  const kind = intIn(raw[1], 0, REACTION_KINDS - 1);
  if (seq === null || kind === null) return null;
  if (typeof raw[1] === 'number' && (raw[1] < 0 || raw[1] > REACTION_KINDS - 1)) return null; // unknown kinds are not remapped
  return { seq, kind };
}
function encodeAi(ai: AiCar[]): number[] {
  const out: number[] = [];
  for (let i = 0; i < 6; i++) {
    const c = ai[i] ?? { s: 0, x: 0, v: 0, flags: 0 };
    out.push(intOr(c.s * 10, -5000, 1e7, 0), intOr(c.x * 1000, -2500, 2500, 0), intOr(c.v * 10, 0, 1100, 0), intOr(c.flags, 0, 127, 0));
  }
  return out;
}
function parseAi(raw: unknown): AiCar[] | null {
  if (!isArr(raw, 24)) return null;
  const out: AiCar[] = [];
  for (let i = 0; i < 6; i++) {
    const s = intIn(raw[i * 4], -5000, 1e7);
    const x = intIn(raw[i * 4 + 1], -2500, 2500);
    const v = intIn(raw[i * 4 + 2], 0, 1100);
    const f = intIn(raw[i * 4 + 3], 0, 127);
    if (s === null || x === null || v === null || f === null) return null;
    out.push({ s: s / 10, x: x / 1000, v: v / 10, flags: f });
  }
  return out;
}
function encodeG(g: HostGame): Record<string, unknown> {
  return {
    ph: g.ph,
    id: intOr(g.id, 0, 1e9, 0),
    trk: intOr(g.trk, 0, TRACK_IDS.length - 1, 0),
    seed: intOr(g.seed, 0, 4294967295, 0),
    gp: sanitizeText(g.gp, 32),
    d: [intOr(g.d[0], 0, 9999, 0), intOr(g.d[1], 0, 9999, 0)],
  };
}
/** null = unusable (the whole presence is rejected by the caller). */
function parseG(raw: unknown): HostGame | null {
  if (!isObj(raw)) return null;
  const ph = raw['ph'];
  if (typeof ph !== 'string' || !(PHASES as readonly string[]).includes(ph)) return null;
  const trk = intIn(raw['trk'], 0, TRACK_IDS.length - 1);
  if (trk === null || typeof raw['trk'] !== 'number' || raw['trk'] < 0 || raw['trk'] > TRACK_IDS.length - 1) return null;
  const id = intOr(raw['id'], 0, 1e9, 0);
  const seed = intOr(raw['seed'], 0, 4294967295, 0);
  const gp = sanitizeText(raw['gp'], 32);
  const dRaw = raw['d'];
  const d: [number, number] = isArr(dRaw, 2) ? [intOr(dRaw[0], 0, 9999, 0), intOr(dRaw[1], 0, 9999, 0)] : [0, 0];
  return { ph: ph as HostPhase, id, trk, seed, gp, d };
}
function encodeRes(r: RaceResult): Record<string, unknown> {
  return {
    id: intOr(r.id, 0, 1e9, 0),
    o: r.o.map(([slot, ms]) => [intOr(slot, 0, 7, 0), intOr(ms, -1, MAX_TIME_MS, -1)]),
    orb: [intOr(r.orb[0], 0, 9999, 0), intOr(r.orb[1], 0, 9999, 0)],
    bl: [intOr(r.bl[0], -1, MAX_TIME_MS, -1), intOr(r.bl[1], -1, MAX_TIME_MS, -1)],
  };
}
function parseRes(raw: unknown): RaceResult | null {
  if (!isObj(raw)) return null;
  const id = intIn(raw['id'], 0, 1e9);
  const o = raw['o'];
  const orb = raw['orb'];
  const bl = raw['bl'];
  if (id === null || !isArr(o, 8) || !isArr(orb, 2) || !isArr(bl, 2)) return null;
  const rows: [number, number][] = [];
  const seen = new Set<number>();
  for (const e of o) {
    if (!isArr(e, 2)) return null;
    const slot = intIn(e[0], 0, 7);
    const ms = intIn(e[1], -1, MAX_TIME_MS);
    if (slot === null || ms === null || seen.has(slot)) return null;
    seen.add(slot);
    rows.push([slot, ms]);
  }
  const o0 = intIn(orb[0], 0, 9999);
  const o1 = intIn(orb[1], 0, 9999);
  const b0 = intIn(bl[0], -1, MAX_TIME_MS);
  const b1 = intIn(bl[1], -1, MAX_TIME_MS);
  if (o0 === null || o1 === null || b0 === null || b1 === null) return null;
  return { id, o: rows, orb: [o0, o1], bl: [b0, b1] };
}

/** Builds a presence patch (wire format). Always carries `v`. */
export function encodeRoomPresence(s: RoomPresenceInput): Record<string, unknown> {
  const out: Record<string, unknown> = { v: PROTOCOL_VERSION };
  if (s.role !== undefined) out['role'] = s.role;
  if (s.e !== undefined) out['e'] = intOr(s.e, 1, 1e9, 1);
  if (s.n !== undefined) out['n'] = sanitizeText(s.n);
  if (s.p !== undefined) out['p'] = intOr(s.p, 0, 9, 0);
  if (s.c !== undefined) out['c'] = intOr(s.c, 0, CAR_IDS.length - 1, 0);
  if (s.prog !== undefined) out['prog'] = intOr(s.prog, 0, MASK_MAX, 0);
  if (s.rdy !== undefined) out['rdy'] = s.rdy ? 1 : 0;
  if (s.sug !== undefined) out['sug'] = intOr(s.sug, -1, TRACK_IDS.length - 1, -1);
  if (s.ack !== undefined) out['ack'] = intOr(s.ack, 0, 1e9, 0);
  if (s.solo !== undefined) out['solo'] = intOr(s.solo, 0, 1e9, 0);
  if (s.k !== undefined) out['k'] = s.k === null ? null : encodeK(s.k);
  if (s.fin !== undefined) out['fin'] = s.fin === null ? null : [intOr(s.fin.raceId, 0, 1e9, 0), intOr(s.fin.finishMs, 0, MAX_TIME_MS, 0)];
  if (s.g !== undefined) out['g'] = s.g === null ? null : encodeG(s.g);
  if (s.ai !== undefined) out['ai'] = s.ai === null ? null : encodeAi(s.ai);
  if (s.res !== undefined) out['res'] = s.res === null ? null : encodeRes(s.res);
  if (s.rx !== undefined) out['rx'] = s.rx === null ? null : encodeRx(s.rx);
  return out;
}

/** True when `raw` looks like a game-room presence of another protocol version. */
export function isVersionMismatch(raw: unknown): boolean {
  if (!isObj(raw)) return false;
  const v = raw['v'];
  return typeof v === 'number' && Number.isFinite(v) && v !== PROTOCOL_VERSION && (raw['role'] === 'H' || raw['role'] === 'G');
}

export function parseRoomPresence(raw: unknown): RoomPeerMsg | null {
  try {
    if (!isObj(raw)) return null;
    if (raw['v'] !== PROTOCOL_VERSION) return null;
    const role = raw['role'];
    if (role !== 'H' && role !== 'G') return null;
    let g: HostGame | null = null;
    if (raw['g'] !== undefined && raw['g'] !== null) {
      g = parseG(raw['g']);
      if (g === null) return null;
    }
    const finRaw = raw['fin'];
    let fin: RoomPeerMsg['fin'] = null;
    if (isArr(finRaw, 2)) {
      const raceId = intIn(finRaw[0], 0, 1e9);
      const ms = intIn(finRaw[1], 0, MAX_TIME_MS);
      if (raceId !== null && ms !== null) fin = { raceId, finishMs: ms };
    }
    return {
      v: PROTOCOL_VERSION,
      role,
      e: intOr(raw['e'], 1, 1e9, 1),
      n: sanitizeText(raw['n']),
      p: intOr(raw['p'], 0, 9, 0),
      c: intOr(raw['c'], 0, CAR_IDS.length - 1, 0),
      prog: intOr(raw['prog'], 0, MASK_MAX, 0),
      rdy: raw['rdy'] === 1 ? 1 : 0,
      sug: intOr(raw['sug'], -1, TRACK_IDS.length - 1, -1),
      ack: intOr(raw['ack'], 0, 1e9, 0),
      k: parseK(raw['k']),
      fin,
      solo: intOr(raw['solo'], 0, 1e9, 0),
      g,
      ai: parseAi(raw['ai']),
      res: parseRes(raw['res']),
      rx: parseRx(raw['rx']),
    };
  } catch {
    return null;
  }
}

// ---- motion plausibility (3.5), used by the session when feeding remote cars ----
export const MAX_SPEED = 110;

export interface PlausibleState {
  s: number;
  atMs: number;
}
/** Clamp an incoming `s` against the last accepted one; `dtRealMs` is the real time between the two packets. */
export function clampMotion(prevS: number | null, dtRealMs: number, s: number, x: number, v: number, meter: number): { s: number; x: number; v: number; meter: number } {
  let ns = Number.isFinite(s) ? s : (prevS ?? 0);
  if (prevS !== null) {
    const maxUp = MAX_SPEED * (Math.max(0, dtRealMs) / 1000) * 1.5 + 10;
    ns = clampNum(ns, prevS - 5, prevS + maxUp);
  }
  return {
    s: ns,
    x: clampNum(Number.isFinite(x) ? x : 0, -2.5, 2.5),
    v: clampNum(Number.isFinite(v) ? v : 0, 0, MAX_SPEED),
    meter: clampNum(Number.isFinite(meter) ? meter : 0, 0, 100),
  };
}
