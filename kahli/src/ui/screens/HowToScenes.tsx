// The five live examples of the how-to (docs/PLAN.md 3.7). Each is a 328x150 scene built from the real <Tile>, plays by itself in a
// 3 s loop and restarts when tapped; scene 2 also reacts to a tap on the fish. Under reduced motion each shows its last still.
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactElement, type ReactNode } from 'react';
import { Tile } from '../../art/Tile';
import { RULES } from '../../content/rules';
import { UK } from '../../content/uk';
import { scoreAt } from '../../engine/rules';
import { reducedMotion } from '../../platform';
import type { Color } from '../../shared/types';

export const SCENE_W = 328;
export const SCENE_H = 150;

/** A loop of phases: `durs[i]` ms in phase i, then the next, then round again. `goto` jumps (and the clock goes on from there). */
export function useTimeline(durs: readonly number[]): { phase: number; replay(): void; goto(p: number): void } {
  const reduced = useMemo(() => reducedMotion(), []);
  const last = durs.length - 1;
  const [st, setSt] = useState({ phase: reduced ? last : 0, n: 0 });
  const phaseRef = useRef(st.phase);
  useEffect(() => {
    if (reduced) return;
    let i = st.phase;
    phaseRef.current = i;
    let t = 0;
    const go = (): void => {
      t = window.setTimeout(() => { i = (i + 1) % durs.length; phaseRef.current = i; setSt((s) => ({ ...s, phase: i })); go(); }, durs[i]);
    };
    go();
    return () => clearTimeout(t);
  }, [st.n]);   // eslint-disable-line react-hooks/exhaustive-deps
  return { phase: st.phase, replay: () => setSt((s) => ({ phase: reduced ? last : 0, n: s.n + 1 })), goto: (p) => setSt((s) => ({ phase: p, n: s.n + 1 })) };
}

interface Pos { x: number; y: number }
const at = (p: Pos, extra: CSSProperties = {}): CSSProperties => ({ transform: `translate(${p.x}px, ${p.y}px)`, ...extra });

function Stage({ id, phase, onTap, children, tone = 'lime' }: { id: string; phase: number; onTap?: () => void; children: ReactNode; tone?: 'lime' | 'wood' }): ReactElement {
  return (
    <div className={'scene ' + tone + (phase === 0 ? ' rewind' : '')} data-testid={`howto-scene-${id}`} data-phase={phase} onClick={onTap} role="img" aria-label={UK.how.find((h) => h.id === id)?.ex}>
      {children}
    </div>
  );
}

const Label = ({ x, y, children, w }: { x: number; y: number; children: ReactNode; w?: number }): ReactElement => (
  <span className="sc-label" style={{ left: x, top: y, width: w }}>{children}</span>
);

/** A set or faint tile of a stove drawn at `cell` px. */
function StoveTiles({ x0, y0, cell, set }: { x0: number; y0: number; cell: number; set: Set<string> }): ReactElement {
  const gap = 2;
  const out: ReactElement[] = [];
  for (let r = 0; r < 5; r++) {
    for (let c = 0; c < 5; c++) {
      const kind = RULES.layout[r][c];
      out.push(
        <span key={`${r}-${c}`} className="sc-abs" style={{ left: x0 + c * (cell + gap), top: y0 + r * (cell + gap), width: cell, height: cell }}>
          <Tile kind={kind} size={cell} seed={r * 5 + c} state={set.has(`${r}-${c}`) ? 'normal' : 'faint'} />
        </span>,
      );
    }
  }
  return <>{out}</>;
}

const cellXY = (x0: number, y0: number, cell: number, r: number, c: number): Pos => ({ x: x0 + c * (cell + 2), y: y0 + r * (cell + 2) });
const wallOf = (set: Set<string>): (Color | null)[][] => RULES.layout.map((row, r) => row.map((k, c) => (set.has(`${r}-${c}`) ? k : null)));

