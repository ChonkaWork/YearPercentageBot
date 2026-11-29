// Draws the vehicles of one board inside a `Board2` SVG (PLAN-V2 6.2), after the model of v1's `TrainLayer`: React renders the set
// of things once per structural change (a new `data.sprites` list, `version`), and every frame afterwards only writes transforms and
// opacities through the SVG transform list (no strings, no allocation). The caller owns the frame loop and the sprite state:
// it mutates `data.sprites[i]` and the particle pool and calls the callback registered through `subscribeFrame`.
import { useEffect, useRef } from 'react';
import type { ParticlePool } from '../../ui/train/particles';
import type { PaxKind } from '../../ui/train/sprites';
import { Bus, Carriage, Engine, Passenger } from './sprites2';
import type { VehicleSprite } from './vehicleRun';

export interface VehiclePop {
  id: number; x: number; y: number; text: string; color: string; kind: 'text' | 'pax'; pax: PaxKind;
}
export interface VehicleHighlight { id: number; d: string; color: string }
export interface VehicleShimmer { id: number; d: string }

export interface VehicleLayerData {
  sprites: VehicleSprite[];
  pops: VehiclePop[];
  highlights: VehicleHighlight[];
  shimmers: VehicleShimmer[];
  pool: ParticlePool;
}

export interface VehicleLayerProps {
  data: VehicleLayerData;
  /** Registers the per-frame callback; returns the unsubscribe function. */
  subscribeFrame(fn: () => void): () => void;
  variant: 'full' | 'mini';
  /** Changes whenever the structure (sprite list, pops, highlights) changed, so React re-renders. */
  version?: number;
}

class Xf {
  private t: SVGTransform;
  private r: SVGTransform;
  private s: SVGTransform;
  constructor(el: SVGGraphicsElement) {
    const svg = el.ownerSVGElement as SVGSVGElement;
    this.t = svg.createSVGTransform(); this.r = svg.createSVGTransform(); this.s = svg.createSVGTransform();
    const list = el.transform.baseVal;
    list.clear(); list.appendItem(this.t); list.appendItem(this.r); list.appendItem(this.s);
  }
  set(x: number, y: number, deg: number, sx: number, sy: number): void {
    this.t.setTranslate(x, y); this.r.setRotate(deg, 0, 0); this.s.setScale(sx, sy);
  }
}

interface Handles { els: Map<string, SVGGraphicsElement>; xf: Map<string, Xf>; vis: Map<string, number> }

function xfOf(h: Handles, key: string): Xf | null {
  let x = h.xf.get(key);
  if (!x) {
    const el = h.els.get(key);
    if (!el) return null;
    x = new Xf(el);
    h.xf.set(key, x);
  }
  return x;
}
function setVis(h: Handles, key: string, v: number): void {
  const el = h.els.get(key);
  if (!el) return;
  const q = Math.round(v * 50);
  if (h.vis.get(key) === q) return;
  h.vis.set(key, q);
  el.style.opacity = String(q / 50);
}

/** True when a heading in degrees points to the left half-plane (the side-view bus is then mirrored so its wheels stay down). */
export const headsWest = (deg: number): boolean => Math.cos((deg * Math.PI) / 180) < -1e-6;

