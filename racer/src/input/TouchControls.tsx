import { useCallback, useEffect, useRef, useState } from 'react';
import type { PointerEvent as RPointerEvent } from 'react';
import type { InputManager } from './index';
import type { Settings } from '../shared/types';
import { foldPointers, hitTest, slideSteer, stageDeltaX, type PointerRec, type TouchId, type TouchTarget } from './touch';
import './touch.css';

interface Rec extends PointerRec {
  downX: number;
  downY: number;
}

interface Pressed {
  left: boolean;
  right: boolean;
  boost: boolean;
  brake: boolean;
  gas: boolean;
  slide: number;
}

const IDLE: Pressed = { left: false, right: false, boost: false, brake: false, gas: false, slide: 0 };
const CELL = 25;

function collectTargets(root: HTMLElement): TouchTarget[] {
  const out: TouchTarget[] = [];
  root.querySelectorAll<HTMLElement>('[data-tc]').forEach((el) => {
    const r = el.getBoundingClientRect();
    out.push({ id: el.dataset.tc as TouchId, shape: el.dataset.shape === 'circle' ? 'circle' : 'rect', x: r.left, y: r.top, w: r.width, h: r.height });
  });
  return out;
}

function BoostRing(props: { meter: number }): JSX.Element {
  const m = Number.isFinite(props.meter) ? Math.max(0, Math.min(100, props.meter)) : 0;
  const arcs = [];
  for (let i = 0; i < 4; i++) {
    const f = Math.max(0, Math.min(1, (m - i * CELL) / CELL));
    const rot = `rotate(${-90 + i * 90 + 2.5} 50 50)`;
    arcs.push(
      <g key={i} transform={rot}>
        <circle className="tc-ring-track" cx="50" cy="50" r="46" pathLength="100" strokeDasharray="21 79" />
        {f > 0 && <circle className="tc-ring-fill" cx="50" cy="50" r="46" pathLength="100" strokeDasharray={`${(21 * f).toFixed(2)} 100`} />}
      </g>,
    );
  }
  return (
    <svg className="tc-ring" viewBox="0 0 100 100" aria-hidden="true">
      {arcs}
    </svg>
  );
}

function Chevron(props: { dir: 'l' | 'r' }): JSX.Element {
  return (
    <svg className="tc-chev" viewBox="0 0 40 40" aria-hidden="true">
      <path d={props.dir === 'l' ? 'M25 7 L11 20 L25 33' : 'M15 7 L29 20 L15 33'} />
    </svg>
  );
}

export function TouchControls(props: {
  input: InputManager;
  scheme: Settings['controlScheme'];
  autoAccel: boolean;
  meter: number;
}): JSX.Element {
  const { input, scheme, autoAccel, meter } = props;
  const rootRef = useRef<HTMLDivElement>(null);
  const recs = useRef(new Map<number, Rec>());
  const [pressed, setPressed] = useState<Pressed>(IDLE);
  const slide = scheme === 'slide';

  const sync = useCallback((): void => {
    const t = input.touch;
    foldPointers(recs.current.values(), t);
    if (slide) t.left = t.right = false;
    setPressed((p) =>
      p.left === t.left && p.right === t.right && p.boost === t.boost && p.brake === t.brake && p.gas === t.gas && p.slide === t.slide
        ? p
        : { left: t.left, right: t.right, boost: t.boost, brake: t.brake, gas: t.gas, slide: t.slide },
    );
  }, [input, slide]);

  // Release everything when the scheme changes or the controls go away.
  useEffect(() => {
    const map = recs.current;
    return () => {
      map.clear();
      const t = input.touch;
      t.left = t.right = t.boost = t.brake = t.gas = false;
      t.slide = 0;
    };
  }, [input, scheme, autoAccel]);

  const resolve = (rec: Rec, e: RPointerEvent<HTMLElement>): void => {
    const root = rootRef.current;
    if (!root) return;
    if (rec.mode === 'pad') {
      const rotated = !!root.closest('[data-stage-rotated="true"]');
      const dx = stageDeltaX(e.clientX - rec.downX, e.clientY - rec.downY, rotated);
      rec.slide = slideSteer(dx, 0, root.offsetWidth);
    } else {
      const slop = Math.min(window.innerWidth, window.innerHeight) * 0.02;
      rec.target = hitTest(collectTargets(root), e.clientX, e.clientY, slop);
    }
  };

  const down = (padZone: boolean) => (e: RPointerEvent<HTMLElement>): void => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.preventDefault();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      /* pointer already gone */
    }
    const rec: Rec = { mode: padZone ? 'pad' : 'hit', target: null, slide: 0, downX: e.clientX, downY: e.clientY };
    recs.current.set(e.pointerId, rec);
    resolve(rec, e);
    sync();
  };
  const move = (e: RPointerEvent<HTMLElement>): void => {
    const rec = recs.current.get(e.pointerId);
    if (!rec) return;
    resolve(rec, e);
    sync();
  };
  const up = (e: RPointerEvent<HTMLElement>): void => {
    if (!recs.current.delete(e.pointerId)) return;
    sync();
  };

  const cls = (id: keyof Pressed, base: string): string => `${base}${pressed[id] ? ' is-pressed' : ''}`;
  const ready = Number.isFinite(meter) && meter >= CELL;
  const handlers = (padZone: boolean) => ({
    onPointerDown: down(padZone),
    onPointerMove: move,
    onPointerUp: up,
    onPointerCancel: up,
    onLostPointerCapture: up,
    onContextMenu: (e: RPointerEvent<HTMLElement> | { preventDefault(): void }) => e.preventDefault(),
  });

  return (
    <div
      ref={rootRef}
      className="touch-controls play-area"
      data-testid="touch-controls"
      data-scheme={scheme}
      data-meter={Math.round(Number.isFinite(meter) ? meter : 0)}
    >
      <div className={`tc-zone tc-zone--left${slide ? ' tc-zone--pad' : ''}`} {...handlers(slide)}>
        {slide ? (
          <div className="tc-pad" data-testid="touch-pad" data-slide={pressed.slide.toFixed(2)}>
            <div className="tc-pad-knob" style={{ transform: `translateX(${(pressed.slide * 9).toFixed(1)}vmin)` }} />
          </div>
        ) : (
          <>
            <div className={cls('left', 'tc-btn tc-steer tc-steer--left')} data-tc="left" data-testid="touch-left" aria-label="Steer left">
              <Chevron dir="l" />
            </div>
            <div className={cls('right', 'tc-btn tc-steer tc-steer--right')} data-tc="right" data-testid="touch-right" aria-label="Steer right">
              <Chevron dir="r" />
            </div>
          </>
        )}
      </div>
      <div className="tc-zone tc-zone--right" {...handlers(false)}>
        {!autoAccel && (
          <div className={cls('gas', 'tc-btn tc-round tc-gas')} data-tc="gas" data-shape="circle" data-testid="touch-gas" aria-label="Gas">
            <span>GAS</span>
          </div>
        )}
        <div className={cls('brake', 'tc-btn tc-round tc-brake')} data-tc="brake" data-shape="circle" data-testid="touch-brake" aria-label="Brake">
          <span>BRAKE</span>
        </div>
        <div className={`${cls('boost', 'tc-btn tc-round tc-boost')}${ready ? ' is-ready' : ''}`} data-tc="boost" data-shape="circle" data-testid="touch-boost" aria-label="Boost">
          <BoostRing meter={meter} />
          <span>BOOST</span>
        </div>
      </div>
    </div>
  );
}
