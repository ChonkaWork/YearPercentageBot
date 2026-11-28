import { describe, expect, it } from 'vitest';
import { CAR_IDS, TRACK_IDS } from '../shared/constants';
import {
  clampMotion,
  encodeLobbyAd,
  encodeRoomPresence,
  isVersionMismatch,
  parseLobbyAd,
  parseRoomPresence,
  parseRx,
  presenceBytes,
  sanitizeText,
  type RoomPresenceInput,
} from './protocol';

const G = { ph: 'race' as const, id: 4, trk: 17, seed: 4294967295, gp: 'abcdefghijklmnop', d: [99, 98] as [number, number] };
const K = { raceId: 4, tMs: 123456, s: 12345.6, x: -1.234, v: 109.9, flags: 127, meter: 100, orbs: 999, lap: 3, bestLapMs: 123456 };
const AI = Array.from({ length: 6 }, (_, i) => ({ s: 12345.6 + i, x: 2.2, v: 99.9, flags: 63 }));
const RES = {
  id: 4,
  o: [0, 1, 2, 3, 4, 5, 6, 7].map((slot) => [slot, 123456 + slot] as [number, number]),
  orb: [999, 999] as [number, number],
  bl: [123456, 123456] as [number, number],
};
const BASE: RoomPresenceInput = { role: 'H', e: 12, n: 'ABCDEFGHIJKL', p: 9, c: 9, prog: 262143, rdy: 1, sug: 17, ack: 4, solo: 0 };