/** The gold outline of the cells (r0..r1, c0..c1) of a stove. */
function Ring({ x0, y0, cell, r0, r1, c0, c1, on }: { x0: number; y0: number; cell: number; r0: number; r1: number; c0: number; c1: number; on: boolean }): ReactElement {
  const p = cellXY(x0, y0, cell, r0, c0);
  return <span className={'sc-ring' + (on ? ' on' : '')} style={{ left: p.x - 2, top: p.y - 2, width: (c1 - c0 + 1) * (cell + 2) + 0, height: (r1 - r0 + 1) * (cell + 2) + 0 }} />;
}

// ---------------------------------------------------------------- 1. goal: a stove with nine tiles, a new one drops in, «+3»
const GOAL_SET = new Set(['0-0', '0-1', '1-1', '1-2', '2-1', '2-2', '3-1', '4-3', '4-4']);
const GOAL_NEW: [number, number] = [2, 3];

function GoalScene(): ReactElement {
  const { phase, replay } = useTimeline([700, 800, 1000, 500]);
  const cell = 26;
  const x0 = (SCENE_W - (5 * cell + 8)) / 2;
  const y0 = 6;
  const wall = wallOf(new Set([...GOAL_SET, `${GOAL_NEW[0]}-${GOAL_NEW[1]}`]));
  const pts = scoreAt(wall, GOAL_NEW[0], GOAL_NEW[1]).points;
  const dest = cellXY(x0, y0, cell, GOAL_NEW[0], GOAL_NEW[1]);
  const landed = phase >= 1;
  return (
    <Stage id="goal" phase={phase} onTap={replay}>
      <div className="sc-board" style={{ left: x0 - 5, top: y0 - 5, width: 5 * cell + 8 + 10, height: 5 * cell + 8 + 10 }} />
      <StoveTiles x0={x0} y0={y0} cell={cell} set={GOAL_SET} />
      <Ring x0={x0} y0={y0} cell={cell} r0={GOAL_NEW[0]} r1={GOAL_NEW[0]} c0={1} c1={GOAL_NEW[1]} on={phase >= 2 && phase < 3} />
      <span className="sc-abs sc-fly" style={at(landed ? dest : { x: dest.x, y: -34 }, { opacity: landed ? 1 : 0, zIndex: 3 })}><Tile kind={RULES.layout[GOAL_NEW[0]][GOAL_NEW[1]]} size={cell} seed={77} /></span>
      <span className="sc-pop" style={at({ x: dest.x + cell + 6, y: dest.y - (phase === 2 ? 8 : phase === 3 ? 22 : -2) }, { opacity: phase === 2 ? 1 : 0 })}>+{pts}</span>
    </Stage>
  );
}

// ---------------------------------------------------------------- 2. pick: one tray and the middle; the fish go to a shelf, the rest slide to the middle
const TRAY_KINDS: Color[] = ['ochre', 'terra', 'cobalt', 'cobalt'];

function PickScene({ id }: { id: string }): ReactElement {
  const { phase, replay, goto } = useTimeline([1000, 600, 1300, 100]);
  const t = 40;
  const tray: Pos = { x: 6, y: 32 };
  const slot = (i: number): Pos => ({ x: tray.x + 4 + (i % 2) * (t + 4), y: tray.y + 4 + Math.floor(i / 2) * (t + 4) });
  const mid = (i: number): Pos => ({ x: 112 + i * 44, y: 62 });
  const shelf = (i: number): Pos => ({ x: 232 + i * 44, y: 62 });
  const fish = [2, 3];
  const lifted = phase === 1;
  const flown = phase >= 2;
  const where = (i: number): Pos => {
    if (i === 0) return flown ? mid(0) : slot(i);
    if (i === 1) return flown ? mid(1) : slot(i);
    const s = shelf(i - 2);
    return flown ? s : { ...slot(i), y: slot(i).y - (lifted ? 5 : 0) };
  };
  const tapFish = (e: React.MouseEvent): void => { e.stopPropagation(); goto(phase === 0 ? 1 : 0); };
  return (
    <Stage id={id} phase={phase} tone="wood" onTap={replay}>
      <Label x={8} y={12}>{UK.zoneTrays}</Label>
      <Label x={108} y={12}>{UK.zoneCenter}</Label>
      <Label x={232} y={12}>{UK.zoneShelves}</Label>
      <span className="sc-abs sc-tray" style={{ left: tray.x, top: tray.y, width: 2 * t + 12, height: 2 * t + 12 }} />
      <span className="sc-abs sc-mid" style={{ left: 102, top: 32, width: 124, height: 2 * t + 12 }} />
      {[0, 1].map((i) => <span key={i} className="sc-abs sc-sock" style={{ left: 232 + i * 44, top: 62, width: t, height: t }} />)}
      {TRAY_KINDS.map((k, i) => {
        const fishTile = fish.includes(i);
        return (
          <span key={i} className={'sc-abs sc-fly' + (fishTile && lifted ? ' lifted' : !fishTile && lifted ? ' tilt' : '')} style={at(where(i), { zIndex: fishTile ? 3 : 2 })}>
            <Tile kind={k} size={t} seed={i + 40} />
          </span>
        );
      })}
      <button type="button" className="sc-hit" data-testid="howto-fish" aria-label={UK.how[1].ex} onClick={tapFish}
        style={{ left: tray.x + 2, top: tray.y + 4 + t + 4 - 2, width: 2 * t + 8, height: 44 }} />
    </Stage>
  );
}

