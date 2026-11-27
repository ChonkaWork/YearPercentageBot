import { useMemo, useState } from 'react';
import { getCardDef } from '../../content/cards';
import type { CardInstance, DeckAction } from '../../engine/types';
import { deckActionOptions } from '../../engine/run';
import { useGame } from '../../state/store';
import { CardView } from './Card';
import { Button, Modal } from './common';

const TYPE_ORDER: Record<string, number> = { attack: 0, skill: 1, power: 2, status: 3, curse: 4 };

export function sortCards<T extends { id: string; upgraded: boolean }>(cards: T[]): T[] {
  return [...cards].sort((a, b) => {
    const da = getCardDef(a.id);
    const db = getCardDef(b.id);
    return (
      TYPE_ORDER[da.type] - TYPE_ORDER[db.type] ||
      da.name.localeCompare(db.name) ||
      Number(a.upgraded) - Number(b.upgraded)
    );
  });
}

export function CardGrid({
  cards,
  onPick,
  selected,
  size = 'sm',
  showUpgradePreview,
}: {
  cards: { id: string; upgraded: boolean; uid?: string }[];
  onPick?: (index: number) => void;
  selected?: Set<string>;
  size?: 'xs' | 'sm' | 'md';
  showUpgradePreview?: boolean;
}) {
  const [hover, setHover] = useState<number | null>(null);
  return (
    <div className={`card-grid card-grid--${size}`}>
      {cards.map((c, i) => {
        const isSel = !!c.uid && !!selected?.has(c.uid);
        const preview = showUpgradePreview && (hover === i || isSel) && !c.upgraded && getCardDef(c.id).upgraded;
        return (
          <div
            key={c.uid ?? `${c.id}-${i}`}
            className={`card-grid__cell ${onPick ? 'card-grid__cell--pickable' : ''}`}
            onMouseEnter={() => setHover(i)}
            onMouseLeave={() => setHover(null)}
            onClick={() => onPick?.(i)}
          >
            <CardView card={preview ? { ...c, upgraded: true } : c} size={size} selected={isSel} />
          </div>
        );
      })}
    </div>
  );
}

export function DeckViewer({ cards, title, onClose, subtitle }: { cards: CardInstance[]; title: string; subtitle?: string; onClose: () => void }) {
  const sorted = useMemo(() => sortCards(cards), [cards]);
  return (
    <Modal title={title} subtitle={subtitle ?? `${cards.length} card${cards.length === 1 ? '' : 's'}`} onClose={onClose} wide>
      {sorted.length === 0 ? <p className="empty-note">Nothing here.</p> : <CardGrid cards={sorted} />}
    </Modal>
  );
}

const ACTION_TEXT: Record<DeckAction['action'], { title: string; verb: string }> = {
  upgrade: { title: 'Upgrade a card', verb: 'Upgrade' },
  remove: { title: 'Remove a card', verb: 'Remove' },
  transform: { title: 'Transform a card', verb: 'Transform' },
  duplicate: { title: 'Duplicate a card', verb: 'Duplicate' },
};

/** Overlay for choosing deck cards to upgrade / remove / transform / duplicate. */
export function DeckActionOverlay() {
  const run = useGame((s) => s.run);
  const resolve = useGame((s) => s.resolveDeckAction);
  const cancel = useGame((s) => s.cancelDeckAction);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const action = run?.deckAction ?? null;
  const options = useMemo(() => (run && action ? sortCards(deckActionOptions(run, action.action)) : []), [run, action]);
  if (!run || !action) return null;
  const needed = Math.min(action.count, options.length);
  const text = ACTION_TEXT[action.action];
  const pick = (i: number) => {
    const uid = options[i].uid;
    const next = new Set(selected);
    if (next.has(uid)) next.delete(uid);
    else {
      if (needed === 1) next.clear();
      if (next.size < needed) next.add(uid);
    }
    setSelected(next);
  };
  const cost =
    action.source === 'shop' && run.shop ? ` for ${run.shop.removalPrice} Gold` : action.source === 'rest' && action.action === 'remove' ? ' (costs 8 HP)' : '';
  return (
    <Modal
      title={text.title}
      subtitle={`Choose ${needed} card${needed === 1 ? '' : 's'}${cost}.${action.action === 'upgrade' ? ' Hover to preview the upgrade.' : ''}`}
      onClose={action.cancellable ? cancel : undefined}
      wide
      className="deck-action"
    >
      <CardGrid cards={options} onPick={pick} selected={selected} showUpgradePreview={action.action === 'upgrade'} />
      <div className="modal__actions">
        {action.cancellable && (
          <Button variant="ghost" onClick={cancel}>
            Cancel
          </Button>
        )}
        <Button
          variant="primary"
          disabled={selected.size !== needed}
          onClick={() => {
            resolve([...selected]);
            setSelected(new Set());
          }}
          testId="deck-action-confirm"
        >
          {text.verb}
        </Button>
      </div>
    </Modal>
  );
}
