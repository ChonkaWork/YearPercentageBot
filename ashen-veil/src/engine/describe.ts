/**
 * Generates player-facing text from structured effect data, so card text can
 * never drift from what the card actually does. Optionally previews numbers
 * against live combat state (Might, Weak, Vulnerable, Resolve, Brittle...).
 */
import { getCardDef } from '../content/cards';
import { getEnemyDef } from '../content/enemies';
import { actionBlock, attackDamage, evalValue, type EffectCtx } from './combat/core';
import { STATUSES } from './statuses';
import type {
  CardSpec,
  CombatState,
  Condition,
  Effect,
  EnemyState,
  IntentKind,
  ScalarId,
  StatusId,
  TargetSel,
  Value,
} from './types';

export type DescToken =
  | { t: 'text'; v: string }
  | { t: 'num'; v: number; base: number }
  | { t: 'kw'; v: string; key: string };
export type DescLine = DescToken[];

export interface PreviewCtx {
  combat: CombatState;
  target?: EnemyState | null;
}

// ---------------------------------------------------------------------------
// Keywords
// ---------------------------------------------------------------------------

export interface KeywordDef {
  key: string;
  name: string;
  text: string;
}

const CARD_KEYWORDS: KeywordDef[] = [
  { key: 'block', name: 'Block', text: 'Prevents incoming damage. Removed at the start of your next turn.' },
  { key: 'energy', name: 'Energy', text: 'Spent to play cards. Refills at the start of each turn.' },
  { key: 'exhaust', name: 'Exhaust', text: 'Removed from play until the end of combat.' },
  { key: 'ethereal', name: 'Ethereal', text: 'If this is in your hand at the end of your turn, it is Exhausted.' },
  { key: 'retain', name: 'Retain', text: 'Not discarded at the end of your turn.' },
  { key: 'innate', name: 'Innate', text: 'Always starts combat in your opening hand.' },
  { key: 'unplayable', name: 'Unplayable', text: 'This card cannot be played.' },
  { key: 'upgrade', name: 'Upgrade', text: 'Upgraded cards are stronger. Upgrades in combat last until the combat ends.' },
];

const STATUS_KEYWORDS: StatusId[] = [
  'might',
  'resolve',
  'vulnerable',
  'weak',
  'brittle',
  'poison',
  'burn',
  'riposte',
  'bulwark',
  'fervor',
  'charged',
  'foresight',
  'mending',
  'ward',
  'wrath',
];

export const KEYWORDS: Record<string, KeywordDef> = (() => {
  const out: Record<string, KeywordDef> = {};
  for (const k of CARD_KEYWORDS) out[k.key] = k;
  for (const id of STATUS_KEYWORDS) {
    const def = STATUSES[id];
    out[id] = { key: id, name: def.name, text: def.describe(1).replace(/1 round remaining\.?/, '').trim() };
  }
  out.burn.text = 'At the start of its turn, the afflicted loses HP equal to its Burn, then Burn is halved.';
  out.poison.text = 'At the start of its turn, the afflicted loses HP equal to its Poison, then Poison decreases by 1.';
  out.vulnerable.text = 'Takes 50% more damage from attacks. Lasts a number of rounds.';
  out.weak.text = 'Deals 25% less attack damage. Lasts a number of rounds.';
  out.brittle.text = 'Gains 25% less Block from cards and actions. Lasts a number of rounds.';
  out.might.text = 'Increases damage dealt by attacks by 1 per stack.';
  out.resolve.text = 'Increases Block gained from cards by 1 per stack.';
  out.riposte.text = 'Whenever hit by an attack, deals damage back to the attacker equal to its Riposte.';
  out.bulwark.text = 'At the end of the turn, gain Block equal to Bulwark. Loses 1 stack when taking unblocked attack damage.';
  out.fervor.text = 'Temporary Might that is lost at the end of the turn.';
  out.ward.text = 'Negates the next debuff applied.';
  out.wrath.text = 'Gains Might whenever you play a Skill.';
  out.mending.text = 'Heals at the end of the turn, then decreases by 1.';
  return out;
})();

const KEYWORD_PATTERN = new RegExp(
  `\\b(${Object.values(KEYWORDS)
    .map((k) => k.name)
    .sort((a, b) => b.length - a.length)
    .join('|')})\\b`,
  'g',
);
const KEYWORD_BY_NAME = new Map(Object.values(KEYWORDS).map((k) => [k.name, k]));

