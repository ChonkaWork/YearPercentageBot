// The flat clock (docs/PLAN.md 5.8): three SVG views (front, back, underside) with the same parts as tappable shapes, so the whole case can be played
// without WebGL. It implements the whole ClockHandle and puts `data-testid="clock"` and `data-kind="flat"` on its root.
import '@fontsource/old-standard-tt/cyrillic-400.css';
import '@fontsource/old-standard-tt/cyrillic-700.css';
import '@fontsource/old-standard-tt/latin-400.css';
import '@fontsource/old-standard-tt/latin-700.css';
import { useEffect, useMemo, useRef, useState, type ReactElement, type ReactNode } from 'react';
import { ROSETTE_PATHS } from '../art/rosettes';
import { SIGN_PATHS } from '../art/signs';
import { UK } from '../content/uk';
import type { ClockHandle, ClockModel, ClockProps, PartId } from './api';
import { PART_NAME, PartButtons, TimeChip } from './Chrome';
import type { HostExtras } from './ClockHost';
import { recallHands, rememberHands } from './memory';
import { BAND_COLOR, ROMAN, ROSETTE_X } from './consts';

const SC = 76, OX = 180, OY = 440;
const X = (x: number): number => OX + SC * x;
const Y = (y: number): number => OY - SC * y;
const FONT = "'Old Standard TT', 'Times New Roman', Georgia, serif";

type View = 'front' | 'back' | 'under';

interface Palette { wood: string; woodDark: string; brass: string; brassDark: string; enamel: string; ink: string; sign: string; hand: string; bgEdge: string }
const PAST: Palette = { wood: '#7a4824', woodDark: '#4f2c14', brass: '#dcae52', brassDark: '#8a5f1c', enamel: '#fbf6e8', ink: '#15120e', sign: '#1b2c62', hand: '#1a2542', bgEdge: '#2a1a0e' };
const NOW: Palette = { wood: '#54402f', woodDark: '#33261b', brass: '#9a8650', brassDark: '#5a4c28', enamel: '#e8dba9', ink: '#4a443a', sign: '#26325a', hand: '#8a4a2a', bgEdge: '#9aa4ad' };

function usePressable(onTap: (p: PartId) => void) {
  return (part: PartId) => ({
    'data-testid': `part-${part}`, 'data-part': part, role: 'button' as const, tabIndex: 0, 'aria-label': PART_NAME[part], style: { cursor: 'pointer' },
    onClick: () => onTap(part),
    onKeyDown: (e: { key: string; preventDefault(): void }) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onTap(part); } },
  });
}

/** Angles in degrees, clockwise from twelve, kept continuous so that a transition turns the short way round. */
function useHandAngles(side: ClockModel['side'], h: number, m: number, live: boolean): { hour: number; minute: number } {
  const cur = useRef<{ hour: number; minute: number } | null>(null);
  const [, bump] = useState(0);
  const hour = 30 * (h % 12) + 0.5 * m, minute = 6 * m;
  const wrap = (d: number): number => ((((d + 180) % 360) + 360) % 360) - 180;
  if (!cur.current) {
    // the first picture shows where the hands stood when this player last looked; the next render moves them
    const mem = recallHands(side);
    cur.current = mem && (mem.h !== h || mem.m !== m) ? { hour: 30 * (mem.h % 12) + 0.5 * mem.m, minute: 6 * mem.m } : { hour, minute };
    if (mem && (mem.h !== h || mem.m !== m)) queueMicrotask(() => bump(1));
    return cur.current;
  } else {
    cur.current = { hour: cur.current.hour + wrap(hour - cur.current.hour), minute: cur.current.minute + wrap(minute - cur.current.minute) };
  }
  if (live) rememberHands(side, { h, m });
  return cur.current;
}

