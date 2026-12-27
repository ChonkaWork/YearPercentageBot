// The moving part of a playback (docs/PLAN.md 6): whatever leaves one place for another flies over the table, and a tap
// anywhere jumps to the end. The table itself is drawn by GameScreen from `play.table`. Always mounted by App.
import { useLayoutEffect, useRef, useState, type ReactElement, type ReactNode } from 'react';
import { CakeCard, JobCard, PersonCard } from '../../art/theme';
import { isCake, roleOf, taskOf } from '../../content/cards';
import { taskName } from '../../content/theme/uk';
import { layoutFor } from '../../game/layout';
import { pipsOf } from '../../game/pick';
import { reducedMotion } from '../../platform';
import { useViewport } from '../../platform/useViewport';
import type { CardId, Seat } from '../../shared/types';
import { useApp, type PlayStep } from '../../state/store';
import { startedAt, stopPlayback } from './playbackControl';

interface Box { x: number; y: number; w: number; h: number }
interface Flyer {
  key: string;
  node: ReactNode;
  at: Box;                       // where the node is laid out
  frames: Keyframe[];
  delay: number;
  dur: number;
}

const boxOf = (testId: string): Box | null => {
  const r = document.querySelector(`[data-testid="${testId}"]`)?.getBoundingClientRect();
  return r && r.width > 0 ? { x: r.left, y: r.top, w: r.width, h: r.height } : null;
};

/** The transform that takes a box laid out at `at` to the centre of `to`, scaled by `s`. */
const to = (at: Box, b: Box, s: number, turn = 0): string =>
  `translate(${Math.round(b.x + b.w / 2 - at.x - at.w / 2)}px, ${Math.round(b.y + b.h / 2 - at.y - at.h / 2)}px) rotate(${turn}deg) scale(${s})`;