function splitKeywords(text: string): DescToken[] {
  const out: DescToken[] = [];
  let last = 0;
  for (const m of text.matchAll(KEYWORD_PATTERN)) {
    const idx = m.index ?? 0;
    if (idx > last) out.push({ t: 'text', v: text.slice(last, idx) });
    const kw = KEYWORD_BY_NAME.get(m[0]);
    out.push(kw ? { t: 'kw', v: m[0], key: kw.key } : { t: 'text', v: m[0] });
    last = idx + m[0].length;
  }
  if (last < text.length) out.push({ t: 'text', v: text.slice(last) });
  return out;
}

/** Keywords referenced by a card (for tooltips). */
export function cardKeywords(card: { id: string; upgraded: boolean }): KeywordDef[] {
  const keys = new Set<string>();
  for (const line of describeCard(card)) for (const tok of line) if (tok.t === 'kw') keys.add(tok.key);
  return [...keys].map((k) => KEYWORDS[k]).filter(Boolean);
}

// ---------------------------------------------------------------------------
// Builders
// ---------------------------------------------------------------------------

type Part = string | DescToken;
type Clause = Part[];

const num = (v: number, base: number = v): DescToken => ({ t: 'num', v, base });

function finalize(clause: Clause): DescLine {
  const tokens: DescToken[] = [];
  for (const p of clause) {
    if (typeof p === 'string') tokens.push(...splitKeywords(p));
    else tokens.push(p);
  }
  // Capitalize the first text token.
  const first = tokens.find((t) => t.t === 'text' || t.t === 'kw');
  if (first && first.t === 'text') first.v = first.v.charAt(0).toUpperCase() + first.v.slice(1);
  const last = tokens[tokens.length - 1];
  if (last && last.t === 'text') {
    if (!/[.!?]$/.test(last.v.trim())) last.v = `${last.v.trimEnd()}.`;
  } else tokens.push({ t: 'text', v: '.' });
  return tokens;
}

function joinClauses(clauses: Clause[], sep = ' and '): Clause {
  const out: Clause = [];
  clauses.forEach((c, i) => {
    if (i > 0) out.push(sep);
    out.push(...c);
  });
  return out;
}

const SCALAR_TEXT: Record<ScalarId, { equal: string; per: string }> = {
  selfBlock: { equal: 'your Block', per: 'Block you have' },
  selfRiposte: { equal: 'your Riposte', per: 'Riposte you have' },
  targetPoison: { equal: "the target's Poison", per: 'Poison on the target' },
  targetBurn: { equal: "the target's Burn", per: 'Burn on the target' },
  missingHp: { equal: 'your missing HP', per: 'HP you are missing' },
  hpLostThisTurn: { equal: 'the HP you lost this turn', per: 'HP you lost this turn' },
  exhaustPileSize: { equal: 'the cards in your Exhaust pile', per: 'card in your Exhaust pile' },
  x: { equal: 'X', per: 'X' },
  chosenCost: { equal: 'its cost', per: 'point of its cost' },
  handSize: { equal: 'the number of cards in your hand', per: 'card in your hand' },
  livingMinions: { equal: 'the number of living minions', per: 'living minion' },
  attacksThisTurn: { equal: 'the Attacks played this turn', per: 'Attack played this turn' },
};

const TIMES: Record<number, string> = { 2: 'twice', 3: 'three times', 4: 'four times' };

const TARGET_SUFFIX: Partial<Record<TargetSel, string>> = {
  allOpponents: ' to ALL enemies',
  randomOpponent: ' to a random enemy',
};

function statusName(id: StatusId): string {
  return STATUSES[id].name;
}

function conditionText(c: Condition): string {
  switch (c.kind) {
    case 'targetHas':
      return c.min && c.min > 1 ? `the target has at least ${c.min} ${statusName(c.status)}` : `the target has ${statusName(c.status)}`;
    case 'selfHas':
      return `you have ${statusName(c.status)}`;
    case 'targetDead':
      return 'this kills the target';
    case 'killedAny':
      return 'this kills an enemy';
    case 'selfHpBelow':
      return `you are below ${c.percent}% HP`;
    case 'targetIntendsAttack':
      return 'the target intends to attack';
    case 'powerActive':
      return 'you have played a Power this combat';
    case 'selfBlockAtLeast':
      return `you have at least ${c.amount} Block`;
    case 'anyOpponentHas':
      return `any enemy has ${statusName(c.status)}`;
  }
}

interface DescCtx {
  preview?: PreviewCtx;
}

function previewEffectCtx(p: PreviewCtx): EffectCtx {
  return {
    sourceUid: p.combat.player.uid,
    targetUid: p.target?.uid ?? null,
    x: p.combat.player.energy,
    cardUid: null,
    killedAny: false,
    lastTargetDead: false,
    origin: 'card',
  };
}

