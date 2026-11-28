// The reveal stage (PLAN-V2 6.5): one board on stage (or both side by side for ribbons, quests and the total), a title, a counter,
// and the vehicle riding the longest road or rail. All state comes from the reveal player; this file only draws it and owns the
// frame loop (it feeds the player the clock and writes the vehicle's transforms).
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { castleFullText, fmt2, UK2 } from '../../content2/uk2';
import { netPoints } from '../../engine2';
import type { RevealPlayer, StageView } from '../../game2/revealPlayer';
import type { RevealStep } from '../../game2/revealScript';
import type { Seat } from '../../shared/types';
import type { Final2, Game2State } from '../../shared/types2';
import { Board2 } from '../board/Board2';
import { cellX, cellY, MID } from '../board/geometry2';
import { ParticlePool, STEAM } from '../../ui/train/particles';
import { VehicleLayer, type VehicleLayerData } from '../vehicles/VehicleLayer';
import { fillSprite, newSprite } from '../vehicles/vehicleRun';
import { catTitle } from './Ledger';
import { QuestsPanel, RibbonsPanel, TotalPanel } from './RevealPanels';

/** The vehicles are drawn larger than on the play board: the stage board is the whole show. */
const VEHICLE_SCALE = 1.7;

export interface RevealStageProps {
  g: Game2State;
  fin: [Final2, Final2];
  seat: Seat;
  names: [string, string];
  player: RevealPlayer;
  onSkip(): void;
}

/** Owns the frame loop: ticks the player, moves the vehicle sprite and the steam. Returns what the layer needs. */
function useStageClock(player: RevealPlayer) {
  const subs = useRef(new Set<() => void>());
  const [version, setVersion] = useState(0);
  const data = useMemo<VehicleLayerData>(() => ({ sprites: [], pops: [], highlights: [], shimmers: [], pool: new ParticlePool(28) }), []);
  const subscribeFrame = useCallback((fn: () => void) => { subs.current.add(fn); return () => { subs.current.delete(fn); }; }, []);
  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    let curId = 0;
    let puff = 0;
    const loop = (now: number): void => {
      const dt = Math.min(64, Math.max(0, now - last));
      last = now;
      player.tick(dt);
      const v = player.view();
      if (v.vehicleId !== curId) {
        curId = v.vehicleId;
        data.sprites = v.vehicle ? [newSprite(`rv${curId}`, v.vehicle.net)] : [];
        data.pool.clear();
        setVersion((x) => x + 1);
      }
      if (v.vehicle && data.sprites[0]) {
        const sp = fillSprite(v.vehicle, data.sprites[0]);
        sp.scale = VEHICLE_SCALE;
        puff += dt;
        if (puff > 110 && v.vehicle.run.v > 5) {
          puff = 0;
          const a = (sp.angle * Math.PI) / 180;
          if (sp.net === 'rail') data.pool.emit(STEAM, sp.x - Math.cos(a) * 26, sp.y - Math.sin(a) * 26 - 8, -Math.cos(a) * 10, -22, 700, 1);
        }
      }
      data.pool.step(dt);
      for (const f of subs.current) f();
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [player, data]);
  return { data, subscribeFrame, version };
}

function counterText(step: RevealStep, view: StageView): string {
  const v = step.visual;
  switch (v.t) {
    case 'castle':
      if (view.sparkle) return castleFullText();
      return fmt2(UK2.revWindows, { n: view.castleLit });
    case 'network': {
      const n = view.exitsLit.length;
      return n < 2 ? '…' : fmt2(UK2.revStops, { n, p: netPoints(n) });
    }
    case 'networksRest': return v.count === 0 ? UK2.revNoNetworks : fmt2(UK2.revNetworksRest, { n: v.count, p: v.points });
    case 'line': return v.cells.length === 0 ? UK2.revNoLine : fmt2(UK2.revCells, { n: view.counted });
    case 'loose': return v.ends.length === 0 ? (view.landed ? UK2.revLooseNone : '…') : fmt2(UK2.revLooseCount, { n: view.loose, p: view.loose });
    default: return '';
  }
}

const Sparkles = () => (
  <div className="rv-sparkles" aria-hidden="true">
    {Array.from({ length: 10 }, (_, i) => <i key={i} style={{ ['--i' as string]: i }} />)}
  </div>
);