function flyersOf(p: PlayStep, cardW: number, cardH: number, jobW: number): Flyer[] {
  const e = p.entry;
  const out: Flyer[] = [];
  const k = 1 / p.speed;
  const card = (id: CardId): ReactNode => (isCake(id) ? <CakeCard width={cardW} height={cardH} /> : <PersonCard id={id} width={cardW} height={cardH} />);
  const slot = (row: CardId[], id: CardId): Box | null => {
    const i = row.slice(-8).indexOf(id);
    return i < 0 ? null : boxOf(`row-slot-${i}`);
  };
  const cell = (seat: Seat, id: CardId): Box | null => boxOf(`${seat === p.you ? 'home' : 'opp'}-${roleOf(id)}`);
  const push = (key: string, node: ReactNode, at: Box, frames: Keyframe[], delay: number, dur: number): void => {
    out.push({ key: `${p.n}-${key}`, node, at, frames, delay: delay * k, dur: dur * k });
  };

  // the crew (or those for whom there is no room) waddles from the fire back to the path
  const walk = (seat: Seat, cards: CardId[], wait: number): void => {
    cards.forEach((id, i) => {
      const from = cell(seat, id);
      const dest = slot(p.table.row, id);
      if (!from || !dest) return;
      const mid = { x: (from.x + dest.x) / 2, y: (from.y + dest.y) / 2, w: (from.w + dest.w) / 2, h: (from.h + dest.h) / 2 };
      push(`walk-${id}`, card(id), dest, [
        { transform: to(dest, from, .4), opacity: 0 },
        { transform: to(dest, from, .5, -3), opacity: 1, offset: .2 },
        { transform: to(dest, mid, .75, 3), opacity: 1, offset: .6 },
        { transform: 'none', opacity: 1 },
      ], wait + i * 80, 250);
    });
  };

  if (e.k === 'call') {
    e.cards.forEach((id, i) => {
      const from = slot(p.prev.row, id);
      const dest = cell(e.seat, id);
      if (from && dest) push(`call-${id}`, card(id), from, [{ transform: 'none', opacity: 1 }, { transform: to(from, dest, .3), opacity: .4 }], i * 80, 300);
    });
  } else if (e.k === 'lure') {
    const cake = slot(p.prev.row, e.cake);
    if (cake) push('cake', card(e.cake), cake, [{ transform: 'none', opacity: 1 }, { transform: 'scale(.05) rotate(120deg)', opacity: 0 }], 0, 250);
    const from = cell(e.seat === 0 ? 1 : 0, e.card);
    const dest = cell(e.seat, e.card);
    if (from && dest) {
      const at = { x: from.x + from.w / 2 - 28, y: from.y + from.h / 2 - 27, w: 56, h: 54 };
      push('guest', <PersonCard id={e.card} width={56} />, at, [{ transform: 'none' }, { transform: to(at, { x: (from.x + dest.x) / 2, y: (from.y + dest.y) / 2, w: (from.w + dest.w) / 2, h: (from.h + dest.h) / 2 }, 1.4) }, { transform: to(at, dest, .8) }], 0, 450);
    }
  } else if (e.k === 'task') {
    const from = boxOf(`task-slot-${e.slot}`);
    const score = boxOf('btn-score');
    if (from && score) {
      const task = taskOf(e.task);
      const pips = pipsOf(task, e.crew);
      const at = { x: from.x + (from.w - jobW) / 2, y: from.y, w: jobW, h: from.h };
      push('job', <JobCard name={taskName(e.task)} points={e.points} crew={pips.crew} have={pips.have} width={jobW} hot />, at, [
        { transform: 'none', opacity: 1 },
        { transform: 'scale(1.12) rotateX(180deg)', opacity: 1, offset: .35 },
        { transform: to(at, score, .2), opacity: .2 },
      ], 0, 500);
    }
    walk(e.seat, e.crew, 200);
  } else if (e.k === 'back') {
    walk(e.seat, e.cards, 0);
  } else if (e.k === 'arrive') {
    const sun = boxOf('sun-bar');
    const dest = slot(p.table.row, e.card);
    if (sun && dest) push(`arrive-${e.card}`, card(e.card), dest, [{ transform: to(dest, { x: sun.x + sun.w - 44, y: sun.y, w: 36, h: sun.h }, .25), opacity: 0 }, { opacity: 1, offset: .3 }, { transform: 'none', opacity: 1 }], 0, 250);
  }

  // whom a full path pushes out: they slide left and fade
  const taken = e.k === 'call' ? e.cards : e.k === 'lure' ? [e.cake] : [];
  for (const id of p.prev.row) {
    if (p.table.row.includes(id) || taken.includes(id)) continue;
    const from = slot(p.prev.row, id);
    if (from) push(`leave-${id}`, card(id), from, [{ transform: 'none', opacity: 1 }, { transform: `translateX(${-from.w}px) rotate(-6deg)`, opacity: 0 }], 0, 250);
  }
  return out;
}

function Fly({ f }: { f: Flyer }): ReactElement {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    ref.current?.animate?.(f.frames, { delay: f.delay, duration: f.dur, fill: 'both', easing: 'ease-in-out' });
  }, [f]);
  return <div ref={ref} className="pb-fly" style={{ left: f.at.x, top: f.at.y, width: f.at.w, height: f.at.h }}>{f.node}</div>;
}

export function Playback(): ReactElement | null {
  const play = useApp((s) => s.play);
  const vp = useViewport();
  const [flyers, setFlyers] = useState<Flyer[]>([]);
  // after GameScreen has drawn the step, so that every place to fly to is there
  useLayoutEffect(() => {
    if (!play || reducedMotion()) { setFlyers([]); return; }
    const L = layoutFor(vp.w, vp.h);
    setFlyers(flyersOf(play, L.cardW, L.cardH, L.jobW));
  }, [play?.n, !play]);        // eslint-disable-line react-hooks/exhaustive-deps
  if (!play) return null;
  return (
    <div className="pb-layer" data-testid="playback" data-step={play.entry.k} onClick={() => { if (Date.now() - startedAt > 350) stopPlayback(); }}>
      {flyers.map((f) => <Fly key={f.key} f={f} />)}
    </div>
  );
}