function damageNumber(base: number, dc: DescCtx): DescToken {
  if (!dc.preview) return num(base);
  const { combat, target } = dc.preview;
  return num(attackDamage(combat, combat.player, target ?? null, base), base);
}

function blockNumber(base: number, dc: DescCtx): DescToken {
  if (!dc.preview) return num(base);
  return num(actionBlock(dc.preview.combat.player, base), base);
}

function valueNumber(v: number, dc: DescCtx, kind: 'damage' | 'block' | 'plain'): DescToken {
  if (kind === 'damage') return damageNumber(v, dc);
  if (kind === 'block') return blockNumber(v, dc);
  return num(v);
}

/** Text for an amount: "7", or a scalar phrase. Returns [prefix parts, isScalar]. */
function amountParts(v: Value, unit: string, dc: DescCtx, kind: 'damage' | 'block' | 'plain', suffix = ''): Clause {
  if (typeof v === 'number') return [valueNumber(v, dc, kind), unit ? ` ${unit}` : '', suffix];
  const st = SCALAR_TEXT[v.scalar];
  const mult = v.mult ?? 1;
  const div = v.div ?? 1;
  const base = v.base ?? 0;
  const parts: Clause = [];
  const u = unit ? ` ${unit}` : '';
  if (v.scalar === 'x' && base === 0) {
    parts.push(`${mult > 1 ? mult : ''}X${u}${suffix}`);
  } else if (base === 0 && div === 1) {
    parts.push(`${unit ? `${unit} ` : ''}equal to ${mult > 1 ? `${TIMES[mult] ?? `${mult} times`} ` : ''}${st.equal}${suffix}`);
  } else if (div > 1) {
    parts.push(valueNumber(base, dc, kind), `${u}${suffix}, plus ${mult} for every ${div} ${st.per}`);
  } else if (mult === 1) {
    parts.push(valueNumber(base, dc, kind), `${u}${suffix} plus ${st.equal}`);
  } else {
    parts.push(valueNumber(base, dc, kind), `${u}${suffix}, plus ${mult} for each ${st.per}`);
  }
  if (dc.preview && v.scalar !== 'x' && v.scalar !== 'chosenCost') {
    const raw = evalValue(dc.preview.combat, v, previewEffectCtx(dc.preview));
    const shown = kind === 'damage' ? damageNumber(raw, dc) : kind === 'block' ? blockNumber(raw, dc) : num(raw);
    parts.push(' (', shown, ')');
  }
  return parts;
}

function hitsText(hits: Value | undefined): string {
  if (hits === undefined) return '';
  if (typeof hits === 'number') return hits > 1 ? ` ${hits} times` : '';
  if (hits.scalar === 'x') return ' X times';
  return ` ${SCALAR_TEXT[hits.scalar].equal} times`;
}

