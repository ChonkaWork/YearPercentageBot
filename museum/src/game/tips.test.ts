import { describe, expect, it } from 'vitest';
import { guideFor } from '../ai/guide.ts';
import { UK, type TipId } from '../content/uk.ts';
import { forecast } from '../engine/preview.ts';
import { must, playing, scene, type Scene } from '../engine/testkit.ts';
import { viewFor } from '../engine/view.ts';
import type { GameState, Seat } from '../shared/types.ts';
import { playbackOf } from './playback.ts';
import { EDGE, GAP, markSeen, PER_TURN, placeTip, ringBox, tightHall, tipFor, tipSpot, union, type Box, type Hints } from './tips.ts';

const ALL = Object.keys(UK.tips) as TipId[];
const fresh: Hints = { off: false, seen: [] };
const but = (...ids: TipId[]): Hints => ({ off: false, seen: ALL.filter((x) => !ids.includes(x)) });
const idle = (o: Scene, hints: Hints, you: Seat = 0, given = 0): TipId | null => { const v = viewFor(scene(o), you); return tipFor({ at: 'idle', view: v, guide: v.yourTurn ? guideFor(v) : null, forecast: forecast(v), given }, hints); };
/** The tips on the way from one state to the next, each marked as seen. */
function along(a: GameState, b: GameState, hints: Hints, you: Seat = 0): TipId[] {
  const out: TipId[] = []; let h = hints;
  const view = viewFor(b, you);
  for (const step of playbackOf(viewFor(a, you), view)!) { const id = tipFor({ at: 'step', view, step, given: 0 }, h); if (id) { out.push(id); h = markSeen(h, id); } }
  return out;
}

describe('when a tip comes (docs/PLAN.md 3.4)', () => {
  it('playAll, choice, calm, buy, end: when the guide gets there', () => {
    expect(idle({ hands: [['mop', 'rag'], []] }, fresh)).toBe('playAll');
    expect(idle({ hands: [['rag'], []], mess: [2, 0, 0] }, fresh)).toBe('choice');
    expect(idle({ hands: [['rag', 'mop'], []] }, but('choice'))).toBeNull();
    expect(idle({ awake: { nature: ['bear', 0] }, pool: { str: 3 } }, fresh)).toBe('calm');
    expect(idle({ mess: [2, 4, 3], awake: { nature: ['bear', 0], antiq: ['baba', 6] }, open: ['gloves', 'coffee', 'cat', 'ladder'], pool: { coins: 4 } }, fresh)).toBe('buy');
    expect(idle({ awake: { nature: ['bear', 0] } }, fresh)).toBe('end');
  });
  it('risk: before everything else, when a hall can fall or is nearly full and can still grow', () => {
    const awake = { nature: ['boar', 0] as [string, number] };
    expect(idle({ mess: [9, 0, 0], awake, hands: [['mop'], []] }, fresh)).toBe('risk');
    expect(idle({ mess: [7, 0, 0], awake, hands: [['mop'], []] }, fresh)).toBe('risk');
    expect(idle({ mess: [6, 0, 0], awake, hands: [['mop'], []] }, fresh)).toBe('playAll');
    // the tip explains the red places, so the hall it points at has some
    const v = viewFor(scene({ mess: [0, 8, 9], awake: { antiq: ['baba', 0] }, events: ['hush'] }), 0);
    expect(tightHall(v, forecast(v))).toBe('antiq');
  });
  it('toss: from night 2 on, in the partner\'s turn, while I hold a card', () => {
    const o: Scene = { night: 2, turn: 1, hands: [['mop'], ['mop']] };
    expect(idle(o, fresh)).toBe('toss');
    expect(idle({ ...o, night: 1 }, fresh)).toBeNull();
    expect(idle({ ...o, tossed: true }, fresh)).toBeNull();
    expect(idle({ ...o, hands: [[], ['mop']] }, fresh)).toBeNull();
  });
  it('danger: after the first step of the museum', () => {
    const s = scene({ awake: { nature: ['boar', 0] } });
    expect(along(s, must(s, 0, { t: 'end' }), fresh)).toEqual(['danger']);
  });
  it('back: after the first exhibit has gone back', () => {
    const s = scene({ awake: { nature: ['boar', 0] }, pool: { str: 4 } });
    expect(along(s, must(s, 0, { t: 'calm', at: 'nature' }), fresh)).toEqual(['back']);
  });
  it('knack, pep, aide, roam: only when their night has them', () => {
    const cough: Scene = { who: ['stefa', 'hnat'] };
    const three = scene({ ...cough, night: 3 }); expect(along(three, must(three, 0, { t: 'end' }), but('knack'))).toEqual(['knack']);
    const one = scene(cough); expect(along(one, must(one, 0, { t: 'end' }), but('knack'))).toEqual([]);
    const four = scene({ night: 4, events: ['yawn'] }); expect(along(four, must(four, 0, { t: 'end' }), but('pep'))).toEqual(['pep']);
    const five = scene({ night: 5, hands: [['cat'], []] }); expect(along(five, must(five, 0, playing(five, 0, 'cat')), but('aide'))).toEqual(['aide']);
    const six = scene({ night: 6, roam: ['nature', 0] }); expect(along(six, must(six, 0, { t: 'end' }), but('roam'))).toEqual(['roam']);
  });
  it('each once, at most two a turn, and none when they are off', () => {
    const o: Scene = { hands: [['mop'], []] };
    expect(idle(o, markSeen(fresh, 'playAll'))).toBeNull();
    expect(markSeen(markSeen(fresh, 'playAll'), 'playAll').seen).toEqual(['playAll']);
    expect(idle(o, fresh, 0, PER_TURN - 1)).toBe('playAll');
    expect(idle(o, fresh, 0, PER_TURN)).toBeNull();
    expect(idle(o, { off: true, seen: [] })).toBeNull();
  });
});

