import { useEffect, useRef, useState } from 'react';
import { HEROES } from '../../content/heroes';
import { floorNumber } from '../../engine/run';
import { useGame } from '../../state/store';
import { Button, Portrait, RelicBadge, Tip, UiIcon } from './common';
import { DeckViewer } from './DeckViews';
import { DreadBadge } from './DreadPicker';
import { RunInfoButton } from './RunInfo';
import { VialBelt } from './VialBelt';

export function TopBar({ onShowMap }: { onShowMap?: () => void }) {
  const run = useGame((s) => s.run);
  const openSettings = useGame((s) => s.openSettings);
  const [deckOpen, setDeckOpen] = useState(false);
  const [goldPulse, setGoldPulse] = useState(0);
  const prevGold = useRef(run?.gold ?? 0);
  const relicPulses = useRelicPulses();

  // Publish the real (wrapped) bar height so floating tips and overlays can sit below it.
  const barRef = useRef<HTMLElement>(null);
  const hasRun = !!run;
  useEffect(() => {
    const el = barRef.current;
    if (!el) return;
    const root = document.documentElement;
    const publish = () => root.style.setProperty('--topbar-live', `${Math.round(el.getBoundingClientRect().height)}px`);
    publish();
    if (typeof ResizeObserver === 'undefined') return () => root.style.removeProperty('--topbar-live');
    const obs = new ResizeObserver(publish);
    obs.observe(el);
    return () => {
      obs.disconnect();
      root.style.removeProperty('--topbar-live');
    };
  }, [hasRun]);

  useEffect(() => {
    if (!run) return;
    if (run.gold !== prevGold.current) setGoldPulse((n) => n + 1);
    prevGold.current = run.gold;
  }, [run?.gold, run]);

  if (!run) return null;
  const hero = HEROES[run.heroId];
  const combat = run.combat && run.room === 'combat' ? run.combat : null;
  const hp = combat ? combat.player.hp : run.hp;
  const maxHp = combat ? combat.player.maxHp : run.maxHp;
  const act = run.currentNodeId && run.map.nodes[run.currentNodeId].row > run.map.wardenRow ? 'II' : 'I';

  return (
    <header ref={barRef} className={`topbar topbar--${hero.accent}`}>
      <div className="topbar__hero">
        <div className="topbar__portrait">
          <Portrait id={hero.portrait} />
        </div>
        <div className="topbar__name">
          <span>{hero.name}</span>
          <small>{hero.epithet}</small>
        </div>
      </div>
      <Tip content={<div className="tip-body">Hit Points. If they reach 0, the run ends.</div>}>
        <div className="topbar__stat topbar__stat--hp" data-testid="topbar-hp">
          <UiIcon id="hp" size={24} />
          <span>
            {hp}/{maxHp}
          </span>
        </div>
      </Tip>
      <Tip content={<div className="tip-body">Gold. Spend it at merchants.</div>}>
        <div className="topbar__stat topbar__stat--gold" key={goldPulse} data-testid="topbar-gold">
          <UiIcon id="gold" size={24} />
          <span>{run.gold}</span>
        </div>
      </Tip>
      <Tip content={<div className="tip-body">Floor {floorNumber(run)} of {run.map.finalRow + 1}. Act {act}.</div>}>
        <div className="topbar__stat topbar__stat--floor">
          <UiIcon id="flag" size={22} />
          <span>
            {floorNumber(run)}
            <small>/{run.map.finalRow + 1}</small>
          </span>
        </div>
      </Tip>
      <DreadBadge />
      <div className="topbar__relics">
        {run.relics.map((id) => (
          <RelicBadge key={id} id={id} size={34} pulse={relicPulses[id]} />
        ))}
      </div>
      <VialBelt />
      <div className="topbar__actions">
        <RunInfoButton />
        {onShowMap && (
          <button className="btn btn--icon btn--ghost" onClick={onShowMap} aria-label="View map" title="View map">
            <UiIcon id="map" size={26} />
          </button>
        )}
        <button className="btn btn--icon btn--ghost topbar__deck" onClick={() => setDeckOpen(true)} aria-label="View deck" title="View deck" data-testid="view-deck">
          <UiIcon id="deck" size={26} />
          <span>{run.deck.length}</span>
        </button>
        <button className="btn btn--icon btn--ghost" onClick={openSettings} aria-label="Settings" title="Settings" data-testid="open-settings">
          <UiIcon id="settings" size={26} />
        </button>
      </div>
      {deckOpen && <DeckViewer cards={run.deck} title="Your Deck" onClose={() => setDeckOpen(false)} />}
    </header>
  );
}

/** Tracks relic trigger events from combat FX so the top bar can pulse them. */
function useRelicPulses(): Record<string, number> {
  const fx = useGame((s) => s.run?.combat?.fx);
  const [pulses, setPulses] = useState<Record<string, number>>({});
  const seen = useRef(0);
  useEffect(() => {
    if (!fx) return;
    const fresh = fx.filter((e) => e.id > seen.current);
    if (fresh.length === 0) return;
    seen.current = fx[fx.length - 1].id;
    const relicEvents = fresh.filter((e) => e.kind === 'relic');
    if (relicEvents.length === 0) return;
    setPulses((p) => {
      const next = { ...p };
      for (const e of relicEvents) if (e.kind === 'relic') next[e.relic] = e.id;
      return next;
    });
  }, [fx]);
  return pulses;
}

export function Toasts() {
  const toasts = useGame((s) => s.toasts);
  const dismiss = useGame((s) => s.dismissToast);
  return (
    <div className="toasts" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className={`toast toast--${t.tone}`} onClick={() => dismiss(t.id)}>
          {t.text}
        </div>
      ))}
    </div>
  );
}

export function ConfirmDialog({
  title,
  text,
  confirm,
  onConfirm,
  onCancel,
  danger,
}: {
  title: string;
  text: string;
  confirm: string;
  onConfirm: () => void;
  onCancel: () => void;
  danger?: boolean;
}) {
  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onCancel()}>
      <div className="modal modal--confirm panel panel--ornate" role="alertdialog" aria-modal="true">
        <h2 className="title">{title}</h2>
        <p className="confirm-text">{text}</p>
        <div className="modal__actions">
          <Button variant="ghost" onClick={onCancel}>
            Cancel
          </Button>
          <Button variant={danger ? 'danger' : 'primary'} onClick={onConfirm} testId="confirm-yes">
            {confirm}
          </Button>
        </div>
      </div>
    </div>
  );
}