export function VehicleLayer({ data, subscribeFrame, variant }: VehicleLayerProps) {
  const viewScale = variant === 'mini' ? 2.2 : 1;
  const h = useRef<Handles>({ els: new Map(), xf: new Map(), vis: new Map() });
  const poolRefs = useRef<(SVGGraphicsElement | null)[]>([]);
  const poolXf = useRef<(Xf | null)[]>([]);
  const poolKind = useRef<number[]>([]);
  const reg = (key: string) => (el: SVGGraphicsElement | null) => {
    if (el) h.current.els.set(key, el);
    else { h.current.els.delete(key); h.current.xf.delete(key); h.current.vis.delete(key); }
  };

  useEffect(() => {
    const frame = (): void => {
      const H = h.current;
      for (const sp of data.sprites) {
        const sc = sp.scale * viewScale;
        // both bodies exist; the one of the current net is shown (the net flips in the middle of a transfer)
        const e = xfOf(H, `${sp.id}:train`);
        if (e) e.set(sp.x, sp.y, sp.angle, sc, sc);
        setVis(H, `${sp.id}:train`, sp.net === 'rail' ? sp.fade : 0);
        const b = xfOf(H, `${sp.id}:bus`);
        if (b) b.set(sp.x, sp.y, sp.angle, sc, headsWest(sp.angle) ? -sc : sc);
        setVis(H, `${sp.id}:bus`, sp.net === 'road' ? sp.fade : 0);
        if (sp.carriage && sp.net === 'rail') {
          const c = xfOf(H, `${sp.id}:car`);
          if (c) c.set(sp.carriage.x, sp.carriage.y, sp.carriage.angle, sc, sc);
          setVis(H, `${sp.id}:car`, sp.fade);
        } else {
          setVis(H, `${sp.id}:car`, 0);
        }
        for (let i = 0; i < sp.pax.length; i++) {
          const px = sp.pax[i];
          const x = xfOf(H, `${sp.id}:pax${i}`);
          if (x) x.set(px.x, px.y, 0, viewScale, viewScale);
          setVis(H, `${sp.id}:pax${i}`, px.fade);
        }
      }
      const pool = data.pool;
      const maxN = variant === 'mini' ? Math.min(4, pool.size) : pool.size;
      for (let i = 0; i < pool.size; i++) {
        const el = poolRefs.current[i];
        if (!el) continue;
        if (i >= maxN || !pool.isAlive(i)) {
          if (poolKind.current[i] !== -1) { el.style.opacity = '0'; poolKind.current[i] = -1; }
          continue;
        }
        let x = poolXf.current[i];
        if (!x) { x = new Xf(el); poolXf.current[i] = x; }
        const t = pool.t(i);
        const steam = pool.kind[i] === 0;
        const k = pool.kind[i];
        if (poolKind.current[i] !== k) { el.setAttribute('fill', steam ? '#e8ecff' : '#ffd98a'); poolKind.current[i] = k; }
        const sz = steam ? pool.scale0[i] * (4 + t * 9) : pool.scale0[i] * (3 + Math.sin(t * Math.PI) * 4);
        const s = sz * (variant === 'mini' ? 1.6 : 1);
        x.set(pool.x[i], pool.y[i], steam ? 0 : t * 180, s, s);
        el.style.opacity = String(steam ? 0.6 * (1 - t) : 1 - t * t);
      }
    };
    frame();
    return subscribeFrame(frame);
  }, [data, subscribeFrame, variant, viewScale, data.sprites.length]);

  return (
    <g className={`vehicle-layer vehicles-${variant}`} pointerEvents="none" data-testid="vehicle-layer">
      {data.shimmers.map((s) => <path key={s.id} d={s.d} className="shimmer" />)}
      {data.highlights.map((hl) => <path key={hl.id} d={hl.d} className="route-highlight" style={{ stroke: hl.color }} />)}
      {data.sprites.map((sp) => (
        <g key={sp.id} className={`sprite sprite-${sp.net}`} data-vehicle={sp.net}>
          <g ref={reg(`${sp.id}:car`)} className="sprite-part" style={{ opacity: 0 }}><Carriage color="gold" seats={0} /></g>
          <g ref={reg(`${sp.id}:train`)} className="sprite-part" style={{ opacity: 0 }}><Engine color="gold" /></g>
          <g ref={reg(`${sp.id}:bus`)} className="sprite-part" style={{ opacity: 0 }}><Bus /></g>
          {sp.pax.map((px, i) => (
            <g key={i} ref={reg(`${sp.id}:pax${i}`)} className="sprite-part pax" style={{ opacity: 0 }}>
              <Passenger kind={px.kind} color={sp.net === 'rail' ? 'gold' : 'violet'} symbol={null} />
            </g>
          ))}
        </g>
      ))}
      {Array.from({ length: data.pool.size }, (_, i) => (
        <circle key={`p${i}`} ref={(el) => { poolRefs.current[i] = el; if (!el) poolXf.current[i] = null; }} r={1} className="particle" style={{ opacity: 0 }} />
      ))}
      {data.pops.map((p) => (
        <g key={p.id} transform={`translate(${p.x} ${p.y})`}>
          {p.kind === 'pax' ? (
            <g transform={`scale(${viewScale})`}><Passenger kind={p.pax} color="gold" symbol={null} /></g>
          ) : (
            <g transform={`scale(${variant === 'mini' ? 2 : 1})`}>
              <g className="pop"><text className="pop-text" style={{ fill: p.color }}>{p.text}</text></g>
            </g>
          )}
        </g>
      ))}
    </g>
  );
}