function Dial({ model, p, press, reduced }: { model: ClockModel; p: Palette; press: (part: PartId) => ReturnType<ReturnType<typeof usePressable>>; reduced: boolean }): ReactElement {
  const past = model.side === 'past';
  const shown = model.preview ?? model.hands;
  const ang = useHandAngles(model.side, shown.h, shown.m, !model.preview);
  const cx = X(0), cy = Y(3.55), R = 1.08 * SC;
  const tr = reduced || model.preview ? 'none' : 'transform 600ms ease-in-out';
  return (
    <g {...press('dial')}>
      <circle cx={cx} cy={cy} r={R + 4} fill={p.brass} stroke={p.brassDark} strokeWidth={1.5} />
      <circle cx={cx} cy={cy} r={R} fill={p.enamel} stroke={p.ink} strokeWidth={1.5} />
      {Array.from({ length: 60 }, (_, i) => {
        const a = (i / 60) * Math.PI * 2, big = i % 5 === 0, r0 = R - (big ? 7 : 4), r1 = R - 1.5;
        return <line key={i} x1={cx + Math.sin(a) * r0} y1={cy - Math.cos(a) * r0} x2={cx + Math.sin(a) * r1} y2={cy - Math.cos(a) * r1} stroke={p.ink} strokeWidth={big ? 1.6 : 0.7} />;
      })}
      <circle cx={cx} cy={cy} r={R - 9} fill="none" stroke={p.ink} strokeWidth={0.6} opacity={0.6} />
      <circle cx={cx} cy={cy} r={R - 31} fill="none" stroke={p.ink} strokeWidth={0.6} opacity={0.6} />
      {ROMAN.map((t, i) => {
        const a = ((i + 1) / 12) * Math.PI * 2;
        return <text key={t} x={cx + Math.sin(a) * (R - 43)} y={cy - Math.cos(a) * (R - 43) + 3.5} textAnchor="middle" fontFamily={FONT} fontWeight={700} fontSize={10.5} fill={p.ink}>{t}</text>;
      })}
      {model.signs.map((id, i) => {
        const a = ((i + 1) / 12) * Math.PI * 2, x = cx + Math.sin(a) * (R - 20), y = cy - Math.cos(a) * (R - 20);
        if (id) return <path key={i} d={SIGN_PATHS[id]} fill={p.sign} opacity={past ? 1 : 0.65} transform={`translate(${x - 9.5} ${y - 9.5}) scale(0.79)`} />;
        return past ? null : <ellipse key={i} cx={x} cy={y} rx={8} ry={7} fill="#f6eed0" opacity={0.55} stroke="#8a7a50" strokeOpacity={0.3} />;
      })}
      {!past ? (
        <g stroke="#4b3a22" strokeWidth={0.8} fill="none" opacity={0.7}>
          <path d={`M${cx - R * 0.7} ${cy - R * 0.7} l9 8 l-4 9 l10 7`} /><path d={`M${cx + R * 0.9} ${cy + 4} l-12 3 l-6 10`} /><path d={`M${cx - 5} ${cy + R * 0.98} l3 -12 l-6 -8`} />
        </g>
      ) : null}
      <g transform={`translate(${cx} ${cy})`}>
        <g style={{ transform: `rotate(${ang.hour}deg)`, transformOrigin: '0px 0px', transition: tr }}>
          <path d="M-2 6 L-1.6 -16 L-6 -25 L-2 -34 L0 -48 L2 -34 L6 -25 L1.6 -16 L2 6Z" fill={p.hand} />
        </g>
        <g style={{ transform: `rotate(${ang.minute}deg)`, transformOrigin: '0px 0px', transition: tr }}>
          <path d="M-1.2 9 L-1.1 -40 L-3 -47 L-1 -57 L0 -70 L1 -57 L3 -47 L1.1 -40 L1.2 9Z" fill={p.hand} />
        </g>
        <circle r={4.5} fill={p.brass} stroke={p.brassDark} strokeWidth={0.8} />
      </g>
      <circle cx={cx} cy={cy} r={R + 6} fill="transparent" />
    </g>
  );
}

function Body({ p, past, children, back }: { p: Palette; past: boolean; children?: ReactNode; back?: boolean }): ReactElement {
  return (
    <g>
      <ellipse cx={OX} cy={Y(0) + 2} rx={SC * 1.9} ry={9} fill="#000" opacity={0.35} />
      <rect x={X(-1.7)} y={Y(0.18)} width={SC * 3.4} height={SC * 0.18} rx={2} fill={p.woodDark} />
      <rect x={X(-1.6)} y={Y(0.9)} width={SC * 3.2} height={SC * 0.72} fill={p.wood} />
      <rect x={X(-1.5)} y={Y(1.3)} width={SC * 3.0} height={SC * 0.4} fill={p.wood} stroke={p.woodDark} strokeWidth={0.6} />
      <rect x={X(-1.2)} y={Y(3.9)} width={SC * 2.4} height={SC * 2.6} fill={back ? p.woodDark : p.wood} stroke={p.woodDark} strokeWidth={0.8} />
      <path d={`M${X(-1.2)} ${Y(3.9)} A${SC * 1.2} ${SC * 1.2} 0 0 1 ${X(1.2)} ${Y(3.9)}Z`} fill={back ? p.woodDark : p.wood} stroke={p.woodDark} strokeWidth={0.8} />
      <rect x={X(-0.25)} y={Y(5.22)} width={SC * 0.5} height={SC * 0.12} fill={p.woodDark} />
      <g fill={past ? '#f7f1e5' : '#c9c9c3'} stroke="#000" strokeOpacity={0.35} strokeWidth={0.6}>
        <path d={`M${X(-0.5)} ${Y(5.3)} L${X(-0.18)} ${Y(5.62)} L${X(0.45)} ${Y(5.42)} L${X(0.4)} ${Y(5.24)}Z`} />
        <ellipse cx={X(0.02)} cy={Y(5.42)} rx={SC * 0.24} ry={SC * 0.16} />
        <circle cx={X(0.26)} cy={Y(5.58)} r={SC * 0.13} />
        {past ? <path d={`M${X(0.37)} ${Y(5.6)} L${X(0.56)} ${Y(5.55)} L${X(0.37)} ${Y(5.5)}Z`} fill="#e0b867" /> : null}
        <circle cx={X(0.3)} cy={Y(5.61)} r={1.6} fill="#0a0806" stroke="none" />
      </g>
      {children}
    </g>
  );
}

