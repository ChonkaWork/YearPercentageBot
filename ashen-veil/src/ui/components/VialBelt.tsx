import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { getVialDef } from '../../content/vials';
import { canUseVial, vialNeedsTarget } from '../../engine/run';
import { useGame } from '../../state/store';
import { VialIcon } from '../art/icons/vialIcons';
import { Tip, useTip } from './common';

/** Icon for a vial id. */
export function VialArt({ id, size = 40, className }: { id: string; size?: number; className?: string }) {
  const def = getVialDef(id);
  return <VialIcon shape={def.art.shape} palette={def.art.palette} size={size} className={className} />;
}

/** Tooltip body for a vial (name, rarity, description, flavor). */
export function VialTip({ id }: { id: string }) {
  const def = getVialDef(id);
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

const canHover = () => typeof window !== 'undefined' && window.matchMedia?.('(hover: hover)').matches;

export function VialBelt() {
  const run = useGame((s) => s.run);
  const useVialAction = useGame((s) => s.useVial);
  const enemyPhaseRunning = useGame((s) => s.enemyPhaseRunning);
  const [open, setOpen] = useState<number | null>(null);
  const [targeting, setTargeting] = useState<number | null>(null);
  const [bump, setBump] = useState<{ slot: number; n: number } | null>(null);
  const prev = useRef<string[] | null>(null);
  const socketRefs = useRef<(HTMLElement | null)[]>([]);

  const vials = run?.vials ?? [];
  // Bump the socket when a vial is gained.
  useEffect(() => {
    const before = prev.current;
    prev.current = vials;
    if (!before || vials.length <= before.length) return;
    setBump((b) => ({ slot: vials.length - 1, n: (b?.n ?? 0) + 1 }));
  }, [vials]);

  // Slots shift when a vial is removed; drop stale selections.
  useEffect(() => {
    if (open !== null && open >= vials.length) setOpen(null);
    if (targeting !== null && targeting >= vials.length) setTargeting(null);
  }, [vials.length, open, targeting]);

  const combat = run && run.room === 'combat' ? run.combat : null;
  const locked = !!combat && (enemyPhaseRunning || combat.phase !== 'player' || !!combat.pending);
  useEffect(() => {
    if (locked) setTargeting(null);
  }, [locked]);

  if (!run) return null;
  const hover = canHover();

  const use = (slot: number) => {
    setOpen(null);
    if (vialNeedsTarget(run, slot) && combat) {
      const living = combat.enemies.filter((e) => e.alive);
      if (living.length === 1) {
        useVialAction(slot, living[0].uid);
        return;
      }
      setTargeting(slot);
      return;
    }
    useVialAction(slot);
  };

  return (
    <div className="vial-belt" data-testid="vial-belt" role="group" aria-label="Vial belt">
      {Array.from({ length: run.vialSlots }, (_, i) => {
        const id = vials[i];
        if (!id) {
          return <span key={i} className="vial-socket vial-socket--empty" data-testid={`vial-slot-${i}`} aria-label="Empty vial slot" />;
        }
        const def = getVialDef(id);
        const bumped = bump?.slot === i ? bump.n : 0;
        return (
          <Tip key={i} className="vial-socket-anchor" content={hover && open !== i ? <VialTip id={id} /> : null}>
            <button
              ref={(el) => {
                socketRefs.current[i] = el;
              }}
              className={`vial-socket vial-socket--filled vial-socket--${def.rarity} ${open === i ? 'is-open' : ''}`}
              onClick={() => {
                useTip.getState().hide();
                setTargeting(null);
                setOpen(open === i ? null : i);
              }}
              aria-label={`${def.name}. ${def.description}`}
              aria-expanded={open === i}
              data-testid={`vial-slot-${i}`}
              data-vial={id}
            >
              <span key={bumped} className={bumped ? 'vial-socket__icon vial-socket__icon--bump' : 'vial-socket__icon'}>
                <VialArt id={id} size={38} />
              </span>
            </button>
          </Tip>
        );
      })}
      {open !== null && vials[open] && (
        <VialPopover
          slot={open}
          anchor={socketRefs.current[open]}
          locked={locked}
          onClose={() => setOpen(null)}
          onUse={() => use(open)}
        />
      )}
      {targeting !== null && vials[targeting] && <TargetOverlay slot={targeting} onCancel={() => setTargeting(null)} />}
    </div>
  );
}

// --------------------------------------------------------------- popover

function VialPopover({
  slot,
  anchor,
  locked,
  onClose,
  onUse,
}: {
  slot: number;
  anchor: HTMLElement | null;
  locked: boolean;
  onClose(): void;
  onUse(): void;
}) {
  const run = useGame((s) => s.run)!;
  const discard = useGame((s) => s.discardVial);
  const enemyPhaseRunning = useGame((s) => s.enemyPhaseRunning);
  const [confirm, setConfirm] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);
  const id = run.vials[slot];
  const def = getVialDef(id);

  useLayoutEffect(() => {
    const box = boxRef.current;
    if (!box || !anchor) return;
    const place = () => {
      const r = anchor.getBoundingClientRect();
      const bw = box.offsetWidth;
      const left = Math.max(8, Math.min(window.innerWidth - bw - 8, r.left + r.width / 2 - bw / 2));
      box.style.left = `${left}px`;
      box.style.top = `${r.bottom + 10}px`;
      box.style.setProperty('--arrow-x', `${Math.max(14, Math.min(bw - 14, r.left + r.width / 2 - left))}px`);
      box.style.visibility = 'visible';
    };
    place();
    window.addEventListener('resize', place);
    return () => window.removeEventListener('resize', place);
  }, [anchor, slot]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (boxRef.current?.contains(t) || anchor?.contains(t)) return;
      onClose();
    };
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('pointerdown', onDown, true);
    return () => {
      window.removeEventListener('keydown', onKey, true);
      window.removeEventListener('pointerdown', onDown, true);
    };
  }, [anchor, onClose]);

  const check = canUseVial(run, slot);
  const reason = locked ? (enemyPhaseRunning || run.combat?.phase === 'enemy' ? 'It is not your turn.' : 'Resolve your choice first.') : check.ok ? null : check.reason;
  const canDiscard = !(run.room === 'combat' && run.combat?.phase === 'enemy') && !enemyPhaseRunning;

  return createPortal(
    <div ref={boxRef} className="vial-popover panel" role="dialog" aria-label={def.name} data-testid="vial-popover" style={{ visibility: 'hidden' }}>
      <div className="vial-popover__head">
        <div className="vial-popover__icon">
          <VialArt id={id} size={52} />
        </div>
        <div>
          <div className="vial-popover__name">{def.name}</div>
          <span className={`rarity rarity--${def.rarity}`}>{def.rarity}</span>
          <span className="vial-popover__kind">{def.target === 'enemy' ? 'Thrown at an enemy' : def.outOfCombat ? 'Usable anywhere' : 'Self'}</span>
        </div>
      </div>
      <p className="vial-popover__desc">{def.description}</p>
      <p className="vial-popover__flavor">“{def.flavor}”</p>
      {reason && (
        <p className="vial-popover__reason" data-testid="vial-reason">
          {reason}
        </p>
      )}
      <div className="vial-popover__actions">
        <button
          className="btn btn--primary btn--small"
          disabled={!!reason}
          onClick={onUse}
          data-testid="vial-use"
        >
          Use
        </button>
        <button
          className={`btn btn--small ${confirm ? 'btn--danger' : 'btn--ghost'}`}
          disabled={!canDiscard}
          onClick={() => {
            if (!confirm) {
              setConfirm(true);
              return;
            }
            onClose();
            discard(slot);
          }}
          data-testid="vial-discard"
        >
          {confirm ? 'Confirm discard' : 'Discard'}
        </button>
      </div>
    </div>,
    document.body,
  );
}

