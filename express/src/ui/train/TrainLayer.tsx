// Draws the trains of one board inside a board SVG (PLAN 5.4). React renders the set of things once per structural change;
// every frame afterwards only writes transforms and opacities through the SVG transform list (no strings, no allocation).
import { useEffect, useRef, useSyncExternalStore } from 'react';
import type { BoardKey } from '../../game/completionDirector';
import type { SpriteState, TrainRuntime } from '../../game/trainRuntime';
import { Carriage, Engine, Passenger } from './sprites';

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
  set(x: number, y: number, deg: number, sc: number): void {
    this.t.setTranslate(x, y); this.r.setRotate(deg, 0, 0); this.s.setScale(sc, sc);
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

export function TrainLayer({ runtime, board, variant }: { runtime: TrainRuntime; board: BoardKey; variant: 'full' | 'mini' }) {
  useSyncExternalStore(runtime.onStructure, () => runtime.structureVersion);
  const L = runtime.layer(board);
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
      const lay = runtime.layer(board);
      const H = h.current;
      for (const sp of lay.sprites) {
        const sc = sp.scale * viewScale;
        const e = xfOf(H, `${sp.id}:eng`);
        if (e) e.set(sp.eng.x, sp.eng.y, sp.eng.a, sc);
        setVis(H, `${sp.id}:eng`, sp.eng.vis);
        if (sp.carriage) {
          const c = xfOf(H, `${sp.id}:car`);
          if (c) c.set(sp.car.x, sp.car.y, sp.car.a, sc);
          setVis(H, `${sp.id}:car`, sp.car.vis);
          for (let i = 0; i < sp.pax.length && i < 3; i++) setVis(H, `${sp.id}:seat${i}`, i < sp.seated ? 1 : 0);
        }
        for (let i = 0; i < sp.pax.length; i++) {
          const px = sp.pax[i];
          const x = xfOf(H, `${sp.id}:pax${i}`);
          if (x) x.set(px.x, px.y, 0, viewScale);
          setVis(H, `${sp.id}:pax${i}`, px.vis);
        }
      }
      const pool = lay.pool;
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
        if (poolKind.current[i] !== k) { el.setAttribute('fill', steam ? '#fff7e6' : '#ffd36b'); poolKind.current[i] = k; }
        const sz = steam ? pool.scale0[i] * (4 + t * 9) : pool.scale0[i] * (3 + Math.sin(t * Math.PI) * 4);
        x.set(pool.x[i], pool.y[i], steam ? 0 : t * 180, sz * (variant === 'mini' ? 1.6 : 1));
        el.style.opacity = String(steam ? 0.7 * (1 - t) : 1 - t * t);
      }
    };
    frame();
    return runtime.onFrame(frame);
  }, [runtime, board, variant, viewScale, L.sprites.length]);

  const poolN = L.pool.size;
  return (
    <g className={`train-layer train-${variant}`} pointerEvents="none">
      {L.shimmers.map((s) => <path key={s.id} d={s.d} className="shimmer" />)}
      {L.highlights.map((hl) => <path key={hl.id} d={hl.d} className="route-highlight" style={{ stroke: hl.color }} />)}
      {L.sprites.map((sp: SpriteState) => (
        <g key={sp.id} className={`sprite sprite-${sp.kind}`}>
          {sp.carriage && (
            <g ref={reg(`${sp.id}:car`)} className="sprite-part">
              <Carriage color={sp.color} seats={Math.min(3, sp.pax.length)} seatRef={(i) => reg(`${sp.id}:seat${i}`)} />
            </g>
          )}
          <g ref={reg(`${sp.id}:eng`)} className="sprite-part"><Engine color={sp.color} /></g>
          {sp.pax.map((px, i) => (
            <g key={i} ref={reg(`${sp.id}:pax${i}`)} className="sprite-part pax" style={{ opacity: 0 }}>
              <Passenger kind={px.kind} color={sp.color} symbol={sp.symbol} />
            </g>
          ))}
        </g>
      ))}
      {Array.from({ length: poolN }, (_, i) => (
        <circle key={`p${i}`} ref={(el) => { poolRefs.current[i] = el; if (!el) poolXf.current[i] = null; }} r={1} className="particle" style={{ opacity: 0 }} />
      ))}
      {L.pops.map((p) => (
        <g key={p.id} transform={`translate(${p.x} ${p.y})`}>
          {p.kind === 'pax' ? (
            <g className="pop-pax" transform={`scale(${viewScale})`}><Passenger kind={p.pax} color="gold" symbol={null} /></g>
          ) : (
            <g transform={`scale(${variant === 'mini' ? 2 : 1})`}>
              <g className={`pop pop-${p.kind}`}>
                <text className="pop-text" style={{ fill: p.color }} data-testid={variant === 'full' ? 'score-pop' : undefined}>{p.text}</text>
              </g>
            </g>
          )}
        </g>
      ))}
    </g>
  );
}