function Front({ model, p, press, reduced }: { model: ClockModel; p: Palette; press: ReturnType<typeof usePressable>; reduced: boolean }): ReactElement {
  const past = model.side === 'past';
  const open = model.drawerOpen;
  return (
    <Body p={p} past={past}>
      <g {...press('drawer')}>
        <rect x={X(-0.8)} y={Y(0.76)} width={SC * 1.6} height={SC * 0.44} fill={p.wood} stroke={p.woodDark} strokeWidth={open ? 1.5 : 0.5} strokeOpacity={open ? 1 : 0.35} />
        {open ? (
          <g>
            <rect x={X(-0.8)} y={Y(0.76)} width={SC * 1.6} height={SC * 0.44} fill="#0a0705" />
            <path d={`M${X(-0.78)} ${Y(0.1)} L${X(-0.62)} ${Y(0.44)} L${X(0.62)} ${Y(0.44)} L${X(0.78)} ${Y(0.1)}Z`} fill="#2f6a43" stroke={p.woodDark} strokeWidth={2} />
            <rect x={X(-0.85)} y={Y(0.1)} width={SC * 1.7} height={SC * 0.12} rx={2} fill={p.wood} stroke={p.woodDark} strokeWidth={0.8} />
            {model.drawerItem ? (
              <g transform={`translate(${X(-0.2)} ${Y(0.27)})`}>
                <rect x={-26} y={-8} width={44} height={16} rx={7} fill="#4a2408" />
                <rect x={-12} y={-8.5} width={17} height={17} fill="#efe4c6" /><rect x={-12} y={-1.5} width={17} height={3} fill={BAND_COLOR[model.drawerItem] ?? '#8a6a3a'} />
                <rect x={18} y={-4} width={9} height={8} fill="#4a2408" /><rect x={27} y={-3} width={5} height={6} fill="#9a7040" />
              </g>
            ) : null}
            {model.keyInDrawer ? (
              <g transform={`translate(${X(0.42)} ${Y(0.27)})`} fill="none" stroke={p.brass} strokeWidth={2.2}><circle cx={-12} r={5} /><path d="M-7 0 H14 M10 0 V6 M14 0 V5" /></g>
            ) : null}
          </g>
        ) : null}
        <rect x={X(-0.9)} y={Y(open ? 0.76 : 0.82)} width={SC * 1.8} height={SC * (open ? 0.8 : 0.58)} fill="transparent" />
      </g>
      <Dial model={model} p={p} press={press} reduced={reduced} />
      {ROSETTE_X.map((x, i) => {
        const id = model.rosettes[i];
        const part = `rosette${i}` as PartId;
        return (
          <g key={i} {...press(part)}>
            <circle cx={X(x)} cy={Y(1.1)} r={SC * 0.17} fill={p.brass} stroke={p.brassDark} strokeWidth={1.5} />
            <circle cx={X(x)} cy={Y(1.1)} r={SC * 0.13} fill="none" stroke={p.brassDark} strokeWidth={0.6} opacity={0.6} />
            {id ? <path d={ROSETTE_PATHS[id]} fill={past ? '#8a5f1c' : '#5a4c28'} transform={`translate(${X(x) - 8.5} ${Y(1.1) - 8.5}) scale(0.71)`} /> : null}
            <circle cx={X(x)} cy={Y(1.1)} r={23} fill="transparent" />
          </g>
        );
      })}
    </Body>
  );
}