// ------------------------------------------------------- target overlay

interface TargetRect {
  index: number;
  uid: string;
  name: string;
  left: number;
  top: number;
  width: number;
  height: number;
}

function TargetOverlay({ slot, onCancel }: { slot: number; onCancel(): void }) {
  const run = useGame((s) => s.run)!;
  const use = useGame((s) => s.useVial);
  const combat = run.combat;
  const [rects, setRects] = useState<TargetRect[]>([]);
  const def = getVialDef(run.vials[slot]);

  useLayoutEffect(() => {
    const measure = () => {
      const out: TargetRect[] = [];
      combat?.enemies.forEach((e, index) => {
        if (!e.alive) return;
        const el = document.querySelector(`[data-enemy-uid="${e.uid}"] .combatant__figure`);
        if (!el) return;
        const r = el.getBoundingClientRect();
        out.push({ index, uid: e.uid, name: e.name, left: r.left, top: r.top, width: r.width, height: r.height });
      });
      setRects((old) => (JSON.stringify(old) === JSON.stringify(out) ? old : out));
    };
    measure();
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);
    // Enemies idle-bob and enter with animations; keep the highlights glued to them.
    const timer = window.setInterval(measure, 120);
    return () => {
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure, true);
      window.clearInterval(timer);
    };
  }, [combat]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onCancel();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onCancel]);

  return createPortal(
    <div className="vial-target" data-testid="vial-target-overlay" onPointerDown={(e) => e.target === e.currentTarget && onCancel()}>
      <div
        className="vial-target__banner panel"
        style={{ top: (document.querySelector('.topbar')?.getBoundingClientRect().bottom ?? 56) + 12 }}
      >
        <VialArt id={run.vials[slot]} size={30} />
        <span>Choose a target for {def.name}</span>
        <button className="btn btn--ghost btn--small" onClick={onCancel} data-testid="vial-target-cancel">
          Cancel
        </button>
      </div>
      {rects.map((r) => {
        const w = Math.max(r.width, 56);
        const h = Math.max(r.height, 56);
        return (
          <button
            key={r.uid}
            className="vial-target__btn"
            style={{ left: r.left + r.width / 2 - w / 2, top: r.top + r.height / 2 - h / 2, width: w, height: h }}
            onClick={() => {
              onCancel();
              use(slot, r.uid);
            }}
            aria-label={`Target ${r.name}`}
            data-testid={`vial-target-${r.index}`}
          />
        );
      })}
    </div>,
    document.body,
  );
}
