import { describe, expect, it } from 'vitest';
import { SEG_LEN } from './constants';
import { approach, clamp, easeInOut, wrap } from './math';
import { hashString, mulberry32 } from './rng';
import { buildTrack, curveAt, heightAt, maxCurveAhead, segIndex } from './track';
import { makeEntries, makeTestTrackDef } from './testkit';
import { parseFlags } from './flags';

describe('rng', () => {
  it('is deterministic for a seed', () => {
    const a = mulberry32(123);
    const b = mulberry32(123);
    for (let i = 0; i < 100; i++) expect(a.next()).toBe(b.next());
    expect(mulberry32(1).next()).not.toBe(mulberry32(2).next());
  });
  it('int and range stay in bounds', () => {
    const r = mulberry32(7);
    for (let i = 0; i < 500; i++) {
      const n = r.int(5);
      expect(n).toBeGreaterThanOrEqual(0);
      expect(n).toBeLessThan(5);
      const v = r.range(2, 3);
      expect(v).toBeGreaterThanOrEqual(2);
      expect(v).toBeLessThan(3);
    }
  });
  it('fork is independent of the parent and of other labels', () => {
    const p = mulberry32(99);
    const f1 = p.fork('a');
    const before = p.state();
    const seqA = [f1.next(), f1.next(), f1.next()];
    expect(p.state()).toBe(before);
    p.next();
    p.next();
    const f2 = mulberry32(99).fork('a');
    expect([f2.next(), f2.next(), f2.next()]).toEqual(seqA);
    const g = mulberry32(99).fork('b');
    expect(g.next()).not.toBe(seqA[0]);
  });
  it('hashString is FNV-1a 32-bit', () => {
    expect(hashString('')).toBe(0x811c9dc5);
    expect(hashString('a')).toBe(0xe40c292c);
    expect(hashString('foobar')).toBe(0xbf9cf968);
  });
});

describe('math', () => {
  it('clamp, approach, wrap, ease', () => {
    expect(clamp(5, 0, 1)).toBe(1);
    expect(clamp(-5, 0, 1)).toBe(0);
    expect(approach(0, 10, 3)).toBe(3);
    expect(approach(10, 0, 3)).toBe(7);
    expect(approach(1, 2, 5)).toBe(2);
    expect(wrap(-1, 10)).toBe(9);
    expect(wrap(23, 10)).toBe(3);
    expect(easeInOut(0)).toBe(0);
    expect(easeInOut(1)).toBe(1);
    expect(easeInOut(0.5)).toBeCloseTo(0.5);
  });
});

describe('track', () => {
  const def = makeTestTrackDef();
  const track = buildTrack(def);

  it('has the expected length and closed heights', () => {
    expect(track.segCount).toBe(520);
    expect(track.length).toBe(520 * SEG_LEN);
    expect(track.y.length).toBe(521);
    expect(track.y[track.segCount]).toBe(0);
    expect(track.y[0]).toBe(0);
  });

  it('eases curves in and out symmetrically', () => {
    const t = buildTrack(makeTestTrackDef([
      { len: 40, curve: 4, dy: 0 },
      { len: 40, curve: 0, dy: 0 },
    ]));
    expect(t.curve[0]).toBeCloseTo(0);
    expect(t.curve[20]).toBeCloseTo(4);
    // the middle holds
    expect(t.curve[15]).toBeCloseTo(4);
    expect(t.curve[5]).toBeGreaterThan(0);
    expect(t.curve[5]).toBeLessThan(4);
    // segment k and n-k share a multiplier
    expect(t.curve[3]).toBeCloseTo(t.curve[37], 5);
    expect(t.curve[8]).toBeCloseTo(t.curve[32], 5);
    expect(t.curve[38]).toBeLessThan(t.curve[30]);
  });

  it('reports the sharpest segment', () => {
    expect(Math.abs(track.curve[track.maxCurveSeg])).toBeCloseTo(3, 5);
  });

  it('throws on bad input', () => {
    expect(() => buildTrack(makeTestTrackDef([{ len: 3, curve: 0, dy: 0 }, { len: 10, curve: 0, dy: 0 }]))).toThrow();
    expect(() => buildTrack(makeTestTrackDef([{ len: 10, curve: 0, dy: 5 }, { len: 10, curve: 0, dy: 0 }]))).toThrow();
  });

  it('segIndex wraps for negative and large s', () => {
    expect(segIndex(track, 0)).toBe(0);
    expect(segIndex(track, 3.99)).toBe(0);
    expect(segIndex(track, 4)).toBe(1);
    expect(segIndex(track, -1)).toBe(track.segCount - 1);
    expect(segIndex(track, -64)).toBe(track.segCount - 16);
    expect(segIndex(track, track.length + 8)).toBe(2);
    expect(segIndex(track, 3 * track.length - 0.0001)).toBe(track.segCount - 1);
  });

  it('heightAt is continuous including across the lap seam', () => {
    let prev = heightAt(track, -50);
    for (let s = -49.5; s < track.length + 50; s += 0.5) {
      const h = heightAt(track, s);
      expect(Math.abs(h - prev)).toBeLessThan(0.3);
      prev = h;
    }
    expect(heightAt(track, 0)).toBeCloseTo(heightAt(track, track.length));
    expect(heightAt(track, 2)).toBeCloseTo((track.y[0] + track.y[1]) / 2);
  });

  it('curveAt and maxCurveAhead', () => {
    expect(curveAt(track, 10)).toBe(0);
    expect(maxCurveAhead(track, 0, 100)).toBe(0);
    expect(maxCurveAhead(track, 0, 4 * 200)).toBeGreaterThan(2.9);
    // looks across the seam
    expect(maxCurveAhead(track, track.length - 8, 200)).toBe(0);
    expect(maxCurveAhead(track, track.length - 8, 400)).toBeGreaterThan(0);
  });
});

describe('testkit', () => {
  it('makes 8 entries per mode', () => {
    const solo = makeEntries('solo');
    expect(solo).toHaveLength(8);
    expect(solo.filter((e) => e.paceIndex === -1)).toHaveLength(1);
    const coop = makeEntries('coop');
    expect(coop).toHaveLength(8);
    expect(coop.filter((e) => e.paceIndex === -1)).toHaveLength(2);
    expect(coop.filter((e) => e.isPartner)).toHaveLength(1);
  });
});

describe('parseFlags', () => {
  it('has safe defaults', () => {
    const f = parseFlags('');
    expect(f).toEqual({ debug: false, net: 'auto', lag: 0, jitter: 0, drop: 0, slot: '', harness: '', track: '', seed: null });
  });
  it('parses known flags and rejects bad ones', () => {
    const f = parseFlags('?debug&net=local&lag=120&jitter=40&drop=0.05&slot=ab1&harness=render&track=ochre-2&seed=42');
    expect(f).toEqual({ debug: true, net: 'local', lag: 120, jitter: 40, drop: 0.05, slot: 'ab1', harness: 'render', track: 'ochre-2', seed: 42 });
    const g = parseFlags('?net=bogus&lag=abc&drop=9&slot=BAD!&harness=x&track=../x&seed=zz');
    expect(g.net).toBe('auto');
    expect(g.lag).toBe(0);
    expect(g.drop).toBe(1);
    expect(g.slot).toBe('');
    expect(g.harness).toBe('');
    expect(g.track).toBe('');
    expect(g.seed).toBeNull();
  });
});