describe('room presence codec', () => {
  it('round-trips every field', () => {
    const wire = encodeRoomPresence({ ...BASE, k: K, fin: { raceId: 4, finishMs: 99999 }, g: G, ai: AI, res: RES });
    const msg = parseRoomPresence(JSON.parse(JSON.stringify(wire)));
    expect(msg).not.toBeNull();
    expect(msg).toMatchObject({ v: 2, role: 'H', e: 12, n: 'ABCDEFGHIJKL', p: 9, c: 9, prog: 262143, rdy: 1, sug: 17, ack: 4, solo: 0 });
    expect(msg!.k).toMatchObject({ raceId: 4, tMs: 123456, s: 12345.6, x: -1.234, v: 109.9, flags: 127, meter: 100, orbs: 999, lap: 3, bestLapMs: 123456 });
    expect(msg!.fin).toEqual({ raceId: 4, finishMs: 99999 });
    expect(msg!.g).toEqual({ ph: 'race', id: 4, trk: 17, seed: 4294967295, gp: 'abcdefghijklmnop', d: [99, 98] });
    expect(msg!.ai).toHaveLength(6);
    expect(msg!.ai![5]).toMatchObject({ s: 12350.6, x: 2.2, v: 99.9, flags: 63 });
    expect(msg!.res).toEqual(RES);
  });

  it('uses the documented wire shapes', () => {
    const wire = encodeRoomPresence({ k: K, ai: AI, g: G });
    expect(wire['k']).toEqual([4, 123456, 123456, -1234, 1099, 127, 100, 999, 3, 123456]);
    expect((wire['ai'] as number[]).length).toBe(24);
    expect(encodeRoomPresence({ k: null, fin: null })).toEqual({ v: 2, k: null, fin: null });
    expect(encodeRoomPresence({})).toEqual({ v: 2 });
  });

  it('every phase stays under 1024 bytes at maximal values', () => {
    const emoji = '\u{1F600}'.repeat(12);
    for (const n of ['ABCDEFGHIJKL', emoji]) {
      const lobby = encodeRoomPresence({ ...BASE, n });
      const count = { ...lobby, ...encodeRoomPresence({ k: K, g: { ...G, ph: 'count' } }) };
      const race = { ...lobby, ...encodeRoomPresence({ k: K, ai: AI, g: G, fin: { raceId: 4, finishMs: 7200000 } }) };
      const results = { ...lobby, ...encodeRoomPresence({ k: K, ai: AI, g: { ...G, ph: 'results' }, res: RES, fin: { raceId: 4, finishMs: 7200000 }, rx: { seq: 999999999, kind: 4 } }) };
      for (const o of [lobby, count, race, results]) expect(presenceBytes(o)).toBeLessThan(1024);
      expect(presenceBytes(results)).toBeLessThan(900);
    }
    expect(presenceBytes(encodeLobbyAd({ n: '\u{1F600}'.repeat(12), p: 9, code: 'abcd', st: 'racing', trk: 17 }))).toBeLessThan(200);
  });

  it('rejects unknown phase, role, version and out-of-range track', () => {
    const good = encodeRoomPresence({ ...BASE, g: G });
    expect(parseRoomPresence(good)).not.toBeNull();
    expect(parseRoomPresence({ ...good, role: 'X' })).toBeNull();
    expect(parseRoomPresence({ ...good, role: undefined })).toBeNull();
    expect(parseRoomPresence({ ...good, v: 1 })).toBeNull();
    expect(parseRoomPresence({ ...good, v: '1' })).toBeNull();
    expect(parseRoomPresence({ ...good, g: { ...(good['g'] as object), ph: 'finished' } })).toBeNull();
    expect(parseRoomPresence({ ...good, g: { ...(good['g'] as object), trk: TRACK_IDS.length } })).toBeNull();
    expect(parseRoomPresence({ ...good, g: { ...(good['g'] as object), trk: -1 } })).toBeNull();
    expect(parseRoomPresence({ ...good, g: 'nope' })).toBeNull();
    for (const bad of [null, undefined, 5, 'x', [], [1]]) expect(parseRoomPresence(bad)).toBeNull();
    expect(isVersionMismatch({ ...good, v: 1 })).toBe(true);
    expect(isVersionMismatch(good)).toBe(false);
    expect(isVersionMismatch({ v: 1 })).toBe(false);
  });

  it('drops malformed blocks instead of trusting them', () => {
    const good = encodeRoomPresence({ ...BASE, k: K, ai: AI, res: RES });
    const k = good['k'] as number[];
    expect(parseRoomPresence({ ...good, k: k.slice(0, 9) })!.k).toBeNull();
    expect(parseRoomPresence({ ...good, k: [...k, 1] })!.k).toBeNull();
    expect(parseRoomPresence({ ...good, k: k.map((x, i) => (i === 3 ? 'x' : x)) })!.k).toBeNull();
    expect(parseRoomPresence({ ...good, k: k.map((x, i) => (i === 3 ? null : x)) })!.k).toBeNull();
    expect(parseRoomPresence({ ...good, ai: (good['ai'] as number[]).slice(1) })!.ai).toBeNull();
    const res = good['res'] as { o: number[][] };
    expect(parseRoomPresence({ ...good, res: { ...res, o: res.o.map(() => [0, 1]) } })!.res).toBeNull(); // duplicate slots
    expect(parseRoomPresence({ ...good, res: { ...res, o: res.o.slice(1) } })!.res).toBeNull();
    expect(parseRoomPresence({ ...good, fin: [1] })!.fin).toBeNull();
  });

  it('clamps numbers into range and never produces non-finite values', () => {
    const msg = parseRoomPresence({
      v: 2,
      role: 'G',
      e: -5,
      p: 99,
      c: -3,
      prog: 1e12,
      rdy: 7,
      sug: 400,
      ack: 1e20,
      solo: -1,
      k: [1e20, 1e20, 1e20, 1e20, 1e20, 1e20, 1e20, 1e20, 1e20, 1e20],
    })!;
    expect(msg).toMatchObject({ e: 1, p: 9, c: 0, prog: 262143, rdy: 0, sug: 17, solo: 0 });
    expect(msg.ack).toBe(1e9);
    expect(msg.k).toMatchObject({ x: 2.5, v: 110, flags: 127, meter: 100, orbs: 9999, lap: 99 });
    expect(parseRoomPresence({ v: 2, role: 'G', e: Infinity, n: 5, p: NaN })).toMatchObject({ e: 1, n: '', p: 0 });
    // the car index follows CAR_IDS (10 cars), both ways
    expect(parseRoomPresence({ v: 2, role: 'G', c: 99 })!.c).toBe(CAR_IDS.length - 1);
    expect(encodeRoomPresence({ c: 99 })['c']).toBe(CAR_IDS.length - 1);
    expect(encodeRoomPresence({ c: CAR_IDS.indexOf('skylance') })['c']).toBe(9);
  });

  it('strips control and invisible characters and cuts nicknames to 12 code points', () => {
    expect(sanitizeText('a\u0000b​c‮d⁠e﻿\u007f\u0085f')).toBe('abcdef');
    expect(sanitizeText('\u{1F600}'.repeat(20))).toBe('\u{1F600}'.repeat(12));
    expect(sanitizeText('abcdefghijklmnop')).toBe('abcdefghijkl');
    expect(sanitizeText(42)).toBe('');
    expect(parseRoomPresence({ v: 2, role: 'G', n: 'x\u0007‏yz' })!.n).toBe('xyz');
    expect(encodeRoomPresence({ n: 'a\u0000b' })['n']).toBe('ab');
  });
});

