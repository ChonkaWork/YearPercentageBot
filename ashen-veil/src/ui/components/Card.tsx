import { memo, type CSSProperties, type HTMLAttributes } from 'react';
import { getCardDef } from '../../content/cards';
import { cardKeywords, describeCard, type DescLine, type PreviewCtx } from '../../engine/describe';
import { CardArt } from '../art';

export type CardSize = 'xs' | 'sm' | 'md' | 'lg';

const TYPE_LABEL: Record<string, string> = {
  attack: 'Attack',
  skill: 'Skill',
  power: 'Power',
  curse: 'Curse',
  status: 'Status',
};

export function CardText({ lines }: { lines: DescLine[] }) {
  return (
    <>
      {lines.map((line, i) => (
        <p key={i}>
          {line.map((tok, j) => {
            if (tok.t === 'num') {
              const cls = tok.v > tok.base ? 'num--up' : tok.v < tok.base ? 'num--down' : 'num';
              return (
                <b key={j} className={cls}>
                  {tok.v}
                </b>
              );
            }
            if (tok.t === 'kw') {
              return (
                <span key={j} className="kw">
                  {tok.v}
                </span>
              );
            }
            return <span key={j}>{tok.v}</span>;
          })}
        </p>
      ))}
    </>
  );
}

export interface CardViewProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
  card: { id: string; upgraded: boolean; uid?: string };
  preview?: PreviewCtx;
  /** Effective cost to display (defaults to printed cost). */
  cost?: number;
  size?: CardSize;
  playable?: boolean;
  selected?: boolean;
  dimmed?: boolean;
  /** Show keyword glossary under the card. */
  showKeywords?: boolean;
  /** Small-screen face: hides body text and enlarges art, cost and name. */
  compact?: boolean;
}

function textDensity(lines: DescLine[]): string {
  const chars = lines.reduce((n, l) => n + l.reduce((m, t) => m + String(t.v).length, 0), 0);
  if (chars > 150) return 'card__text--tiny';
  if (chars > 100) return 'card__text--dense';
  return '';
}

/** Rendered body-text size in px for a card of the given width (matches the .card__text rules in cards.css). */
export function cardBodyPx(card: { id: string; upgraded: boolean; uid?: string }, preview: PreviewCtx | undefined, cw: number): number {
  const density = textDensity(describeCard(card, preview));
  const factor = density === 'card__text--tiny' ? 0.7 : density === 'card__text--dense' ? 0.8 : 1;
  return cw * 0.082 * 0.92 * factor;
}

export const CardView = memo(function CardView({
  card,
  preview,
  cost,
  size = 'md',
  playable,
  selected,
  dimmed,
  showKeywords,
  compact,
  className,
  style,
  ...rest
}: CardViewProps) {
  const def = getCardDef(card.id);
  const spec = card.upgraded && def.upgraded ? def.upgraded : def.base;
  const lines = describeCard(card, preview);
  const printed = spec.cost;
  const shownCost = printed === 'X' ? 'X' : (cost ?? printed);
  const costClass =
    printed !== 'X' && typeof shownCost === 'number' ? (shownCost < printed ? 'cost--down' : shownCost > printed ? 'cost--up' : '') : '';
  const classes = [
    'card',
    `card--${size}`,
    `card--${def.type}`,
    `card--pool-${def.pool}`,
    `card--${def.rarity}`,
    card.upgraded ? 'card--upgraded' : '',
    playable ? 'card--playable' : '',
    selected ? 'card--selected' : '',
    dimmed ? 'card--dimmed' : '',
    compact ? 'card--compact' : '',
    className ?? '',
  ]
    .filter(Boolean)
    .join(' ');
  return (
    <div className={classes} style={style as CSSProperties} data-card-id={card.id} {...rest}>
      <div className="card__frame">
        <div className="card__art">
          <CardArt
            motif={def.art.motif}
            secondary={def.art.secondary}
            palette={def.art.palette}
            scene={def.art.scene}
            seed={def.id}
          />
        </div>
        <div className="card__name">
          <span>
            {def.name}
            {card.upgraded ? '+' : ''}
          </span>
        </div>
        {!spec.unplayable && <div className={`card__cost ${costClass}`}>{shownCost}</div>}
        <div className="card__type">
          <span>{TYPE_LABEL[def.type]}</span>
        </div>
        <div className={`card__text ${textDensity(lines)}`}>
          <CardText lines={lines} />
        </div>
        <div className="card__gem" />
      </div>
      {showKeywords && <KeywordList card={card} />}
    </div>
  );
});

export function KeywordList({ card }: { card: { id: string; upgraded: boolean } }) {
  const kws = cardKeywords(card);
  const def = getCardDef(card.id);
  if (kws.length === 0 && !def.flavor) return null;
  return (
    <div className="keyword-list">
      {kws.map((k) => (
        <div key={k.key} className="keyword-list__item">
          <b>{k.name}</b>
          <span>{k.text}</span>
        </div>
      ))}
      {def.flavor && <div className="keyword-list__flavor">“{def.flavor}”</div>}
    </div>
  );
}

/** Face-down placeholder used for undiscovered cards in the collection. */
export function CardBack({ size = 'md', label }: { size?: CardSize; label?: string }) {
  return (
    <div className={`card card--${size} card--back`}>
      <div className="card__frame">
        <div className="card__back-sigil">
          <svg viewBox="0 0 100 100" aria-hidden>
            <circle cx="50" cy="50" r="34" fill="none" stroke="currentColor" strokeWidth="1.5" opacity="0.6" />
            <circle cx="50" cy="50" r="24" fill="none" stroke="currentColor" strokeWidth="1" opacity="0.4" />
            <path d="M50 18 L58 50 L50 82 L42 50 Z" fill="currentColor" opacity="0.5" />
            <path d="M18 50 L50 44 L82 50 L50 56 Z" fill="currentColor" opacity="0.3" />
          </svg>
          <span>{label ?? '?'}</span>
        </div>
      </div>
    </div>
  );
}
