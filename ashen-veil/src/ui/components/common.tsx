import { create } from 'zustand';
import { useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import type { PortraitId, RelicIconId, UiIconId } from '../../content/artIds';
import { getRelicDef } from '../../content/relics';
import { STATUSES, statusSortKey } from '../../engine/statuses';
import type { StatusId, StatusMap } from '../../engine/types';
import { audio } from '../../audio/audio';
import { PORTRAITS, RELIC_ICONS, STATUS_ICONS, UI_ICONS } from '../art';

// ---------------------------------------------------------------------------
// Tooltips: one global layer, positioned and clamped to the viewport.
// ---------------------------------------------------------------------------

interface TipState {
  content: ReactNode | null;
  rect: DOMRect | null;
  owner: unknown;
  show(content: ReactNode, rect: DOMRect, owner: unknown): void;
  hide(owner?: unknown): void;
}

export const useTip = create<TipState>((set, get) => ({
  content: null,
  rect: null,
  owner: null,
  show: (content, rect, owner) => set({ content, rect, owner }),
  hide: (owner) => {
    if (owner === undefined || get().owner === owner) set({ content: null, rect: null, owner: null });
  },
}));

export function Tip({ content, children, className }: { content: ReactNode; children: ReactNode; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const show = () => {
    if (ref.current) useTip.getState().show(content, ref.current.getBoundingClientRect(), ref.current);
  };
  const hide = () => useTip.getState().hide(ref.current);
  useEffect(() => {
    const el = ref.current;
    return () => useTip.getState().hide(el);
  }, []);
  return (
    <span
      ref={ref}
      className={`tip-anchor ${className ?? ''}`}
      onMouseEnter={show}
      onMouseLeave={hide}
      onFocus={show}
      onBlur={hide}
      onPointerDown={(e) => {
        if (e.pointerType === 'touch') {
          const st = useTip.getState();
          if (st.owner === ref.current) hide();
          else show();
        }
      }}
      tabIndex={0}
    >
      {children}
    </span>
  );
}

export function TooltipLayer() {
  const { content, rect } = useTip();
  const boxRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const box = boxRef.current;
    if (!box || !rect) return;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const bw = box.offsetWidth;
    const bh = box.offsetHeight;
    let left = rect.left + rect.width / 2 - bw / 2;
    left = Math.max(8, Math.min(vw - bw - 8, left));
    let top = rect.top - bh - 10;
    if (top < 8) top = rect.bottom + 10;
    top = Math.max(8, Math.min(vh - bh - 8, top));
    box.style.left = `${left}px`;
    box.style.top = `${top}px`;
    box.style.opacity = '1';
  }, [content, rect]);
  useEffect(() => {
    const hide = () => useTip.getState().hide();
    const onDown = (e: PointerEvent) => {
      if (e.pointerType !== 'touch') hide();
    };
    window.addEventListener('scroll', hide, true);
    window.addEventListener('pointerdown', onDown, true);
    return () => {
      window.removeEventListener('scroll', hide, true);
      window.removeEventListener('pointerdown', onDown, true);
    };
  }, []);
  if (!content || !rect) return null;
  return createPortal(
    <div ref={boxRef} className="tooltip" role="tooltip" style={{ opacity: 0 }}>
      {content}
    </div>,
    document.body,
  );
}

// ---------------------------------------------------------------------------
// Icons and art wrappers
// ---------------------------------------------------------------------------

export function UiIcon({ id, size, className }: { id: UiIconId; size?: number; className?: string }) {
  const C = UI_ICONS[id];
  return <C size={size} className={className} />;
}

export function Portrait({ id, className, title }: { id: PortraitId; className?: string; title?: string }) {
  const C = PORTRAITS[id];
  return <C className={className} title={title} />;
}

export function RelicIcon({ id, size = 40, className }: { id: string; size?: number; className?: string }) {
  const def = getRelicDef(id);
  const C = RELIC_ICONS[def.icon as RelicIconId];
  return <C size={size} className={className} />;
}

export function RelicTip({ id }: { id: string }) {
  const def = getRelicDef(id);
  return (
    <div className="tip-relic">
      <div className="tip-title">
        {def.name}
        <span className={`rarity rarity--${def.rarity}`}>{def.rarity}</span>
      </div>
      <div className="tip-body">{def.description}</div>
      <div className="tip-flavor">“{def.flavor}”</div>
    </div>
  );
}