function effectClauses(e: Effect, dc: DescCtx): Clause[] {
  switch (e.kind) {
    case 'damage': {
      const target = TARGET_SUFFIX[e.target ?? 'target'] ?? '';
      const main: Clause = ['deal ', ...amountParts(e.amount, 'damage', dc, 'damage', target), hitsText(e.hits)];
      const out: Clause[] = [main];
      if (e.bonus) {
        out.push([`if ${conditionText(e.bonus.if)}, deal `, ...amountParts(e.bonus.amount, 'additional damage', dc, 'plain')]);
      }
      return out;
    }
    case 'block': {
      const out: Clause[] = [['gain ', ...amountParts(e.amount, 'Block', dc, 'block')]];
      if (e.bonus) out.push([`if ${conditionText(e.bonus.if)}, gain `, ...amountParts(e.bonus.amount, 'more', dc, 'block')]);
      return out;
    }
    case 'status': {
      const def = STATUSES[e.status];
      const n = typeof e.amount === 'number' ? e.amount : 0;
      const target = e.target ?? 'target';
      if (target === 'self' && (def.kind === 'power' || def.flag) && def.powerText) {
        return [[def.powerText(n)]];
      }
      if (target === 'self') return [['gain ', ...amountParts(e.amount, def.name, dc, 'plain')]];
      if (target === 'allAllies') return [['all allies gain ', ...amountParts(e.amount, def.name, dc, 'plain')]];
      return [['apply ', ...amountParts(e.amount, def.name, dc, 'plain', TARGET_SUFFIX[target] ?? '')]];
    }
    case 'removeStatus':
      return [[`remove all ${statusName(e.status)} from ${e.target === 'self' ? 'yourself' : 'the target'}`]];
    case 'cleanse':
      return [['remove all debuffs']];
    case 'stripBlock':
      return [['remove all Block from the target']];
    case 'multiplyStatus':
      return [[`${e.factor === 2 ? 'double' : e.factor === 3 ? 'triple' : `multiply by ${e.factor}`} the target's ${statusName(e.status)}`]];
    case 'multiplyBlock':
      return [[e.factor === 2 ? 'double your Block' : `multiply your Block by ${e.factor}`]];
    case 'draw': {
      if (typeof e.amount === 'number') return [['draw ', num(e.amount), e.amount === 1 ? ' card' : ' cards']];
      return [['draw cards ', ...amountParts(e.amount, '', dc, 'plain')]];
    }
    case 'energy':
      if (typeof e.amount !== 'number' && e.amount.scalar === 'chosenCost') return [['gain Energy equal to its cost']];
      return [['gain ', ...amountParts(e.amount, 'Energy', dc, 'plain')]];
    case 'heal':
      return [['heal ', ...amountParts(e.amount, 'HP', dc, 'plain')]];
    case 'loseHp':
      return [['lose ', ...amountParts(e.amount, 'HP', dc, 'plain')]];
    case 'maxHp':
      return [['gain ', ...amountParts(e.amount, 'Max HP', dc, 'plain')]];
    case 'addCard': {
      const name = getCardDef(e.card).name;
      const count = e.count === 1 ? `${/^[AEIOU]/i.test(name) ? 'an' : 'a'} ${name}` : `${e.count} ${name}`;
      if (e.to === 'draw') return [[`shuffle ${count} into your draw pile`]];
      if (e.to === 'hand') return [[`add ${count} to your hand`]];
      return [[`add ${count} to your discard pile`]];
    }
    case 'choose': {
      const n = e.count;
      const cards = n === 1 ? 'a card' : `${n} cards`;
      let base: Clause;
      switch (e.action) {
        case 'exhaust':
          base = [`Exhaust ${cards} in your hand`];
          break;
        case 'discard':
          base = [`discard ${cards}`];
          break;
        case 'upgrade':
          base = [`upgrade ${cards} in your hand for the rest of combat`];
          break;
        case 'retrieve':
          base = [`put ${cards} from your discard pile into your hand`];
          break;
      }
      const out: Clause[] = [base];
      if (e.perCard && e.perCard.length > 0) {
        out[0] = [...base, ' and ', ...joinClauses(e.perCard.flatMap((p) => effectClauses(p, dc)))];
      }
      if (e.costZero) out.push(['it costs 0 this turn']);
      return out;
    }
    case 'exhaustHand': {
      const what = e.filter === 'nonAttack' ? 'all non-Attack cards' : 'all cards';
      const out: Clause[] = [[`Exhaust ${what} in your hand`]];
      if (e.perCard && e.perCard.length > 0) out.push(['for each, ', ...joinClauses(e.perCard.flatMap((p) => effectClauses(p, dc)))]);
      return out;
    }
    case 'upgradeHand':
      return [['upgrade ALL cards in your hand for the rest of combat']];
    case 'freeRandomCard':
      return [['a random card in your hand costs 0 this turn']];
    case 'if': {
      const thenClauses = e.then.flatMap((t) => effectClauses(t, dc));
      const out: Clause[] = [[`if ${conditionText(e.cond)}, `, ...joinClauses(thenClauses)]];
      if (e.else && e.else.length > 0) out.push(['otherwise, ', ...joinClauses(e.else.flatMap((t) => effectClauses(t, dc)))]);
      return out;
    }
    case 'summon':
      return [[`summon ${e.count} ${getEnemyDef(e.enemy).name}${e.count > 1 ? 's' : ''}`]];
    case 'devourAlly':
      return [['devour an ally, then ', ...joinClauses(e.then.flatMap((t) => effectClauses(t, dc)))]];
    case 'setFlag':
      return [];
  }
}

export function describeSpec(spec: CardSpec, preview?: PreviewCtx): DescLine[] {
  const dc: DescCtx = { preview };
  const lines: DescLine[] = [];
  const head: string[] = [];
  if (spec.unplayable) head.push('Unplayable');
  if (spec.innate) head.push('Innate');
  if (spec.retain) head.push('Retain');
  if (spec.ethereal) head.push('Ethereal');
  if (head.length > 0) lines.push(finalize([head.join('. ')]));
  for (const e of spec.effects) for (const c of effectClauses(e, dc)) lines.push(finalize(c));
  if (spec.inHandEndOfTurn && spec.inHandEndOfTurn.length > 0) {
    const inner = joinClauses(spec.inHandEndOfTurn.flatMap((e) => effectClauses(e, dc)));
    lines.push(finalize(['at the end of your turn, if this is in your hand, ', ...inner]));
  }
  if (spec.exhaust) lines.push(finalize(['Exhaust']));
  return lines;
}