// ---------------------------------------------------------------- 3. shelf: three tiles, a shelf of two, the third breaks
function ShelfScene(): ReactElement {
  const { phase, replay } = useTimeline([900, 800, 900, 400]);
  const t = 38;
  const hand = (i: number): Pos => ({ x: 12 + i * 44, y: 24 });
  const shelf = (i: number): Pos => ({ x: 186 + i * 42, y: 24 });          // i = 0 is the cell next to the stove
  const sx = (SCENE_W - 7 * 42 + 4) / 2;
  const slot = (i: number): Pos => ({ x: sx + i * 42, y: 90 });
  const dest = (i: number): Pos => (phase < 1 ? hand(i) : i === 0 ? shelf(1) : i === 1 ? shelf(0) : phase >= 2 ? slot(0) : { x: hand(2).x, y: hand(2).y });
  return (
    <Stage id="shelf" phase={phase} onTap={replay}>
      <Label x={186} y={8}>{UK.zoneShelves}</Label>
      <Label x={sx} y={72}>{UK.zoneFloor}</Label>
      {[0, 1].map((i) => <span key={i} className="sc-abs sc-sock lime" style={{ left: 186 + i * 42, top: 24, width: t, height: t }} />)}
      <span className="sc-arrow" style={{ left: 186 + 2 * 42 - 2, top: 24 + t / 2 - 5 }} />
      {RULES.floor.map((n, i) => (
        <span key={i} className="sc-abs sc-slot" style={{ left: sx + i * 42, top: 90, width: t, height: t }}>
          <b className={'pen' + (i === 0 && phase >= 2 ? ' hot' : '')} style={{ top: t + 2 }}>−{n}</b>
        </span>
      ))}
      {[0, 1, 2].map((i) => (
        <span key={i} className="sc-abs sc-fly" style={at(dest(i), { zIndex: 3 })}>
          <Tile kind="ochre" size={t} seed={i + 9} state={i === 2 && phase >= 2 ? 'broken' : 'normal'} />
        </span>
      ))}
    </Stage>
  );
}

// ---------------------------------------------------------------- 4. round: a full shelf sets one tile into the stove, the others go to the box
const ROUND_SET = new Set(['2-0', '2-1', '1-2', '4-4']);