export function RelicBadge({ id, size = 38, pulse }: { id: string; size?: number; pulse?: number }) {
  return (
    <Tip content={<RelicTip id={id} />} className="relic-badge">
      <span key={pulse} className={pulse ? 'relic-badge__inner relic-badge__inner--pulse' : 'relic-badge__inner'} data-relic={id}>
        <RelicIcon id={id} size={size} />
      </span>
    </Tip>
  );
}

// ---------------------------------------------------------------------------
// Bars and statuses
// ---------------------------------------------------------------------------

export function HpBar({ hp, maxHp, block = 0, compact }: { hp: number; maxHp: number; block?: number; compact?: boolean }) {
  const pct = Math.max(0, Math.min(100, (hp / Math.max(1, maxHp)) * 100));
  return (
    <div className={`hpbar ${block > 0 ? 'hpbar--blocked' : ''} ${compact ? 'hpbar--compact' : ''}`}>
      <div className="hpbar__track">
        <div className="hpbar__lag" style={{ width: `${pct}%` }} />
        <div className="hpbar__fill" style={{ width: `${pct}%` }} />
      </div>
      <div className="hpbar__label">
        {hp}/{maxHp}
      </div>
      {block > 0 && (
        <div className="hpbar__block" key={block}>
          <UiIcon id="block" size={26} />
          <span>{block}</span>
        </div>
      )}
    </div>
  );
}

export function StatusRow({ statuses, owner }: { statuses: StatusMap; owner: 'player' | 'enemy' }) {
  const ids = (Object.keys(statuses) as StatusId[])
    .filter((id) => (statuses[id] ?? 0) > 0 && STATUSES[id])
    .sort((a, b) => statusSortKey(a) - statusSortKey(b));
  if (ids.length === 0) return <div className="status-row status-row--empty" />;
  return (
    <div className="status-row">
      {ids.map((id) => {
        const def = STATUSES[id];
        const n = statuses[id] ?? 0;
        const Icon = STATUS_ICONS[id];
        return (
          <Tip
            key={id}
            content={
              <div>
                <div className="tip-title">
                  {def.name}
                  {!def.flag && <span className="tip-amount">{n}</span>}
                </div>
                <div className="tip-body">{owner === 'player' && def.powerText ? def.powerText(n) : def.describe(n)}</div>
              </div>
            }
          >
            <span className={`status status--${def.kind}`} data-status={id}>
              <Icon size={22} />
              {!def.flag && <b>{n}</b>}
            </span>
          </Tip>
        );
      })}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Modal
// ---------------------------------------------------------------------------

export function Modal({
  title,
  subtitle,
  children,
  onClose,
  wide,
  className,
}: {
  title?: ReactNode;
  subtitle?: ReactNode;
  children: ReactNode;
  onClose?: () => void;
  wide?: boolean;
  className?: string;
}) {
  useEffect(() => {
    if (!onClose) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose?.()}>
      <div className={`modal panel panel--ornate ${wide ? 'modal--wide' : ''} ${className ?? ''}`} role="dialog" aria-modal="true">
        {(title || onClose) && (
          <div className="modal__head">
            <div>
              {title && <h2 className="title">{title}</h2>}
              {subtitle && <p className="subtitle">{subtitle}</p>}
            </div>
            {onClose && (
              <button
                className="btn btn--icon btn--ghost modal__close"
                onClick={() => {
                  audio.play('click');
                  onClose();
                }}
                aria-label="Close"
              >
                <UiIcon id="close" size={22} />
              </button>
            )}
          </div>
        )}
        <div className="modal__body">{children}</div>
      </div>
    </div>
  );
}

export function Button({
  children,
  onClick,
  variant,
  small,
  disabled,
  title,
  className,
  testId,
}: {
  children: ReactNode;
  onClick?: () => void;
  variant?: 'primary' | 'danger' | 'ghost';
  small?: boolean;
  disabled?: boolean;
  title?: string;
  className?: string;
  testId?: string;
}) {
  return (
    <button
      className={`btn ${variant ? `btn--${variant}` : ''} ${small ? 'btn--small' : ''} ${className ?? ''}`}
      onClick={() => {
        if (disabled) return;
        audio.play('click');
        onClick?.();
      }}
      onMouseEnter={() => !disabled && audio.play('hover')}
      disabled={disabled}
      title={title}
      data-testid={testId}
    >
      {children}
    </button>
  );
}