function Back({ model, p, press }: { model: ClockModel; p: Palette; press: ReturnType<typeof usePressable> }): ReactElement {
  const past = model.side === 'past';
  const open = model.backOpen;
  const plate = model.inscriptions.plate;
  return (
    <Body p={p} past={past} back>
      {!open ? (
        <g {...press('backdoor')}>
          <rect x={X(-1)} y={Y(3.7)} width={SC * 2} height={SC * 2.2} fill={p.wood} stroke={p.woodDark} strokeWidth={1.5} />
          <rect x={X(-0.9)} y={Y(3.6)} width={SC * 1.8} height={SC * 2} fill="none" stroke={p.woodDark} strokeWidth={0.8} opacity={0.6} />
          <rect x={X(-0.82)} y={Y(2.8)} width={13} height={26} rx={4} fill={p.brass} stroke={p.brassDark} />
          <circle cx={X(-0.82) + 6.5} cy={Y(2.8) + 9} r={2.6} fill="#0a0705" /><path d={`M${X(-0.82) + 5} ${Y(2.8) + 10} h3 l1 8 h-5z`} fill="#0a0705" />
        </g>
      ) : (
        <g>
          <rect x={X(-1)} y={Y(3.7)} width={SC * 2} height={SC * 2.2} fill="#1a120a" stroke={p.woodDark} strokeWidth={1.5} />
          <rect x={X(-0.45)} y={Y(4.0)} width={SC * 0.9} height={SC * 0.9} fill="#3b3326" />
          <circle cx={X(-0.2)} cy={Y(3.75)} r={SC * 0.2} fill="none" stroke={p.brass} strokeWidth={1.4} opacity={0.8} />
          <line x1={X(0)} y1={Y(3.55)} x2={X(0)} y2={Y(1.95)} stroke={p.brass} strokeWidth={2} />
          <circle cx={X(0)} cy={Y(1.95)} r={SC * 0.22} fill={p.brass} stroke={p.brassDark} />
          <rect x={X(-1)} y={Y(1.5)} width={SC * 2} height={SC * 0.2} fill={p.woodDark} />
          {model.bFlap === 'open' ? (
            <g {...press('letter')}>
              <path d={`M${X(-0.65)} ${Y(1.5)} L${X(-0.55)} ${Y(2.2)} L${X(0.55)} ${Y(2.2)} L${X(0.65)} ${Y(1.5)}Z`} fill="#8d949b" opacity={0.7} />
              <rect x={X(-0.4)} y={Y(1.8)} width={SC * 0.8} height={SC * 0.26} fill="#efe2bf" stroke="#8a6a3a" strokeWidth={1} />
              <circle cx={X(0)} cy={Y(1.67)} r={4} fill="#8f2a1f" />
              <rect x={X(-0.8)} y={Y(2.4)} width={SC * 1.6} height={SC * 1.1} fill="transparent" />
            </g>
          ) : (
            <g {...press('bflap')}>
              <rect x={X(-0.65)} y={Y(1.68)} width={SC * 1.3} height={SC * 0.18} fill="#a9b0b7" stroke="#59616a" strokeWidth={1} />
              <rect x={X(-0.8)} y={Y(2.0)} width={SC * 1.6} height={SC * 0.7} fill="transparent" />
            </g>
          )}
          <g {...press('backdoor')}>
            <rect x={X(1.2) + 6} y={Y(3.7)} width={12} height={SC * 2.2} fill={p.wood} stroke={p.woodDark} />
            <rect x={X(1.2) - 6} y={Y(3.7)} width={46} height={SC * 2.2} fill="transparent" />
          </g>
          {plate.length ? (
            <g {...press('plate')}>
              <rect x={14} y={Y(1.46)} width={332} height={96} rx={5} fill={p.brass} stroke={p.brassDark} strokeWidth={2} />
              {plate.map((l, i) => <text key={i} x={180} y={Y(1.46) + 22 + i * 17} textAnchor="middle" fontFamily={FONT} fontWeight={i === 0 ? 700 : 400} fontSize={l.length > 42 ? 11.5 : 13} fill="#2a1a06">{l}</text>)}
            </g>
          ) : null}
        </g>
      )}
    </Body>
  );
}