export function RevealStage({ g, fin, seat, names, player, onSkip }: RevealStageProps) {
  const view = useSyncExternalStore(player.subscribe, player.view, player.view);
  const { data, subscribeFrame, version } = useStageClock(player);
  const step = view.step as RevealStep;
  const opp: Seat = seat === 0 ? 1 : 0;
  const v = step.visual;
  const single = step.seat !== null;
  const stageSeat: Seat = step.seat ?? seat;

  // ---- the single board
  const pieces = g.players[stageSeat].pieces;
  const castleCells = fin[stageSeat].castle.cells;
  const single_props = useMemo(() => {
    const p: { litWindows: number[]; highlight: { cells: number[]; tone: 'rail' | 'road' | 'gold' | 'castle' } | null; litExits: number[]; looseMarks: { cell: number; dir: 0 | 1 | 2 | 3 }[] } = {
      litWindows: castleCells, highlight: null, litExits: [], looseMarks: [],
    };
    if (v.t === 'castle') {
      const lit = v.cells.slice(0, view.castleLit);
      p.litWindows = lit;
      p.highlight = { cells: lit, tone: 'castle' };
    } else if (v.t === 'network') {
      p.highlight = { cells: v.wave.slice(0, view.flood).map((w) => w.cell), tone: 'gold' };
      p.litExits = view.exitsLit;
    } else if (v.t === 'line') {
      p.highlight = { cells: v.cells.slice(0, view.counted), tone: v.net };
    } else if (v.t === 'loose') {
      p.looseMarks = v.ends.slice(0, view.loose) as typeof p.looseMarks;
    }
    return p;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [v, view.castleLit, view.flood, view.exitsLit.join(','), view.counted, view.loose, castleCells]);

  // ---- the two small boards
  const dual = useMemo(() => {
    return ([seat, opp] as const).map((s) => {
      const f = fin[s];
      const ribbons = v.t === 'ribbons' ? { cells: (view.ribbon.phase === 'rail' ? f.rail.cells : f.road.cells), tone: view.ribbon.phase } : null;
      return {
        s, pieces: g.players[s].pieces, litWindows: f.castle.cells, highlight: ribbons as { cells: number[]; tone: 'rail' | 'road' } | null,
        litExits: v.t === 'total' ? f.networks.flatMap((n) => n.exits) : [], looseMarks: v.t === 'total' ? f.loose : [],
      };
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [g, fin, seat, v.t, view.ribbon.phase]);

  const delta = step.seat !== null ? step.delta[step.seat] : 0;
  const title = catTitle(step.cat);
  const counter = counterText(step, view);
  const stageName = step.seat !== null ? names[step.seat] : '';
  const rideCls = view.vehicle ? ` riding ${view.vehicle.net}` : '';

  return (
    <div className="rv-reveal" data-step={step.i} data-cat={step.cat} data-reduced={view.reduced ? '1' : '0'}>
      <div className="rv-head">
        <span className="rv-caption" data-testid="reveal-caption">{single ? fmt2(UK2.revBoardOf, { name: stageName }) : ''}</span>
        <button className="btn small quiet rv-skip" data-testid="btn-reveal-skip" onClick={(e) => { e.stopPropagation(); onSkip(); }}>{UK2.revSkip}</button>
      </div>
      <div className="rv-stage" data-testid="reveal-stage" onPointerDown={() => player.tap()} role="presentation">
        <div className={`rv-boardwrap ${single ? 'single' : 'dual'}${rideCls}`} data-testid="reveal-board">
          {single ? (
            <div className="rv-board">
              <Board2
                key={`seat${step.seat}`}
                layout={g.layout} pieces={pieces} round={7} variant="stage" testId="reveal-board-svg"
                litWindows={single_props.litWindows} highlight={single_props.highlight} litExits={single_props.litExits} looseMarks={single_props.looseMarks}
              >
                {v.t === 'loose' && (
                  <g className="rv-flashes" pointerEvents="none">
                    {v.ends.slice(0, view.loose).map((e, i) => (
                      <g key={i} transform={`translate(${cellX(e.cell)} ${cellY(e.cell)})`} data-testid={`loose-flash-${e.cell}-${e.dir}`}>
                        <rect x={4} y={4} width={92} height={92} rx={12} className="rv-loose-cell" />
                        <circle cx={MID[e.dir][0]} cy={MID[e.dir][1]} r={30} className="rv-flash" />
                      </g>
                    ))}
                  </g>
                )}
                <VehicleLayer data={data} subscribeFrame={subscribeFrame} variant="full" version={version} />
              </Board2>
              {v.t === 'loose' && view.loose > 0 && <div key={`th${view.loose}`} className="rv-thud" aria-hidden="true" />}
              {v.t === 'castle' && view.sparkle && <Sparkles />}
              {view.landed && delta !== 0 && (
                <div key={`d${step.i}`} className={`rv-delta ${delta < 0 ? 'neg' : 'pos'}`} data-testid="reveal-delta">{delta > 0 ? `+${delta}` : `-${Math.abs(delta)}`}</div>
              )}
            </div>
          ) : (
            <div className="rv-dual">
              <div className="rv-boards2">
                {dual.map((d, k) => (
                  <div className={`rv-mini ${k === 0 ? 'own' : 'opp'}`} key={k} data-testid={k === 0 ? 'reveal-board-own' : 'reveal-board-opp'}>
                    <Board2
                      layout={g.layout} pieces={d.pieces} round={7} variant="stage" names={false}
                      litWindows={d.litWindows} highlight={d.highlight} litExits={d.litExits} looseMarks={d.looseMarks}
                    />
                    <span className="rv-minilabel">{names[d.s]}</span>
                  </div>
                ))}
              </div>
              {v.t === 'ribbons' && <RibbonsPanel step={step} view={view} seat={seat} names={names} />}
              {v.t === 'quests' && <QuestsPanel step={step} view={view} seat={seat} names={names} />}
              {v.t === 'total' && <TotalPanel step={step} view={view} seat={seat} names={names} />}
            </div>
          )}
        </div>
      </div>
      <div className="rv-info">
        <h3 className="display rv-title" data-testid="reveal-title">{title}</h3>
        <div className="rv-count-row">
          <span className="rv-counter" data-testid="reveal-counter" data-value={counter}>{counter}</span>
        </div>
        <span className="rv-hint">{UK2.revTapHint}</span>
      </div>
    </div>
  );
}
