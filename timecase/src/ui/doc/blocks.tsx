// The blocks of a document (docs/PLAN.md 4.1): plain HTML on the 1440 px page, so that text stays sharp at every zoom.
import { useLayoutEffect, useRef, type CSSProperties, type ReactElement } from 'react';
import { SIGN_PATHS } from '../../art/signs';
import type { DocBlock, Ink } from '../../shared/types';
import { ART } from './art';
import { inkMask } from './textures';

const HANDS: Ink[] = ['loz', 'doc', 'clerk', 'pencil'];
export const isHand = (ink: Ink | undefined): boolean => ink !== undefined && HANDS.includes(ink);

/** The set of block keys that differ from the version the player saw last (a marker, not a spoiler). */
export type Changed = Set<string>;
export const blockKey = (b: DocBlock): string => JSON.stringify(b);

function FitText({ children, className, max }: { children: string; className: string; max: number }): ReactElement {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const fit = (): void => {
      let size = max;
      el.style.fontSize = `${size}px`;
      // letter spacing does not scale with the font, so shrink in a few passes until the line fits
      for (let i = 0; i < 6 && el.scrollWidth > el.clientWidth && el.clientWidth > 0 && size > 48; i++) {
        size = Math.max(48, Math.floor((size * el.clientWidth) / el.scrollWidth) - 1);
        el.style.fontSize = `${size}px`;
      }
    };
    fit();
    void document.fonts?.ready.then(fit);
  }, [children, max]);
  return <div ref={ref} className={className} style={{ whiteSpace: 'nowrap', overflow: 'hidden' }}>{children}</div>;
}

const ALIGN: Record<string, CSSProperties['textAlign']> = { left: 'left', center: 'center', right: 'right' };

/** Row font so that no unbreakable word spills out of its cell: the plan's 58 px, smaller for narrow columns. */
function rowFont(group: Extract<DocBlock, { k: 'row' }>[], base: number): number {
  let size = base;
  for (const r of group) {
    if (r.tiny) continue;
    r.cells.forEach((text, i) => {
      const w = (r.widths[i] ?? 10) * 12.6 - 26;
      const longest = Math.max(1, ...text.split(/[\s]+/).map((s) => s.length));
      size = Math.min(size, Math.floor(w / (longest * (r.head ? 0.66 : 0.58))));
    });
  }
  return Math.max(30, size);
}

type RowB = Extract<DocBlock, { k: 'row' }>;

function Rows({ rows, font }: { rows: RowB[]; font: number }): ReactElement {
  return (
    <div className="b-table" data-rows={rows.length}>
      {rows.map((r, ri) => (
        <div key={ri} className={`b-row ink-${r.ink ?? 'print'}${r.head ? ' head' : ''}${r.tiny ? ' tiny' : ''}`} style={{ fontSize: r.tiny ? (isHand(r.ink) ? 15 : 13) : font }} data-tiny={r.tiny ? '' : undefined}>
          {r.cells.map((c, i) => <div key={i} className="b-cell" style={{ flexBasis: `${r.widths[i] ?? 10}%` }}>{c}</div>)}
        </div>
      ))}
    </div>
  );
}

export function Blocks({ blocks, changed }: { blocks: DocBlock[]; changed?: Changed }): ReactElement {
  const out: ReactElement[] = [];
  for (let i = 0; i < blocks.length; i++) {
    const b = blocks[i];
    if (b.k === 'row') {
      const group: RowB[] = [b];
      while (i + 1 < blocks.length) {
        const n = blocks[i + 1];
        if (n.k !== 'row' || n.widths.join() !== b.widths.join()) break;
        group.push(n); i++;
      }
      out.push(<Rows key={i} rows={group} font={rowFont(group, isHand(b.ink) ? 66 : 58)} />);
      continue;
    }
    out.push(<Block key={i} b={b} mark={changed?.has(blockKey(b)) ?? false} changed={changed} />);
  }
  return <>{out}</>;
}

export function Block({ b, mark, changed }: { b: DocBlock; mark?: boolean; changed?: Changed }): ReactElement | null {
  switch (b.k) {
    case 'h': {
      const cls = `b-h s${b.size ?? 2} ink-${b.ink ?? 'print'}`;
      const style: CSSProperties = { textAlign: ALIGN[b.align ?? 'left'] };
      if ((b.size ?? 2) === 1) return <FitText className={cls} max={150}>{b.text}</FitText>;
      return <div className={cls} style={style}>{b.text}</div>;
    }
    case 'p':
      return (
        <p className={`b-p ink-${b.ink ?? 'print'}${b.tiny ? ' tiny' : ''}${mark ? ' changed' : ''}`} style={{ textAlign: ALIGN[b.align ?? 'left'], fontSize: b.tiny ? (isHand(b.ink) ? 15 : 13) : isHand(b.ink) ? 66 : 58 }} data-tiny={b.tiny ? '' : undefined}>
          {b.text}
        </p>
      );
    case 'row': return null;
    case 'rule': return <div className="b-rule" />;
    case 'gap': return <div style={{ height: b.h }} />;
    case 'stamp': {
      const mask = inkMask();
      return (
        <div className={`b-stamp c-${b.color}`} style={{ transform: `rotate(${b.tilt}deg)`, WebkitMaskImage: mask ? `url(${mask})` : undefined, maskImage: mask ? `url(${mask})` : undefined }}>
          <span>{b.text}</span>
        </div>
      );
    }
    case 'signs':
      return (
        <div className="b-signs">
          {b.groups.map((g, gi) => (
            <div key={gi} className="b-signgroup">
              {g.map((s, si) => (
                <svg key={si} viewBox="0 0 24 24" width="120" height="120" aria-hidden="true" style={{ transform: `rotate(${(((gi * 5 + si * 3) % 5) - 2) * 0.9}deg)` }}>
                  <path d={SIGN_PATHS[s]} fill="currentColor" />
                </svg>
              ))}
            </div>
          ))}
        </div>
      );
    case 'art': {
      const A = ART[b.art];
      return <div className={`b-art art-${b.art}`}><A labels={b.labels} /></div>;
    }
    case 'cols':
      return (
        <div className="b-cols">
          {b.cols.map((col, ci) => <div key={ci} className="b-col"><Blocks blocks={col} changed={changed} /></div>)}
        </div>
      );
  }
}