function Under({ model, p, press }: { model: ClockModel; p: Palette; press: ReturnType<typeof usePressable> }): ReactElement {
  const lines = model.inscriptions.under;
  return (
    <g {...press('under')}>
      <rect x={20} y={90} width={320} height={190} rx={6} fill={p.wood} stroke={p.woodDark} strokeWidth={3} />
      {lines.map((l, i) => <text key={i} x={180} y={130 + i * 28} textAnchor="middle" fontFamily={FONT} fontSize={l.length > 28 ? 15.5 : 17} fill="#22120a" opacity={0.92}>{l}</text>)}
      <g transform="translate(180 240)" fill="rgba(110,140,200,0.35)" stroke="#22120a" strokeWidth={1.4}>
        {[0, 1, 2, 3, 4].map((i) => { const a = -Math.PI / 2 + (i * 2 * Math.PI) / 5; return <circle key={i} cx={Math.cos(a) * 11} cy={Math.sin(a) * 11} r={7.5} />; })}
        <circle r={3.5} fill="#d6aa3c" />
      </g>
    </g>
  );
}

export function ClockFlat(props: ClockProps & HostExtras): ReactElement {
  const { model, reducedMotion, onTap, onHandle, onTilt } = props;
  const root = useRef<HTMLDivElement>(null);
  const [side, setSide] = useState<'front' | 'back'>('front');
  const view: View = model.tilted ? 'under' : side;
  const p = model.side === 'past' ? PAST : NOW;
  const press = usePressable(onTap);
  const latest = useRef({ view, model, onTilt });
  latest.current = { view, model, onTilt };

  useEffect(() => { if (model.backOpen) setSide('back'); }, [model.backOpen]);

  const stats = useMemo(() => ({ kind: 'flat' as const, frames: 0, drawCalls: 0, triangles: 0, lastFrameMs: 0, idle: true, pixelRatio: 1 }), []);
  useEffect(() => {
    if (!onHandle) return;
    const handle: ClockHandle = {
      kind: 'flat',
      resetView: (w) => { if (latest.current.model.tilted) latest.current.onTilt?.(false); setSide(w); },
      partPoint: (part) => {
        const el = root.current?.querySelector(`svg [data-testid="part-${part}"]`);
        const r = el?.getBoundingClientRect();
        return r && r.width > 0 ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null;
      },
      pick: (x, y) => ((document.elementFromPoint(x, y)?.closest('[data-part]')?.getAttribute('data-part') as PartId | null) ?? null),
      camera: () => ({ azimuth: latest.current.view === 'back' ? Math.PI : 0, polar: Math.PI / 2, distance: 0, target: [0, 0, 0] }),
      setCamera: () => {},
      stats: () => stats,
    };
    onHandle(handle);
    return () => onHandle(null);
  }, [onHandle, stats]);

  const shown = new Set<PartId>(view === 'front' ? ['dial', 'drawer', 'rosette0', 'rosette1', 'rosette2', 'rosette3'] : view === 'under' ? ['under'] : model.backOpen ? ['backdoor', 'bflap', 'letter', 'plate'] : ['backdoor']);
  const go = (to: View): void => {
    if (to === 'under') { onTilt?.(true); return; }
    if (model.tilted) onTilt?.(false);
    setSide(to);
  };
  return (
    <div ref={root} className="clock-root clock-flat" data-testid="clock" data-kind="flat" data-view={view} data-side={model.side}>
      <svg className="clock-svg" viewBox="0 0 360 460" role="group" aria-label={UK.clockHint} data-testid={`flat-view-${view}`}>
        {view === 'front' ? <Front model={model} p={p} press={press} reduced={reducedMotion} /> : view === 'back' ? <Back model={model} p={p} press={press} /> : <Under model={model} p={p} press={press} />}
      </svg>
      <TimeChip model={model} />
      <nav className="clock-flat-views" aria-label={UK.clockHint}>
        <button type="button" className={'btn clock-btn' + (view === 'front' ? ' on' : '')} data-testid="flat-front" aria-pressed={view === 'front'} onClick={() => go('front')}>{UK.flatFront}</button>
        <button type="button" className={'btn clock-btn' + (view === 'back' ? ' on' : '')} data-testid="flat-back" aria-pressed={view === 'back'} onClick={() => go('back')}>{UK.flatBack}</button>
        {model.side === 'present' ? <button type="button" className={'btn clock-btn' + (view === 'under' ? ' on' : '')} data-testid="flat-under" aria-pressed={view === 'under'} onClick={() => go('under')}>{UK.flatUnder}</button> : null}
      </nav>
      <p className="note clock-flat-note">{UK.clockFlatNote}</p>
      <PartButtons onTap={onTap} skip={shown} />
    </div>
  );
}
export default ClockFlat;