function RoundScene(): ReactElement {
  const { phase, replay } = useTimeline([900, 800, 900, 400]);
  const cell = 22;
  const x0 = 196;
  const y0 = 19;
  const row = 2;
  const col = 2;
  const kind = RULES.layout[row][col];
  const wall = wallOf(new Set([...ROUND_SET, `${row}-${col}`]));
  const sc = scoreAt(wall, row, col);
  const rowY = y0 + row * (cell + 2);
  const shelfX = (i: number): number => 102 + i * (cell + 2);               // i = 2 is next to the stove
  const dest = cellXY(x0, y0, cell, row, col);
  const done = phase >= 2;
  return (
    <Stage id="round" phase={phase} onTap={replay}>
      <Label x={98} y={y0 - 16}>{UK.zoneShelves}</Label>
      <Label x={x0} y={y0 - 16}>{UK.zoneStove}</Label>
      <div className="sc-board" style={{ left: x0 - 5, top: y0 - 5, width: 5 * cell + 8 + 10, height: 5 * cell + 8 + 10 }} />
      <StoveTiles x0={x0} y0={y0} cell={cell} set={ROUND_SET} />
      {[0, 1, 2].map((i) => <span key={i} className="sc-abs sc-sock lime" style={{ left: shelfX(i), top: rowY, width: cell, height: cell }} />)}
      <span className={'sc-arrow' + (phase >= 1 ? ' gold' : '')} style={{ left: shelfX(2) + cell + 3, top: rowY + cell / 2 - 4 }} />
      <Ring x0={x0} y0={y0} cell={cell} r0={row} r1={row} c0={0} c1={col} on={phase >= 1 && phase < 3} />
      <Ring x0={x0} y0={y0} cell={cell} r0={1} r1={row} c0={col} c1={col} on={phase >= 1 && phase < 3} />
      {[0, 1, 2].map((i) => {
        const home: Pos = { x: shelfX(i), y: rowY };
        const p = i === 2 ? (done ? dest : home) : done ? { x: home.x - 16, y: home.y + 26 } : home;
        return (
          <span key={i} className="sc-abs sc-fly" style={at(p, { opacity: i === 2 || !done ? 1 : 0, zIndex: 3 })}>
            <Tile kind={kind} size={cell} seed={i + 21} />
          </span>
        );
      })}
      <span className="sc-sum" style={{ opacity: done ? 1 : 0, left: 14, top: 92 }}>{sc.h} + {sc.v} = {sc.points}</span>
    </Stage>
  );
}

// ---------------------------------------------------------------- 5. end: a finished stove, a row +2, a column +7, the five fish +10
function EndScene(): ReactElement {
  const { phase, replay } = useTimeline([600, 800, 800, 800]);
  const cell = 21;
  const x0 = (SCENE_W - (5 * cell + 8)) / 2;
  const y0 = 29;
  const all = new Set<string>();
  for (let r = 0; r < 5; r++) for (let c = 0; c < 5; c++) all.add(`${r}-${c}`);
  const fishCells: [number, number][] = [];
  RULES.layout.forEach((row, r) => row.forEach((k, c) => { if (k === 'cobalt') fishCells.push([r, c]); }));
  const R = 1;
  const C = 3;
  const rowP = cellXY(x0, y0, cell, R, 4);
  const colP = cellXY(x0, y0, cell, 0, C);
  const w = 5 * cell + 8;
  return (
    <Stage id="end" phase={phase} onTap={replay}>
      <div className="sc-board" style={{ left: x0 - 5, top: y0 - 5, width: w + 10, height: w + 10 }} />
      <StoveTiles x0={x0} y0={y0} cell={cell} set={all} />
      <Ring x0={x0} y0={y0} cell={cell} r0={R} r1={R} c0={0} c1={4} on={phase === 1} />
      <Ring x0={x0} y0={y0} cell={cell} r0={0} r1={4} c0={C} c1={C} on={phase === 2} />
      {fishCells.map(([r, c]) => <Ring key={`${r}${c}`} x0={x0} y0={y0} cell={cell} r0={r} r1={r} c0={c} c1={c} on={phase === 3} />)}
      <span className="sc-bonus" style={{ left: rowP.x + cell + 10, top: rowP.y - 1, opacity: phase === 1 ? 1 : 0 }}>+{RULES.bonusRow}</span>
      <span className="sc-bonus" style={{ left: colP.x - 2, top: 1, opacity: phase === 2 ? 1 : 0 }}>+{RULES.bonusCol}</span>
      <span className="sc-bonus" style={{ left: 22, top: 62, opacity: phase === 3 ? 1 : 0 }}>+{RULES.bonusColor}</span>
    </Stage>
  );
}

export function HowToScene({ id }: { id: string }): ReactElement | null {
  switch (id) {
    case 'goal': return <GoalScene />;
    case 'pick': return <PickScene id="pick" />;
    case 'shelf': return <ShelfScene />;
    case 'round': return <RoundScene />;
    case 'end': return <EndScene />;
    default: return null;
  }
}
