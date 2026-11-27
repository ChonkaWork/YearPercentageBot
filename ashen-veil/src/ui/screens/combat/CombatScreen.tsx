import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { getCardDef } from '../../../content/cards';
import { canPlayCard, cardNeedsTarget } from '../../../engine/combat/api';
import { incomingDamage } from '../../../engine/describe';
import { effectiveCost } from '../../../engine/combat/core';
import type { CombatCard, CombatState } from '../../../engine/types';
import { useGame } from '../../../state/store';
import { Backdrop } from '../../components/Atmosphere';
import { CardView, KeywordList, cardBodyPx } from '../../components/Card';
import { Button, UiIcon } from '../../components/common';
import { DeckViewer, sortCards } from '../../components/DeckViews';
import { EnemyView, HeroView } from './Combatants';
import { useCombatFx, type CombatFx } from './useCombatFx';

interface DragState {
  uid: string;
  startX: number;
  startY: number;
  x: number;
  y: number;
  moved: boolean;
}

interface Ghost {
  id: number;
  card: CombatCard;
  left: number;
  top: number;
  width: number;
  dx: number;
  dy: number;
}

let ghostSeq = 0;

function useViewport() {
  const [vp, setVp] = useState(() => ({ w: window.innerWidth, h: window.innerHeight }));
  useEffect(() => {
    const on = () => setVp({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener('resize', on);
    return () => window.removeEventListener('resize', on);
  }, []);
  return vp;
}

export function CombatScreen({ combat, readOnly = false }: { combat: CombatState; readOnly?: boolean }) {
  const settings = useGame((s) => s.settings);
  const playCardAction = useGame((s) => s.playCard);
  const endTurn = useGame((s) => s.endTurn);
  const enemyPhaseRunning = useGame((s) => s.enemyPhaseRunning);
  const toast = useGame((s) => s.toast);
  const fx = useCombatFx(combat, { reducedMotion: settings.reducedMotion });
  const vp = useViewport();
  const mobile = vp.w < 760;

  const [selected, setSelected] = useState<string | null>(null);
  const [hoverEnemy, setHoverEnemy] = useState<string | null>(null);
  const [drag, setDrag] = useState<DragState | null>(null);
  const [pointer, setPointer] = useState<{ x: number; y: number } | null>(null);
  const [ghosts, setGhosts] = useState<Ghost[]>([]);
  const [pileView, setPileView] = useState<'draw' | 'discard' | 'exhaust' | null>(null);
  const [logOpen, setLogOpen] = useState(settings.showLog && !mobile);
  const [rejectPulse, setRejectPulse] = useState<{ uid: string; n: number } | null>(null);
  const handRef = useRef<HTMLDivElement>(null);
  const [handWidth, setHandWidth] = useState(0);
  useLayoutEffect(() => {
    const el = handRef.current;
    if (!el) return;
    setHandWidth(el.clientWidth);
    const ro = new ResizeObserver(() => setHandWidth(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const interactive = !readOnly && combat.phase === 'player' && !combat.pending;
  const living = combat.enemies.filter((e) => e.alive);
  const activeUid = drag?.uid ?? selected;
  const activeCard = activeUid ? combat.hand.find((c) => c.uid === activeUid) ?? null : null;
  const activeNeedsTarget = activeCard ? cardNeedsTarget(activeCard) : false;
  const activePlayable = activeCard ? canPlayCard(combat, activeCard.uid).ok : false;

  useEffect(() => {
    if (selected && !combat.hand.some((c) => c.uid === selected)) setSelected(null);
  }, [combat.hand, selected]);
  useEffect(() => {
    if (!interactive) {
      setSelected(null);
      setDrag(null);
    }
  }, [interactive]);
  useEffect(() => {
    if (hoverEnemy && !living.some((e) => e.uid === hoverEnemy)) setHoverEnemy(null);
  }, [living, hoverEnemy]);

  // Track the pointer for the targeting arrow while a targeted card is selected (mouse only).
  useEffect(() => {
    if (!selected || !activeNeedsTarget || mobile) return;
    const onMove = (e: PointerEvent) => setPointer({ x: e.clientX, y: e.clientY });
    window.addEventListener('pointermove', onMove);
    return () => window.removeEventListener('pointermove', onMove);
  }, [selected, activeNeedsTarget, mobile]);

  const spawnGhost = useCallback((card: CombatCard, targetUid: string | null) => {
    const el = document.querySelector(`[data-hand-uid="${card.uid}"] .card`);
    if (!el) return;
    const r = el.getBoundingClientRect();
    let tx = window.innerWidth / 2;
    let ty = window.innerHeight * 0.38;
    if (targetUid) {
      const t = document.querySelector(`[data-enemy-uid="${targetUid}"] .combatant__figure`);
      if (t) {
        const tr = t.getBoundingClientRect();
        tx = tr.left + tr.width / 2;
        ty = tr.top + tr.height / 2;
      }
    }
    const g: Ghost = { id: ++ghostSeq, card, left: r.left, top: r.top, width: r.width, dx: tx - (r.left + r.width / 2), dy: ty - (r.top + r.height / 2) };
    setGhosts((gs) => [...gs, g]);
    window.setTimeout(() => setGhosts((gs) => gs.filter((x) => x.id !== g.id)), 520);
  }, []);

  const tryPlay = useCallback(
    (uid: string, targetUid: string | null) => {
      const card = combat.hand.find((c) => c.uid === uid);
      if (!card) return;
      const target = cardNeedsTarget(card) ? targetUid ?? (living.length === 1 ? living[0].uid : null) : null;
      if (cardNeedsTarget(card) && !target) {
        toast('Choose a target.', 'error');
        return;
      }
      const check = canPlayCard(combat, uid, target);
      if (!check.ok) {
        toast(check.reason, 'error');
        setRejectPulse((p) => ({ uid, n: (p?.n ?? 0) + 1 }));
        return;
      }
      if (settings.animations) spawnGhost(card, target);
      if (playCardAction(uid, target)) {
        setSelected(null);
        setHoverEnemy(null);
      }
    },
    [combat, living, playCardAction, settings.animations, spawnGhost, toast],
  );

  const onCardClick = useCallback(
    (uid: string) => {
      if (!interactive) return;
      const card = combat.hand.find((c) => c.uid === uid);
      if (!card) return;
      const needs = cardNeedsTarget(card);
      if (selected === uid) {
        if (!needs) tryPlay(uid, null);
        else if (living.length === 1) tryPlay(uid, living[0].uid);
        else setSelected(null);
        return;
      }
      const check = canPlayCard(combat, uid);
      if (!check.ok) {
        toast(check.reason, 'error');
        setRejectPulse((p) => ({ uid, n: (p?.n ?? 0) + 1 }));
        if (!mobile) return;
      }
      setSelected(uid);
    },
    [combat, interactive, living, mobile, selected, toast, tryPlay],
  );

  const onEnemyClick = (uid: string) => {
    if (!interactive) return;
    if (selected && activeCard && activeNeedsTarget) tryPlay(selected, uid);
  };

  // Keyboard shortcuts.
  useEffect(() => {
    if (readOnly) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement) return;
      if (document.querySelector('.modal-backdrop')) return;
      if (e.key === 'Escape') {
        setSelected(null);
        return;
      }
      if ((e.key === 'e' || e.key === 'E') && interactive) {
        endTurn();
        return;
      }
      if (/^[0-9]$/.test(e.key) && interactive) {
        const idx = e.key === '0' ? 9 : Number(e.key) - 1;
        const card = combat.hand[idx];
        if (card) onCardClick(card.uid);
        return;
      }
      if (e.key === 'Enter' && interactive && selected) {
        const card = combat.hand.find((c) => c.uid === selected);
        if (!card) return;
        tryPlay(selected, cardNeedsTarget(card) ? hoverEnemy ?? living[0]?.uid ?? null : null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [combat.hand, endTurn, hoverEnemy, interactive, living, onCardClick, readOnly, selected, tryPlay]);

  // Pointer drag handling for hand cards.
  const onPointerDown = (e: React.PointerEvent, uid: string) => {
    if (!interactive || e.button !== 0) return;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    setDrag({ uid, startX: e.clientX, startY: e.clientY, x: e.clientX, y: e.clientY, moved: false });
  };
  const onPointerMove = (e: React.PointerEvent, uid: string) => {
    if (!drag || drag.uid !== uid) return;
    const moved = drag.moved || Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY) > 14;
    setDrag({ ...drag, x: e.clientX, y: e.clientY, moved });
    if (moved) {
      const card = combat.hand.find((c) => c.uid === uid);
      if (card && cardNeedsTarget(card)) {
        const el = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-enemy-uid]');
        setHoverEnemy(el ? el.getAttribute('data-enemy-uid') : null);
      }
    }
  };
  const onPointerUp = (e: React.PointerEvent, uid: string) => {
    if (!drag || drag.uid !== uid) return;
    const d = drag;
    setDrag(null);
    if (!d.moved) {
      onCardClick(uid);
      return;
    }
    const card = combat.hand.find((c) => c.uid === uid);
    if (!card) return;
    if (cardNeedsTarget(card)) {
      const el = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-enemy-uid]');
      const target = el?.getAttribute('data-enemy-uid') ?? null;
      if (target) tryPlay(uid, target);
      else setHoverEnemy(null);
    } else {
      const handTop = handRef.current?.getBoundingClientRect().top ?? window.innerHeight * 0.7;
      if (e.clientY < handTop - 10) tryPlay(uid, null);
    }
  };

  const playableCount = combat.hand.filter((c) => canPlayCard(combat, c.uid).ok).length;
  const lethal = interactive && incomingDamage(combat).lethal;
  const arrow = useArrow(activeCard, activeNeedsTarget, drag, pointer, selected, mobile);
  const backdrop = combat.backdrop;

  return (
    <div
      className={`combat combat--${combat.kind} ${activeCard && activeNeedsTarget ? 'combat--targeting' : ''} ${readOnly ? 'combat--ended' : ''}`}
      data-testid="combat-screen"
    >
      <Backdrop id={backdrop} />
      <div key={fx.flash} className={fx.flash ? 'damage-flash' : ''} aria-hidden />
      <div
        className="battlefield"
        onClick={(e) => {
          if ((e.target as HTMLElement).closest('[data-enemy-uid], .combatant--hero, .tip-anchor')) return;
          setSelected(null);
        }}
      >
        <div className="battlefield__hero">
          <HeroView combat={combat} fx={fx} />
        </div>
        <div className="battlefield__enemies">
          {combat.enemies.map((e, i) => (
            <EnemyView
              key={e.uid}
              index={i}
              combat={combat}
              enemy={e}
              fx={fx}
              targetable={!!activeCard && activeNeedsTarget && e.alive && interactive}
              targeted={hoverEnemy === e.uid && !!activeCard && activeNeedsTarget}
              onClick={() => onEnemyClick(e.uid)}
              onHover={(h) => {
                if (h) setHoverEnemy(e.uid);
                else setHoverEnemy((cur) => (cur === e.uid ? null : cur));
              }}
            />
          ))}
        </div>
      </div>

      {logOpen ? (
        <div className="combat-log panel" data-testid="combat-log">
          <button className="combat-log__toggle" onClick={() => setLogOpen(false)} aria-label="Hide combat log">
            Chronicle ▾
          </button>
          <ol>
            {combat.log.slice(-9).map((l) => (
              <li key={l.id} className={`log log--${l.tone}`}>
                {l.text}
              </li>
            ))}
          </ol>
        </div>
      ) : (
        <button className="combat-log__open btn btn--small btn--ghost" onClick={() => setLogOpen(true)}>
          Chronicle ▸
        </button>
      )}

      <div className="combat-hud">
        <div className="combat-hud__left">
          <EnergyOrb combat={combat} fx={fx} />
          <PileButton label="Draw" icon="draw_pile" count={combat.draw.length} onClick={() => setPileView('draw')} pulse={fx.shufflePulse} testId="pile-draw" />
        </div>
        <div className="hand" ref={handRef} data-testid="hand">
          <Hand
            combat={combat}
            width={handWidth || vp.w * 0.6}
            vp={vp}
            selected={selected}
            drag={drag}
            hoverEnemy={hoverEnemy}
            interactive={interactive}
            rejectPulse={rejectPulse}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={() => setDrag(null)}
          />
        </div>
        <div className="combat-hud__right">
          <div className="pile-group">
            <PileButton label="Discard" icon="discard_pile" count={combat.discard.length} onClick={() => setPileView('discard')} testId="pile-discard" />
            <PileButton label="Exhaust" icon="exhaust_pile" count={combat.exhaust.length} onClick={() => setPileView('exhaust')} pulse={fx.exhaustPulse} small testId="pile-exhaust" />
          </div>
          <button
            className={`end-turn ${interactive && playableCount === 0 ? 'end-turn--ready' : ''} ${lethal ? 'end-turn--lethal' : ''}`}
            onClick={() => interactive && endTurn()}
            disabled={!interactive}
            data-testid="end-turn"
          >
            <span className="end-turn__label">
              {lethal && <UiIcon id="skull" size={mobile ? 14 : 18} />}
              {combat.phase === 'enemy' || enemyPhaseRunning ? 'Enemy Turn' : lethal ? 'End Turn — Lethal' : 'End Turn'}
            </span>
            {interactive && combat.player.energy > 0 && playableCount > 0 ? (
              <small className="end-turn__nudge">{playableCount} playable</small>
            ) : (
              !mobile && <small>E</small>
            )}
          </button>
        </div>
      </div>

      {activeCard && selected === activeCard.uid && !drag && (
        <SelectedCardPanel
          combat={combat}
          card={activeCard}
          mobile={mobile}
          playable={activePlayable}
          needsTarget={activeNeedsTarget}
          hoverEnemy={hoverEnemy}
          onPlay={() => tryPlay(activeCard.uid, null)}
          onCancel={() => setSelected(null)}
        />
      )}

      {arrow && (
        <svg className="target-arrow" aria-hidden>
          <defs>
            <marker id="arrowhead" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
              <path d="M0 0 L10 5 L0 10 z" fill="#e8c87a" />
            </marker>
          </defs>
          <path d={arrow} markerEnd="url(#arrowhead)" />
        </svg>
      )}

      {ghosts.map((g) => (
        <div
          key={g.id}
          className="card-ghost"
          style={{ left: g.left, top: g.top, width: g.width, ['--dx' as string]: `${g.dx}px`, ['--dy' as string]: `${g.dy}px`, ['--hand-cw' as string]: `${g.width}px` }}
        >
          <CardView card={g.card} size="md" />
        </div>
      ))}

      {combat.pending && !readOnly && <ChoiceOverlay combat={combat} />}
      <BannerLayer fx={fx} />
      {readOnly && (
        <div className={`end-banner end-banner--${combat.phase}`}>
          <span>{combat.phase === 'victory' ? 'Victory' : 'Fallen'}</span>
        </div>
      )}
      {pileView && (
        <DeckViewer
          cards={pileView === 'draw' ? sortCards(combat.draw) : pileView === 'discard' ? combat.discard : combat.exhaust}
          title={pileView === 'draw' ? 'Draw Pile' : pileView === 'discard' ? 'Discard Pile' : 'Exhausted'}
          subtitle={pileView === 'draw' ? `${combat.draw.length} cards — shown in sorted order, not draw order` : undefined}
          onClose={() => setPileView(null)}
        />
      )}
    </div>
  );
}

function useArrow(
  card: CombatCard | null,
  needsTarget: boolean,
  drag: DragState | null,
  pointer: { x: number; y: number } | null,
  selected: string | null,
  mobile: boolean,
): string | null {
  if (!card || !needsTarget) return null;
  const end = drag?.moved ? { x: drag.x, y: drag.y } : selected && !mobile ? pointer : null;
  if (!end) return null;
  const el = document.querySelector(`[data-hand-uid="${card.uid}"] .card`);
  if (!el) return null;
  const r = el.getBoundingClientRect();
  const sx = r.left + r.width / 2;
  const sy = r.top + 10;
  const cx = sx + (end.x - sx) * 0.15;
  const cy = Math.min(sy, end.y) - 120;
  return `M ${sx} ${sy} Q ${cx} ${cy} ${end.x} ${end.y}`;
}

function Hand({
  combat,
  width,
  vp,
  selected,
  drag,
  hoverEnemy,
  interactive,
  rejectPulse,
  onPointerDown,
  onPointerMove,
  onPointerUp,
  onPointerCancel,
}: {
  combat: CombatState;
  width: number;
  vp: { w: number; h: number };
  selected: string | null;
  drag: DragState | null;
  hoverEnemy: string | null;
  interactive: boolean;
  rejectPulse: { uid: string; n: number } | null;
  onPointerDown: (e: React.PointerEvent, uid: string) => void;
  onPointerMove: (e: React.PointerEvent, uid: string) => void;
  onPointerUp: (e: React.PointerEvent, uid: string) => void;
  onPointerCancel: () => void;
}) {
  const mobile = vp.w < 760;
  const n = combat.hand.length;
  const baseCw = mobile ? Math.max(96, Math.min(vp.w * 0.3, vp.h * 0.155, 132)) : Math.max(116, Math.min(vp.w * 0.1, vp.h * 0.19, 186));
  const usable = Math.max(baseCw, width - (mobile ? 12 : 8));
  // Big phone hands: shrink cards (down to 96px) so each keeps a ~30px tap strip.
  const cw = mobile && n > 1 ? Math.max(96, Math.min(baseCw, usable - (n - 1) * 30)) : baseCw;
  const spacing = n > 1 ? Math.min(cw * 0.92, (usable - cw) / (n - 1)) : 0;
  const mid = (n - 1) / 2;
  const entered = useRef<Map<string, { t: number; order: number }>>(new Map());
  const now = performance.now();
  // Forget cards that left the hand so they animate again when redrawn.
  for (const uid of [...entered.current.keys()]) if (!combat.hand.some((c) => c.uid === uid)) entered.current.delete(uid);
  let newOrder = 0;
  for (const c of combat.hand) if (!entered.current.has(c.uid)) entered.current.set(c.uid, { t: now, order: newOrder++ });
  const target = hoverEnemy ? combat.enemies.find((e) => e.uid === hoverEnemy) ?? null : null;

  return (
    <div className="hand__inner" style={{ ['--hand-cw' as string]: `${cw}px`, height: baseCw * 1.42 }}>
      {combat.hand.map((card, i) => {
        const offset = i - mid;
        const left = width / 2 + offset * spacing - cw / 2;
        const rot = n > 1 ? offset * (mobile ? Math.min(2.5, 14 / n) : Math.min(4.5, 30 / n)) : 0;
        const lift = Math.min(18, Math.abs(offset) ** 2 * (mobile ? 0.4 : 1.6));
        const isSel = selected === card.uid;
        const isDrag = drag?.uid === card.uid && drag.moved;
        const playable = interactive && canPlayCard(combat, card.uid).ok;
        const enter = entered.current.get(card.uid);
        const entering = enter && now - enter.t < 900;
        const needsTarget = cardNeedsTarget(card);
        let transform = `translate(${left}px, ${lift}px) rotate(${rot}deg)`;
        if (isDrag && !needsTarget) {
          transform = `translate(${left + (drag!.x - drag!.startX)}px, ${lift + (drag!.y - drag!.startY)}px) rotate(0deg) scale(1.05)`;
        } else if (isSel || (isDrag && needsTarget)) {
          transform = `translate(${left}px, ${-cw * (mobile ? 0.35 : 0.42)}px) rotate(0deg) scale(${mobile ? 1.08 : 1.18})`;
        }
        const reject = rejectPulse?.uid === card.uid ? rejectPulse.n : 0;
        return (
          <div
            key={card.uid}
            className={`hand-card ${isSel ? 'hand-card--selected' : ''} ${isDrag ? 'hand-card--dragging' : ''}`}
            data-hand-uid={card.uid}
            data-testid={`hand-card-${i}`}
            data-card={card.id}
            style={{ transform, zIndex: isSel || isDrag ? 60 : 10 + i, width: cw }}
            onPointerDown={(e) => onPointerDown(e, card.uid)}
            onPointerMove={(e) => onPointerMove(e, card.uid)}
            onPointerUp={(e) => onPointerUp(e, card.uid)}
            onPointerCancel={onPointerCancel}
          >
            <div
              key={`r${reject}`}
              className={`hand-card__anim ${entering ? 'hand-card__anim--enter' : ''} ${reject ? 'shake' : ''}`}
              style={{ animationDelay: entering ? `${enter!.order * 70}ms` : undefined }}
            >
              <CardView
                card={card}
                cost={effectiveCost(combat, card)}
                preview={{ combat, target: isSel || isDrag ? target : null }}
                playable={playable}
                selected={isSel}
                dimmed={interactive && !playable}
                compact={mobile && cardBodyPx(card, { combat, target: isSel || isDrag ? target : null }, cw) < 9}
                size="md"
              />
            </div>
          </div>
        );
      })}
      {n === 0 && <div className="hand__empty">Your hand is empty</div>}
    </div>
  );
}

function SelectedCardPanel({
  combat,
  card,
  mobile,
  playable,
  needsTarget,
  hoverEnemy,
  onPlay,
  onCancel,
}: {
  combat: CombatState;
  card: CombatCard;
  mobile: boolean;
  playable: boolean;
  needsTarget: boolean;
  hoverEnemy: string | null;
  onPlay: () => void;
  onCancel: () => void;
}) {
  const reason = canPlayCard(combat, card.uid);
  const target = hoverEnemy ? combat.enemies.find((e) => e.uid === hoverEnemy) ?? null : null;
  return (
    <div className={`selected-panel ${mobile ? 'selected-panel--mobile' : ''}`} data-testid="selected-panel">
      {mobile && (
        <div className="selected-panel__card">
          <CardView card={card} cost={effectiveCost(combat, card)} preview={{ combat, target }} size="lg" />
        </div>
      )}
      <div className="selected-panel__info">
        {!mobile && <KeywordList card={card} />}
        {mobile && <KeywordList card={card} />}
        <div className="selected-panel__hint">
          {!reason.ok ? reason.reason : needsTarget ? 'Choose a target.' : mobile ? '' : 'Click the card again, or drag it up, to play.'}
        </div>
        <div className="selected-panel__actions">
          {mobile && (
            <Button small variant="ghost" onClick={onCancel}>
              Cancel
            </Button>
          )}
          {playable && !needsTarget && (
            <Button small variant="primary" onClick={onPlay} testId="play-selected">
              Play {getCardDef(card.id).name}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

function EnergyOrb({ combat, fx }: { combat: CombatState; fx: CombatFx }) {
  const p = combat.player;
  return (
    <div key={fx.energyPulse} className={`energy-orb ${fx.energyPulse ? 'energy-orb--pulse' : ''} ${p.energy === 0 ? 'energy-orb--empty' : ''}`} data-testid="energy">
      <div className="energy-orb__core" />
      <span className="energy-orb__value">
        {p.energy}
        <small>/{p.baseEnergy}</small>
      </span>
    </div>
  );
}

function PileButton({
  label,
  icon,
  count,
  onClick,
  pulse,
  small,
  testId,
}: {
  label: string;
  icon: 'draw_pile' | 'discard_pile' | 'exhaust_pile';
  count: number;
  onClick: () => void;
  pulse?: number;
  small?: boolean;
  testId?: string;
}) {
  return (
    <button key={pulse} className={`pile ${small ? 'pile--small' : ''} ${pulse ? 'pile--pulse' : ''}`} onClick={onClick} title={`${label} pile (${count})`} data-testid={testId}>
      <UiIcon id={icon} size={small ? 22 : 30} />
      <b>{count}</b>
      <small>{label}</small>
    </button>
  );
}

function ChoiceOverlay({ combat }: { combat: CombatState }) {
  const pending = combat.pending!;
  const resolveChoice = useGame((s) => s.resolveChoice);
  const [picked, setPicked] = useState<string[]>([]);
  const cards = useMemo(
    () => pending.options.map((uid) => combat.hand.find((c) => c.uid === uid) ?? combat.discard.find((c) => c.uid === uid)).filter(Boolean) as CombatCard[],
    [pending, combat.hand, combat.discard],
  );
  const toggle = (uid: string) => {
    setPicked((p) => (p.includes(uid) ? p.filter((x) => x !== uid) : pending.count === 1 ? [uid] : p.length < pending.count ? [...p, uid] : p));
  };
  return (
    <div className="choice-overlay" data-testid="choice-overlay">
      <div className="choice-overlay__panel panel panel--ornate">
        <h2 className="title">{pending.prompt}</h2>
        <div className="choice-overlay__cards">
          {cards.map((c) => (
            <div key={c.uid} className={`choice-card ${picked.includes(c.uid) ? 'choice-card--picked' : ''}`} onClick={() => toggle(c.uid)} data-testid="choice-option">
              <CardView card={c} size="sm" selected={picked.includes(c.uid)} />
            </div>
          ))}
        </div>
        <Button
          variant="primary"
          disabled={picked.length !== pending.count}
          onClick={() => {
            resolveChoice(picked);
            setPicked([]);
          }}
          testId="choice-confirm"
        >
          Confirm
        </Button>
      </div>
    </div>
  );
}

function BannerLayer({ fx }: { fx: CombatFx }) {
  const b = fx.banner;
  if (!b) return null;
  return (
    <div key={b.id} className={`banner banner--${b.kind}`} aria-live="polite">
      <div className="banner__inner">
        <span>{b.text}</span>
        {b.sub && <small>{b.sub}</small>}
      </div>
    </div>
  );
}