export function describeCard(card: { id: string; upgraded: boolean }, preview?: PreviewCtx): DescLine[] {
  const def = getCardDef(card.id);
  const spec = card.upgraded && def.upgraded ? def.upgraded : def.base;
  return describeSpec(spec, preview);
}

/** Plain-text version (tests, logs, accessibility labels). */
export function describeCardText(card: { id: string; upgraded: boolean }): string {
  return describeCard(card)
    .map((line) => line.map((t) => (t.t === 'num' ? String(t.v) : t.v)).join(''))
    .join(' ');
}

// ---------------------------------------------------------------------------
// Enemy intents
// ---------------------------------------------------------------------------

export interface IntentView {
  icon: IntentKind;
  moveName: string;
  /** Damage per hit after all modifiers, or null if the move does not attack. */
  damage: number | null;
  hits: number;
  lines: string[];
}

export function describeIntent(s: CombatState, enemy: EnemyState): IntentView | null {
  if (!enemy.alive || !enemy.intent) return null;
  const def = getEnemyDef(enemy.defId);
  const move = def.moves[enemy.intent];
  if (!move) return null;
  let damage: number | null = null;
  let hits = 0;
  const lines: string[] = [];
  const ctx: EffectCtx = {
    sourceUid: enemy.uid,
    targetUid: s.player.uid,
    x: 0,
    cardUid: null,
    killedAny: false,
    lastTargetDead: false,
    origin: 'enemyMove',
  };
  for (const e of move.effects) {
    switch (e.kind) {
      case 'damage': {
        const base = evalValue(s, e.amount, ctx);
        damage = attackDamage(s, enemy, s.player, base);
        hits = typeof e.hits === 'number' ? e.hits : 1;
        lines.push(hits > 1 ? `Attacks for ${damage} damage ${hits} times.` : `Attacks for ${damage} damage.`);
        break;
      }
      case 'block':
        lines.push(`Gains ${evalValue(s, e.amount, ctx)} Block.`);
        break;
      case 'status': {
        const name = STATUSES[e.status].name;
        const n = evalValue(s, e.amount, ctx);
        if (e.target === 'self') lines.push(e.status === 'heat' ? 'Builds Heat.' : `Gains ${n} ${name}.`);
        else if (e.target === 'allAllies') lines.push(`Grants ${n} ${name} to all allies.`);
        else lines.push(`Applies ${n} ${name} to you.`);
        break;
      }
      case 'addCard':
        lines.push(`Adds ${e.count} ${getCardDef(e.card).name} to your ${e.to === 'draw' ? 'draw' : e.to} pile.`);
        break;
      case 'summon':
        lines.push(`Summons ${getEnemyDef(e.enemy).name}${e.count > 1 ? 's' : ''}.`);
        break;
      case 'heal':
        lines.push(`Heals ${evalValue(s, e.amount, ctx)} HP.`);
        break;
      case 'devourAlly':
        lines.push('Devours an ally to heal and grow stronger.');
        break;
      case 'cleanse':
        lines.push('Removes its debuffs.');
        break;
      case 'removeStatus':
        if (e.status === 'heat') lines.push('Its core vents all Heat.');
        break;
      default:
        break;
    }
  }
  if (move.intent === 'charge') lines.unshift('Preparing something devastating for next turn.');
  return { icon: move.intent, moveName: move.name, damage, hits, lines };
}

export interface IncomingDamage {
  /** Total attack damage the enemies intend to deal this turn. */
  total: number;
  /** What would get past the player's current Block. */
  afterBlock: number;
  /** True when afterBlock would reduce the player to 0 HP or less. */
  lethal: boolean;
}

/**
 * Readability estimate of the damage coming at the player at end of turn.
 * Sums displayed intent damage x hits of every living enemy that is not freshly
 * spawned. It deliberately ignores Riposte kills, Poison ticks and any other
 * effect that could change the outcome before the enemies act.
 */
export function incomingDamage(s: CombatState): IncomingDamage {
  let total = 0;
  for (const e of s.enemies) {
    if (!e.alive || e.justSpawned) continue;
    const intent = describeIntent(s, e);
    if (!intent || intent.damage === null) continue;
    total += intent.damage * Math.max(1, intent.hits);
  }
  const afterBlock = Math.max(0, total - s.player.block);
  return { total, afterBlock, lethal: afterBlock >= s.player.hp };
}