describe('lobby ad codec', () => {
  it('round-trips and validates', () => {
    const ad = { n: 'Mia', p: 3, code: 'k7mq', st: 'open' as const, trk: 5 };
    expect(parseLobbyAd(encodeLobbyAd(ad))).toEqual(ad);
    expect(encodeLobbyAd(null)).toEqual({ ag: null });
    expect(parseLobbyAd({ ag: null })).toBeNull();
    expect(parseLobbyAd({})).toBeNull();
    expect(parseLobbyAd(null)).toBeNull();
    const w = encodeLobbyAd(ad)['ag'] as object;
    expect(parseLobbyAd({ ag: { ...w, code: 'ABCD' } })).toBeNull();
    expect(parseLobbyAd({ ag: { ...w, code: 'abio' } })).toBeNull(); // i, o and l are not in the alphabet
    expect(parseLobbyAd({ ag: { ...w, code: 'abcde' } })).toBeNull();
    expect(parseLobbyAd({ ag: { ...w, st: 'closed' } })).toBeNull();
    expect(parseLobbyAd({ ag: { ...w, v: 1 } })).toBeNull();
    expect(parseLobbyAd({ ag: { ...w, trk: 'x' } })).toBeNull();
    expect(parseLobbyAd({ ag: { ...w, trk: 999, p: 99, n: 'a\u0000'.repeat(20) } })).toEqual({ n: 'aaaaaaaaaaaa', p: 9, code: 'k7mq', st: 'open', trk: 17 });
  });
});

describe('motion plausibility', () => {
  it('bounds s by the previous packet and clamps x, v and meter', () => {
    expect(clampMotion(null, 0, 500, 0, 50, 10).s).toBe(500);
    expect(clampMotion(100, 66, 90, 0, 50, 10).s).toBe(95); // at most 5 m backwards
    const up = clampMotion(100, 66, 9999, 5, 500, 500);
    expect(up.s).toBeCloseTo(100 + 110 * 0.066 * 1.5 + 10, 6);
    expect(up).toMatchObject({ x: 2.5, v: 110, meter: 100 });
    expect(clampMotion(100, 2000, 9999, 0, 0, 0).s).toBeCloseTo(100 + 110 * 2 * 1.5 + 10, 6);
    expect(Number.isFinite(clampMotion(100, 10, NaN, NaN, NaN, NaN).s)).toBe(true);
  });
  it('presenceBytes counts UTF-8 bytes', () => {
    expect(presenceBytes({ a: 1 })).toBe(7);
    expect(presenceBytes({ a: 'é' })).toBe(10);
  });
});

describe('rx (reaction) field', () => {
  it('round-trips, keeps v at 2 and is optional', () => {
    const wire = encodeRoomPresence({ ...BASE, rx: { seq: 7, kind: 3 } });
    expect(wire['rx']).toEqual([7, 3]);
    expect(wire['v']).toBe(2);
    expect(parseRoomPresence(JSON.parse(JSON.stringify(wire)))!.rx).toEqual({ seq: 7, kind: 3 });
    expect(parseRoomPresence(encodeRoomPresence(BASE))!.rx).toBeNull();
    expect(encodeRoomPresence({ rx: null })).toEqual({ v: 2, rx: null });
  });

  it('requires the exact shape and clamps numbers', () => {
    expect(parseRx([1])).toBeNull();
    expect(parseRx([1, 2, 3])).toBeNull();
    expect(parseRx({ 0: 1, 1: 2, length: 2 })).toBeNull();
    expect(parseRx(['1', 2])).toBeNull();
    expect(parseRx([1, null])).toBeNull();
    expect(parseRx([NaN, 1])).toBeNull();
    expect(parseRx([1, 5])).toBeNull(); // unknown kinds are dropped, not remapped to the horn
    expect(parseRx([1, -1])).toBeNull();
    expect(parseRx([0, 1])).toEqual({ seq: 1, kind: 1 });
    expect(parseRx([2.6, 1.2])).toEqual({ seq: 3, kind: 1 });
    expect(parseRx([1e12, 4])).toEqual({ seq: 1e9, kind: 4 });
  });

  it('survives fuzz: null or in range, never throws, and never harms the rest of the presence', () => {
    let seed = 12345;
    const rnd = (): number => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
    const junk: unknown[] = [null, undefined, NaN, Infinity, -Infinity, 1e300, -1e300, 0, -1, 3, 4.5, 'x', '', true, [], {}, [1], [[]], { a: 1 }, () => 1, Symbol.iterator];
    const pick = (): unknown => (rnd() < 0.4 ? junk[Math.floor(rnd() * junk.length)] : Math.floor((rnd() - 0.3) * 20));
    const good = encodeRoomPresence({ ...BASE, g: G });
    for (let i = 0; i < 3000; i++) {
      const raw: unknown = rnd() < 0.2 ? pick() : rnd() < 0.5 ? [pick(), pick()] : [pick(), pick(), pick()].slice(0, Math.floor(rnd() * 4));
      const r = parseRx(raw);
      if (r) {
        expect(Number.isInteger(r.seq) && r.seq >= 1 && r.seq <= 1e9).toBe(true);
        expect(Number.isInteger(r.kind) && r.kind >= 0 && r.kind <= 4).toBe(true);
      }
      const msg = parseRoomPresence({ ...good, rx: raw });
      expect(msg).not.toBeNull();
      expect(msg!.n).toBe('ABCDEFGHIJKL');
    }
  });
});
