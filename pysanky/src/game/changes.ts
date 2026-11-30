// «What changed» after the opponent's turn (docs/PLAN.md 4.4). Pure.
import { cardDef, CONTENT } from '../engine/engine.ts';
import { TOKENS, type CardId, type GameView, type LogEntry, type PatronId, type Tier, type Token } from '../shared/types.ts';

export interface Changes {
  entries: LogEntry[];                                   // the other seat's entries since `sinceSeq`, oldest first
  slots: { tier: Tier; slot: number; card: CardId }[];   // slots that received a new card (a refill) and still hold it
  bank: Partial<Record<Token, number>>;                  // net change of the bank, non-zero only
  theirCard: CardId | null;                              // the pysanka they painted
  theirPatron: PatronId | null;
}

export function changesSince(view: GameView, sinceSeq: number): Changes {
  const entries = view.log.filter((e) => e.seq > sinceSeq && e.seat !== view.you);
  const bank: Record<Token, number> = { yellow: 0, red: 0, green: 0, blue: 0, black: 0, wax: 0 };
  const slotMap = new Map<string, { tier: Tier; slot: number; card: CardId }>();
  let theirCard: CardId | null = null;
  let theirPatron: PatronId | null = null;
  for (const e of entries) {
    switch (e.k) {
      case 'take': for (const c of e.tokens) bank[c] -= 1; break;
      case 'reserve':
        if (e.wax) bank.wax -= 1;
        if (e.from === 'row' && e.slot !== null && e.refill) slotMap.set(`${e.tier}-${e.slot}`, { tier: e.tier, slot: e.slot, card: e.refill });
        break;
      case 'buy': {
        for (const t of TOKENS) bank[t] += e.paid[t];
        theirCard = e.card;
        if (e.from === 'row' && e.slot !== null && e.refill) {
          const tier = cardDef(CONTENT, e.card).tier;
          slotMap.set(`${tier}-${e.slot}`, { tier, slot: e.slot, card: e.refill });
        }
        break;
      }
      case 'discard': for (const t of e.tokens) bank[t] += 1; break;
      case 'patron': theirPatron = e.patron; break;
      default: break;
    }
  }
  const slots = [...slotMap.values()].filter((s) => view.rows[s.tier - 1][s.slot] === s.card);
  const out: Partial<Record<Token, number>> = {};
  for (const t of TOKENS) if (bank[t] !== 0) out[t] = bank[t];
  return { entries, slots, bank: out, theirCard, theirPatron };
}
