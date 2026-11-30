// The turn log (docs/PLAN.md 4.5): one entry -> lines of text with inline jars and tappable card names.
import { Fragment, type ReactNode } from 'react';
import { Jar } from '../art/Jar.tsx';
import { PATRON_UK, UK, cardName, fmt } from '../content/uk.ts';
import { cardDef, CONTENT } from '../engine/engine.ts';
import { TOKENS, type CardId, type LogEntry, type Seat, type Token } from '../shared/types.ts';

export type Part = string | { card: CardId; label: string } | { tokens: Token[] };
export interface Line { parts: Part[]; dim?: boolean }
export interface FormatCtx {
  /** current renown of a seat, for the «last round» line */
  points?: (seat: Seat) => number;
  /** a card name is tappable only while the card is still on the table */
  isOnTable?: (id: CardId) => boolean;
  openCard?: (id: CardId) => void;
}

const nameOfCard = (id: CardId) => { const c = cardDef(CONTENT, id); return cardName(c.motif, c.color); };
const spread = (t: Partial<Record<Token, number>>): Token[] => TOKENS.flatMap((k) => Array<Token>(t[k] ?? 0).fill(k));

/** The structured lines of an entry; `entryText` and `formatEntry` render them. */
export function entryLines(e: LogEntry, names: readonly (string | null)[], you: Seat, ctx: FormatCtx = {}): Line[] {
  const name = names[e.seat] ?? '';
  const card = (id: CardId): Part => ({ card: id, label: nameOfCard(id) });
  // templates with «{card}» keep the guillemets around a tappable name: split the template at the placeholder
  const withCard = (tpl: string, vars: Record<string, string | number>, id: CardId): Part[] => {
    const marker = '\u0000';
    const [a, b] = fmt(tpl, { ...vars, card: marker }).split(marker);
    return [a, card(id), b];
  };
  switch (e.k) {
    case 'take': return [{ parts: [fmt(UK.logTake, { name }), ' ', { tokens: e.tokens }] }];
    case 'reserve': {
      if (e.from === 'row' && e.card) return [{ parts: withCard(e.wax ? UK.logReserveWax : UK.logReserve, { name }, e.card) }];
      const lines: Line[] = [{ parts: [fmt(e.wax ? UK.logDrawWax : UK.logDraw, { name, tier: UK.tierNames[e.tier - 1] })] }];
      if (e.card && e.seat === you) lines.push({ parts: withCard(UK.logDrawYou, {}, e.card) });
      return lines;
    }
    case 'buy': {
      const c = cardDef(CONTENT, e.card);
      const main: Part[] = withCard(e.from === 'reserve' ? UK.logBuyBasket : UK.logBuy, { name }, e.card);
      if (c.points > 0) main.push('. ', fmt(UK.logBuyPoints, { n: c.points }));
      const paid = spread(e.paid);
      const lines: Line[] = [{ parts: main }, { parts: paid.length ? [UK.logPaid, ' ', { tokens: paid }] : [UK.logPaidNothing] }];
      if (e.refill) lines.push({ parts: withCard(UK.logRefill, {}, e.refill), dim: true });
      return lines;
    }
    case 'discard': return [{ parts: [fmt(UK.logDiscard, { name }), ' ', { tokens: e.tokens }] }];
    case 'patron': return [{ parts: [fmt(UK.logPatron, { name, patron: PATRON_UK[e.patron]?.name ?? e.patron, n: CONTENT.patrons.find((p) => p.id === e.patron)?.points ?? 0 })] }];
    case 'last': return [{ parts: [fmt(UK.logLast, { name, n: ctx.points ? ctx.points(e.seat) : CONTENT.rules.target })] }];
    case 'pass': return [{ parts: [fmt(UK.logPass, { name })] }];
  }
}

const partText = (p: Part): string => (typeof p === 'string' ? p : 'card' in p ? p.label : '·'.repeat(p.tokens.length));

/** Plain text of an entry (tests, aria labels): jars are dots. */
export function entryText(e: LogEntry, names: readonly (string | null)[], you: Seat, ctx: FormatCtx = {}): string[] {
  return entryLines(e, names, you, ctx).map((l) => l.parts.map(partText).join(''));
}

export function renderLine(l: Line, ctx: FormatCtx = {}): ReactNode {
  return (
    <span className={l.dim ? 'log-line dim' : 'log-line'}>
      {l.parts.map((p, i) => {
        if (typeof p === 'string') return <Fragment key={i}>{p}</Fragment>;
        if ('tokens' in p) return <span key={i} className="log-jars">{p.tokens.map((t, j) => <Jar key={j} kind={t} size={20} />)}</span>;
        const live = ctx.openCard && (ctx.isOnTable ? ctx.isOnTable(p.card) : true);
        return live ? <button key={i} type="button" className="log-card" onClick={() => ctx.openCard!(p.card)}>{p.label}</button> : <b key={i}>{p.label}</b>;
      })}
    </span>
  );
}

/** React nodes for one entry: one block per line. */
export function formatEntry(e: LogEntry, names: readonly (string | null)[], you: Seat, ctx: FormatCtx = {}): ReactNode {
  return entryLines(e, names, you, ctx).map((l, i) => <div key={i} className="log-row">{renderLine(l, ctx)}</div>);
}

/** One sentence for the action bar after the opponent's turn: the main line of the entry, jars as dots. */
export function entrySentence(e: LogEntry, names: readonly (string | null)[], you: Seat, ctx: FormatCtx = {}): string {
  return entryText(e, names, you, ctx)[0] ?? '';
}
