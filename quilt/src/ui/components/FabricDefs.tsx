// The fabrics (docs/PLAN.md 8.4) as SVG <pattern>s in cell units: one cell is one unit, so a pattern scales with the quilt it is used in.
import type { ReactElement } from 'react';
import { PIECES } from '../../content/pieces';
import type { Fabric } from '../../shared/types';

/** The six fabric colours; keep in step with --fab-0..5 in tokens.css. */
export const FAB = ['#6b4a8c', '#a8433f', '#3f7a5a', '#c08a2e', '#37688f', '#7d7387'] as const;

function mix(hex: string, to: number, k: number): string {
  const n = parseInt(hex.slice(1), 16);
  const ch = (s: number): number => Math.round(((n >> s) & 255) * (1 - k) + to * k);
  return '#' + [16, 8, 0].map((s) => ch(s).toString(16).padStart(2, '0')).join('');
}
export const lighter = (hex: string, k = 0.3): string => mix(hex, 255, k);
export const darker = (hex: string, k = 0.35): string => mix(hex, 0, k);

export const patternId = (fabric: Fabric, hue: number): string => `fab-${fabric}-${hue}`;

function tile(fabric: Fabric, base: string): { size: number; body: ReactElement } {
  const lt = lighter(base, 0.34);
  const dk = darker(base, 0.3);
  switch (fabric) {
    case 'stripes':
      return { size: 0.25, body: (<g><rect width=".25" height=".25" fill={base} /><path d="M-.05 .05L.05 -.05M0 .25L.25 0M.2 .3L.3 .2" stroke={lt} strokeWidth=".07" /></g>) };
    case 'dots':
      return { size: 0.25, body: (<g><rect width=".25" height=".25" fill={base} /><circle cx=".125" cy=".125" r=".045" fill={lt} /></g>) };
    case 'checks':
      return { size: 0.34, body: (<g><rect width=".34" height=".34" fill={base} /><rect width=".17" height=".17" fill={lt} opacity=".5" /><rect x=".17" y=".17" width=".17" height=".17" fill={dk} opacity=".6" /></g>) };
    case 'stars':
      return { size: 0.5, body: (<g><rect width=".5" height=".5" fill={base} /><path d="M.25 .13L.285 .215L.37 .25L.285 .285L.25 .37L.215 .285L.13 .25L.215 .215Z" fill={lt} /></g>) };
    case 'moons':
      return { size: 0.46, body: (<g><rect width=".46" height=".46" fill={base} /><path d="M.27 .12A.12 .12 0 1 0 .27 .34A.095 .095 0 1 1 .27 .12Z" fill={lt} /></g>) };
    case 'webs':
      return { size: 0.5, body: (<g><rect width=".5" height=".5" fill={base} /><path d="M0 .25A.25 .25 0 0 0 .25 0M0 .5A.5 .5 0 0 0 .5 0M.5 .25A.25 .25 0 0 0 .25 .5M.5 0L.5 .5L0 .5" fill="none" stroke={lt} strokeWidth=".028" opacity=".8" /></g>) };
    case 'herring':
      return { size: 0.3, body: (<g><rect width=".3" height=".3" fill={base} /><path d="M0 .15L.075 .075L.15 .15L.225 .075L.3 .15M0 .3L.075 .225L.15 .3L.225 .225L.3 .3" fill="none" stroke={lt} strokeWidth=".04" /><path d="M0 0L.075 -.075L.15 0L.225 -.075L.3 0" fill="none" stroke={lt} strokeWidth=".04" /></g>) };
    default:
      return { size: 0.12, body: (<g><rect width=".12" height=".12" fill={base} /><path d="M0 .06H.12M.06 0V.12" stroke={dk} strokeWidth=".025" opacity=".7" /></g>) };
  }
}

const COMBOS = (() => {
  const seen = new Set<string>();
  const out: { fabric: Fabric; hue: number }[] = [];
  for (const p of PIECES) {
    const k = patternId(p.fabric, p.hue);
    if (!seen.has(k)) { seen.add(k); out.push({ fabric: p.fabric, hue: p.hue }); }
  }
  return out;
})();

/** Mounted once, near the root. Everything else refers to it by `url(#id)`. */
export function FabricDefs(): ReactElement {
  return (
    <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true" focusable="false">
      <defs>
        {COMBOS.map(({ fabric, hue }) => {
          const t = tile(fabric, FAB[hue]);
          return <pattern key={patternId(fabric, hue)} id={patternId(fabric, hue)} width={t.size} height={t.size} patternUnits="userSpaceOnUse">{t.body}</pattern>;
        })}
        <pattern id="hatch" width=".22" height=".22" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width=".22" height=".22" fill="#ff6b57" fillOpacity=".18" />
          <rect width=".07" height=".22" fill="#ff6b57" />
        </pattern>
        <filter id="lift" x="-20%" y="-20%" width="140%" height="150%">
          <feDropShadow dx="0" dy=".07" stdDeviation=".07" floodColor="#000" floodOpacity=".7" />
        </filter>
        <g id="sym-spider">
          <path d="M.5 0V.34" stroke="#cfd4e4" strokeWidth=".022" fill="none" />
          <g stroke="#0b0810" strokeWidth=".03" strokeLinecap="round" fill="none">
            <path d="M.42 .46L.3 .4L.27 .3M.42 .5L.28 .52M.43 .55L.32 .65M.46 .58L.4 .7M.58 .46L.7 .4L.73 .3M.58 .5L.72 .52M.57 .55L.68 .65M.54 .58L.6 .7" />
          </g>
          <ellipse cx=".5" cy=".53" rx=".085" ry=".105" fill="#0b0810" stroke="#cfd4e4" strokeWidth=".014" />
          <circle cx=".5" cy=".42" r=".055" fill="#0b0810" stroke="#cfd4e4" strokeWidth=".014" />
        </g>
      </defs>
    </svg>
  );
}
