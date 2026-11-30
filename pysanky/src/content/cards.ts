// The content of «Яйце-райце»: the rules in numbers, 65 pysanky and 8 patrons. Balanced with scripts/balance.ts (docs/BALANCE.md).
// Builders do not change anything here: a doubt goes into docs/DEVIATIONS.md.
import { COLORS, type CardDef, type Color, type ColorCount, type MotifId, type PatronDef, type Rules, type Tier } from '../shared/types.ts';

export const RULES: Rules = {
  bankPerColor: 5,
  wax: 4,
  rowSize: 3,
  handLimit: 10,
  reserveLimit: 3,
  takeDifferent: 3,
  pairMin: 4,
  patronsOut: 3,
  target: 20,
  tie: 'second',
  logKeep: 40,
};

/**
 * A motif family: one row of the table in docs/PLAN.md 2.9. `cost[k]` is the number of jars of the colour that stands
 * `k` steps after the pysanka's own colour on the dye ring yellow -> red -> green -> blue -> black -> yellow
 * (`cost[0]` is its own colour). Every family exists once in each of the five colours, so the colours are equal by construction.
 */
export interface MotifDef { id: MotifId; letter: string; tier: Tier; points: number; cost: readonly [number, number, number, number, number] }

export const MOTIFS: readonly MotifDef[] = [
  // tier 1: «крапанки й дряпанки», one simple motif
  { id: 'krapanka',     letter: 'k', tier: 1, points: 0, cost: [0, 1, 1, 1, 0] },
  { id: 'drabynka',     letter: 'd', tier: 1, points: 0, cost: [0, 0, 1, 0, 2] },
  { id: 'sosonka',      letter: 's', tier: 1, points: 0, cost: [0, 0, 0, 3, 0] },
  { id: 'hrabelky',     letter: 'h', tier: 1, points: 0, cost: [0, 2, 0, 0, 2] },
  { id: 'kolosky',      letter: 'o', tier: 1, points: 0, cost: [0, 1, 1, 1, 1] },
  { id: 'khvyli',       letter: 'v', tier: 1, points: 1, cost: [0, 0, 0, 4, 0] },
  // tier 2: two motifs and a belt
  { id: 'klyntsi',      letter: 'c', tier: 2, points: 1, cost: [0, 2, 2, 2, 0] },
  { id: 'rizhky',       letter: 'r', tier: 2, points: 2, cost: [2, 2, 0, 0, 3] },
  { id: 'bezkonechnyk', letter: 'b', tier: 2, points: 2, cost: [0, 1, 4, 0, 0] },
  { id: 'ruzha',        letter: 'u', tier: 2, points: 3, cost: [0, 0, 0, 5, 2] },
  // tier 3: a medallion, belts and a crown
  { id: 'sontse',       letter: 'n', tier: 3, points: 3, cost: [0, 4, 3, 3, 0] },
  { id: 'derevo',       letter: 't', tier: 3, points: 4, cost: [2, 0, 0, 2, 5] },
  { id: 'berehynia',    letter: 'g', tier: 3, points: 5, cost: [3, 0, 6, 0, 0] },
];

function zero(): ColorCount { return { yellow: 0, red: 0, green: 0, blue: 0, black: 0 }; }

function build(): CardDef[] {
  const out: CardDef[] = [];
  for (const m of MOTIFS) {
    COLORS.forEach((color, i) => {
      const cost = zero();
      m.cost.forEach((n, k) => { cost[COLORS[(i + k) % 5]] = n; });
      out.push({ id: `${m.letter}-${color}`, tier: m.tier, motif: m.id, color, points: m.points, cost });
    });
  }
  return out;
}

/** 65 cards: 30 of tier 1, 20 of tier 2, 15 of tier 3. */
export const CARDS: readonly CardDef[] = build();

const need = (n: Partial<Record<Color, number>>): ColorCount => ({ ...zero(), ...n });

/** Eight fair visitors; three come to a game. Names and jokes are in uk.ts (UK.patrons). */
export const PATRONS: readonly PatronDef[] = [
  // «дві барви»: 3 + 3
  { id: 'panas',      points: 3, need: need({ yellow: 3, red: 3 }) },
  { id: 'odarka',     points: 3, need: need({ green: 3, blue: 3 }) },
  { id: 'chubarka',   points: 3, need: need({ black: 3, yellow: 3 }) },
  // «три барви»: 3 + 3 + 2
  { id: 'paraska',    points: 4, need: need({ red: 3, green: 3, black: 2 }) },
  { id: 'zenon',      points: 4, need: need({ blue: 3, black: 3, red: 2 }) },
  { id: 'solomiya',   points: 4, need: need({ yellow: 3, green: 3, blue: 2 }) },
  // «улюблена барва»: 4 + 2 + 2
  { id: 'tymish',     points: 4, need: need({ red: 4, blue: 2, yellow: 2 }) },
  // «усі барви»: по дві кожної
  { id: 'jacqueline', points: 4, need: need({ yellow: 2, red: 2, green: 2, blue: 2, black: 2 }) },
];

const CARD_BY_ID = new Map(CARDS.map((c) => [c.id, c]));
const PATRON_BY_ID = new Map(PATRONS.map((p) => [p.id, p]));
export function cardOf(id: string): CardDef {
  const c = CARD_BY_ID.get(id);
  if (!c) throw new Error(`unknown card ${id}`);
  return c;
}
export function patronOf(id: string): PatronDef {
  const p = PATRON_BY_ID.get(id);
  if (!p) throw new Error(`unknown patron ${id}`);
  return p;
}