describe('where it stands', () => {
  const cross = (top: number, h: number, b: Box): boolean => top < b.y + b.h && top + h > b.y;
  it('is wholly on the screen and never on its subject, wherever that is', () => {
    for (const H of [560, 640, 800]) for (const h of [110, 137, 150]) for (let y = 44; y + 24 < H; y += 7) for (const bh of [24, 44, 130, 150]) {
      if (y + bh > H) continue;
      for (const prefer of ['above', 'below'] as const) {
        const subject: Box = { x: 8, y, w: 112, h: bh };
        const { top, side } = placeTip(subject, [], h, H, prefer);
        expect(top).toBeGreaterThanOrEqual(EDGE);
        expect(top + h).toBeLessThanOrEqual(H - EDGE);
        expect(cross(top, h, subject), `${H} ${h} ${y} ${bh} ${prefer}`).toBe(false);
        // right beside it; at the edge of the screen it may come closer
        const gap = side === 'above' ? y - (top + h) : top - (y + bh);
        expect(gap).toBeGreaterThanOrEqual(0);
        expect(gap).toBeLessThanOrEqual(GAP);
      }
    }
  });
  it('goes to the other side when it would cover what has to stay in sight', () => {
    const subject: Box = { x: 8, y: 300, w: 100, h: 40 };
    expect(placeTip(subject, [], 120, 640, 'below').side).toBe('below');
    expect(placeTip(subject, [{ x: 0, y: 400, w: 360, h: 30 }], 120, 640, 'below').side).toBe('above');
  });
  it('keeps its ring on the screen', () => {
    expect(ringBox({ x: 0, y: 590, w: 360, h: 48 }, 360, 640)).toEqual({ x: 1, y: 587, w: 358, h: 52 });
    expect(union({ x: 0, y: 0, w: 10, h: 10 }, { x: 5, y: 20, w: 10, h: 10 })).toEqual({ x: 0, y: 0, w: 15, h: 30 });
  });
  it('has a place for every tip', () => {
    const v = viewFor(scene({ night: 6, roam: ['nature', 0] }), 0);
    for (const id of ALL) expect(tipSpot(id, v, null, forecast(v), null).ids.length, id).toBeGreaterThan(0);
  });
});
