// The cell and tile renderers. Everything is SVG in a 100-unit cell; positions are given in cell coordinates.
import type { ReactElement } from 'react';
import { decor } from './decor';
import { sym } from './sprites';
import { DX, DY } from '../../engine/land';
import type { Placement, Terrain, TileDef } from '../../shared/types';

export const TERRAIN_FILL: Record<Terrain, string> = {
  bog: '#47552a', wood: '#1d3b2a', moor: '#65465a', lake: '#1f4654', grave: '#3d424a', garden: '#6a4526',
};
const SPECK_LIGHT: Record<Terrain, string> = {
  bog: '#8ea35a', wood: '#3f7a4a', moor: '#a77fb4', lake: '#5d9aa8', grave: '#7c838c', garden: '#a8703a',
};
const SPECK_DARK: Record<Terrain, string> = {
  bog: '#262f14', wood: '#0f2418', moor: '#3d2836', lake: '#112b36', grave: '#22262c', garden: '#40281a',
};

export function Wisp({ cx, cy, delay, pulse }: { cx: number; cy: number; delay: number; pulse?: boolean }): ReactElement {
  return (
    <g transform={`translate(${cx} ${cy})`} className="wisp-pos">
      <g className={`wisp${pulse ? ' pulse' : ''}`} style={{ animationDelay: `${delay.toFixed(2)}s` }}>
        <circle r="24" fill="url(#sw-wisp-halo)" />
        <circle r="9" fill="#e3ef6b" />
        <circle cx="-2.6" cy="-2.8" r="3.2" fill="#fbffd0" opacity=".85" />
      </g>
    </g>
  );
}

export interface CellProps {
  tileId: string; half: 0 | 1; terrain: Terrain; wisps: 0 | 1 | 2;
  x: number; y: number;                 // cell coordinates
  pulse?: boolean;
  /** extra rotation that is undone around the cell centre (a rotating ghost keeps its glyphs upright) */
  counter?: number;
}

export function CellView({ tileId, half, terrain, wisps, x, y, pulse, counter }: CellProps): ReactElement {
  const d = decor(tileId, half, terrain, wisps);
  const body = (
    <>
      <rect width="100" height="100" fill={TERRAIN_FILL[terrain]} />
      {d.specks.map((s, i) => <ellipse key={i} cx={s.x} cy={s.y} rx={s.rx} ry={s.ry} fill={s.dark ? SPECK_DARK[terrain] : SPECK_LIGHT[terrain]} opacity={s.dark ? 0.35 : 0.22} />)}
      {d.glyphs.map((g, i) => {
        const size = 30 * g.s;
        return (
          <g key={i} className={`glyph glyph-${g.g}`} style={{ animationDelay: `${g.delay.toFixed(2)}s` }}>
            <use href={sym(g.g)} x={g.x} y={g.y} width={size} height={size} transform={g.flip ? `translate(${2 * g.x + size} 0) scale(-1 1)` : undefined} />
          </g>
        );
      })}
      {wisps >= 1 ? <Wisp cx={wisps === 1 ? 78 : 62} cy={22} delay={d.wispDelay} pulse={pulse} /> : null}
      {wisps >= 2 ? <Wisp cx={84} cy={34} delay={d.wispDelay + 0.7} pulse={pulse} /> : null}
    </>
  );
  return (
    <g transform={`translate(${x * 100} ${y * 100})`} data-cell={`${x},${y}`} data-terrain={terrain} data-wisps={wisps}>
      {counter !== undefined
        ? <g className="counter" style={{ transform: `rotate(${-counter}deg)`, transformOrigin: '50px 50px' }}>{body}</g>
        : body}
    </g>
  );
}

/** Bounding rect of the two cells of a placement, in cell coordinates. */
export function tileRect(p: Placement): { x: number; y: number; w: number; h: number } {
  const bx = p.x + DX[p.dir], by = p.y + DY[p.dir];
  return { x: Math.min(p.x, bx), y: Math.min(p.y, by), w: Math.abs(bx - p.x) + 1, h: Math.abs(by - p.y) + 1 };
}

export interface TileSvgProps {
  tile: TileDef; p: Placement; clipId: string;
  settle?: boolean; pulse?: boolean; opacity?: number;
}

/** A tile as one rounded domino: cells clipped to the outline, a dark seam around, a hairline between the halves. */
export function TileSvg({ tile, p, clipId, settle, pulse, opacity }: TileSvgProps): ReactElement {
  const r = tileRect(p);
  const bx = p.x + DX[p.dir], by = p.y + DY[p.dir];
  const rx = r.x * 100, ry = r.y * 100, rw = r.w * 100, rh = r.h * 100;
  const hair = r.w === 2 ? { x1: rx + 100, y1: ry, x2: rx + 100, y2: ry + rh } : { x1: rx, y1: ry + 100, x2: rx + rw, y2: ry + 100 };
  return (
    <g className={settle ? 'tile settle' : 'tile'} data-tile={tile.id} style={{ transformOrigin: `${rx + rw / 2}px ${ry + rh / 2}px`, opacity }}>
      <clipPath id={clipId}><rect x={rx} y={ry} width={rw} height={rh} rx="10" /></clipPath>
      <g clipPath={`url(#${clipId})`}>
        <CellView tileId={tile.id} half={0} terrain={tile.a.t} wisps={tile.a.w} x={p.x} y={p.y} pulse={pulse} />
        <CellView tileId={tile.id} half={1} terrain={tile.b.t} wisps={tile.b.w} x={bx} y={by} pulse={pulse} />
        <line {...hair} stroke="#0b100f" strokeOpacity=".45" strokeWidth="1.2" />
      </g>
      <rect x={rx + 1.25} y={ry + 1.25} width={rw - 2.5} height={rh - 2.5} rx="9" fill="none" stroke="#0b100f" strokeWidth="2.5" />
    </g>
  );
}
