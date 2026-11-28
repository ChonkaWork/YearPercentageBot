import { useLayoutEffect, useRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { audio } from '../../audio';
import type { PaintDef } from '../contentApi';

/* ---------------- icons ---------------- */

const ICONS: Record<string, string> = {
  back: 'M15 5l-7 7 7 7',
  fullscreen: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5',
  exitfs: 'M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5',
  pause: 'M8 5v14M16 5v14',
  lock: 'M7 11V8a5 5 0 0110 0v3M6 11h12v9H6z',
  copy: 'M9 9h10v11H9zM5 15V4h10',
  check: 'M5 12.5l4.5 4.5L19 7',
  close: 'M6 6l12 12M18 6L6 18',
  link: 'M10 14a4 4 0 005.7 0l3-3a4 4 0 00-5.7-5.7l-1 1M14 10a4 4 0 00-5.7 0l-3 3a4 4 0 005.7 5.7l1-1',
};
export function Icon({ name }: { name: keyof typeof ICONS }): JSX.Element {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d={ICONS[name]} />
    </svg>
  );
}

/** Mounted once in the shell: the dusk gradient that fills stars. */
export function SvgDefs(): JSX.Element {
  return (
    <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="ag-dusk" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffd23f" />
          <stop offset="0.45" stopColor="#ff6b3d" />
          <stop offset="1" stopColor="#ff3fa4" />
        </linearGradient>
      </defs>
    </svg>
  );
}

/* ---------------- buttons ---------------- */

type Variant = 'default' | 'primary' | 'magenta' | 'teal' | 'ghost' | 'danger';
export interface ButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'className'> {
  variant?: Variant;
  size?: 'sm' | 'md' | 'lg';
  block?: boolean;
  iconOnly?: boolean;
  sfx?: 'click' | 'back' | null;
  'data-testid'?: string;
  className?: string;
}

export function Button({ variant = 'default', size = 'md', block, iconOnly, sfx = 'click', onClick, children, className, ...rest }: ButtonProps): JSX.Element {
  const cls = [
    'btn',
    variant !== 'default' ? `btn-${variant}` : '',
    size !== 'md' ? `btn-${size}` : '',
    block ? 'btn-block' : '',
    iconOnly ? 'btn-icon' : '',
    className ?? '',
  ]
    .filter(Boolean)
    .join(' ');
  return (
    <button
      type="button"
      {...rest}
      className={cls}
      onClick={(e) => {
        if (sfx) audio.playSfx(sfx);
        onClick?.(e);
      }}
    >
      <span className="btn-label">{children}</span>
    </button>
  );
}

/* ---------------- stars ---------------- */

const STAR = 'M12 2.2l2.9 6.3 6.9.8-5.1 4.7 1.4 6.8L12 17.3 5.9 20.8l1.4-6.8L2.2 9.3l6.9-.8z';
export function Stars({ value, max = 3, pop, size, delayMs = 0 }: { value: number; max?: number; pop?: boolean; size?: number; delayMs?: number }): JSX.Element {
  const items: JSX.Element[] = [];
  for (let i = 0; i < max; i++) {
    const on = i < value;
    items.push(
      <svg
        key={i}
        viewBox="0 0 24 24"
        className={on ? 'star-on' : undefined}
        style={pop && on ? { animationDelay: `${delayMs + i * 380}ms` } : undefined}
      >
        <path d={STAR} className={on ? 'star-fg' : 'star-bg'} />
      </svg>,
    );
  }
  return (
    <span className={`stars${pop ? ' stars-pop' : ''}`} style={size ? { fontSize: size } : undefined} aria-label={`${value} of ${max} stars`}>
      {items}
    </span>
  );
}

/* ---------------- form controls ---------------- */

export function Field({ label, hint, children, testid }: { label: string; hint?: string; children: ReactNode; testid?: string }): JSX.Element {
  return (
    <div className="field" data-testid={testid}>
      <div className="field-label">
        <b>{label}</b>
        {hint ? <small>{hint}</small> : null}
      </div>
      <div className="field-ctrl">{children}</div>
    </div>
  );
}

export function Toggle({ checked, onChange, label, testid }: { checked: boolean; onChange(v: boolean): void; label: string; testid?: string }): JSX.Element {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      className="toggle"
      data-testid={testid}
      data-checked={checked ? '1' : '0'}
      onClick={() => {
        audio.playSfx('click');
        onChange(!checked);
      }}
    />
  );
}

export function Segmented<T extends string>({
  value,
  options,
  onChange,
  testid,
  label,
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange(v: T): void;
  testid?: string;
  label: string;
}): JSX.Element {
  return (
    <div className="seg" role="radiogroup" aria-label={label} data-testid={testid} data-value={value}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={o.value === value}
          className="seg-item"
          data-testid={testid ? `${testid}-${o.value}` : undefined}
          onClick={() => {
            audio.playSfx('click');
            onChange(o.value);
          }}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Slider({ value, onChange, label, testid, disabled }: { value: number; onChange(v: number): void; label: string; testid?: string; disabled?: boolean }): JSX.Element {
  const pct = Math.round(Math.min(1, Math.max(0, value)) * 100);
  return (
    <input
      type="range"
      min={0}
      max={100}
      step={1}
      value={pct}
      disabled={disabled}
      aria-label={label}
      data-testid={testid}
      className="slider"
      style={{ ['--p' as string]: `${pct}%` }}
      onChange={(e) => onChange(Number(e.target.value) / 100)}
    />
  );
}

/* ---------------- misc ---------------- */

export function PaintDot({ paint, size = 14 }: { paint: Pick<PaintDef, 'hex' | 'hex2'>; size?: number }): JSX.Element {
  const bg = paint.hex2 ? `linear-gradient(135deg, ${paint.hex}, ${paint.hex2})` : paint.hex;
  return <span className="dot" style={{ background: bg, width: size, height: size }} />;
}

/** Canvas filled by one of the render/previews draw functions. `drawKey` says when to redraw. */
export function PreviewCanvas({ draw, drawKey, w, h, label }: { draw(c: HTMLCanvasElement): void; drawKey: string; w: number; h: number; label: string }): JSX.Element {
  const ref = useRef<HTMLCanvasElement>(null);
  const drawRef = useRef(draw);
  drawRef.current = draw;
  useLayoutEffect(() => {
    const c = ref.current;
    if (!c) return;
    const dpr = Math.min(2, typeof window === 'undefined' ? 1 : window.devicePixelRatio || 1);
    c.width = Math.round(w * dpr);
    c.height = Math.round(h * dpr);
    try {
      drawRef.current(c);
    } catch {
      /* a failing preview must never take a screen down */
    }
  }, [drawKey, w, h]);
  return <canvas ref={ref} className="preview-canvas" role="img" aria-label={label} style={{ aspectRatio: `${w} / ${h}` }} />;
}

export function ScreenFrame({
  testid,
  title,
  onBack,
  right,
  children,
  className,
}: {
  testid: string;
  title: string;
  onBack?: () => void;
  right?: ReactNode;
  children: ReactNode;
  className?: string;
}): JSX.Element {
  return (
    <div className={`screen${className ? ` ${className}` : ''}`} data-testid={testid}>
      <header className="screen-head">
        {onBack ? (
          <Button iconOnly variant="ghost" sfx="back" onClick={onBack} aria-label="Back" data-testid="btn-back">
            <Icon name="back" />
          </Button>
        ) : null}
        <h1>{title}</h1>
        <div className="spacer" />
        {right}
      </header>
      <div className="screen-body">{children}</div>
    </div>
  );
}
