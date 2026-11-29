// Typed access to the card set. cards.json is data only; every rule about it lives in the engine.
import raw from './cards.json';
import type { CardDef, Dept, EmployeeDef, Floor } from '../shared/types';

const data = raw as unknown as { v: number; employees: EmployeeDef[]; cards: CardDef[] };

export const EMPLOYEES: readonly EmployeeDef[] = data.employees;
export const CARDS: readonly CardDef[] = data.cards;
const E = new Map(EMPLOYEES.map((e) => [e.id, e]));
const C = new Map(CARDS.map((c) => [c.id, c]));

export function emp(id: string): EmployeeDef {
  const e = E.get(id);
  if (!e) throw new Error(`unknown employee ${id}`);
  return e;
}
export function card(id: string): CardDef {
  const c = C.get(id);
  if (!c) throw new Error(`unknown card ${id}`);
  return c;
}
/** Employees that can be hired (no tokens), in file order. */
export const HIREABLE: readonly EmployeeDef[] = EMPLOYEES.filter((e) => !e.token);
/** Deck cards that can appear on the market (no starters). */
export const MARKET_CARDS: readonly CardDef[] = CARDS.filter((c) => c.cost > 0);
export const DEPTS: readonly Dept[] = ['sales', 'acc', 'mgmt', 'wh', 'hr', 'rec', 'misc'];
export const FLOORS: readonly Floor[] = [1, 2, 3, 4, 5];
