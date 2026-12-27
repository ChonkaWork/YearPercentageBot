// The cards and every number of the rules (docs/PLAN.md 2). Nothing here is about the theme: the names live in
// src/content/theme/names.ts, the colours in src/content/theme/look.ts.
import { ROLES, type CardId, type Role, type RoleCount, type Rules, type Task, type TaskId } from '../shared/types.ts';

export const RULES: Rules = {
  rowStart: 4,
  rowMax: 8,
  homeMax: 10,
  callBase: 2,
  flips: 1,
  openTasks: 3,
  logKeep: 120,
};

/** How many people of each craft there are; the ids run through the crafts in order: p01..p14 are r1, p15..p27 are r2, ... */
export const ROLE_SIZE: RoleCount = { r1: 14, r2: 13, r3: 12, r4: 10, r5: 11 };
export const CAKE_COUNT = 4;

const pad = (n: number): string => String(n).padStart(2, '0');

const roleById = new Map<CardId, Role>();
{
  let n = 0;
  for (const role of ROLES) for (let i = 0; i < ROLE_SIZE[role]; i++) roleById.set(`p${pad(++n)}`, role);
}
export const PEOPLE: readonly CardId[] = [...roleById.keys()];
export const CAKES: readonly CardId[] = Array.from({ length: CAKE_COUNT }, (_, i) => `l${i + 1}`);
export const CARDS: readonly CardId[] = [...PEOPLE, ...CAKES];

export function isCake(id: CardId): boolean { return id[0] === 'l'; }
/** The craft of a person; null for a cake (and for anything that is not a card). */
export function roleOf(id: CardId): Role | null { return roleById.get(id) ?? null; }

function task(id: TaskId, points: number, crew: Partial<RoleCount>): Task {
  const full: RoleCount = { r1: 0, r2: 0, r3: 0, r4: 0, r5: 0, ...crew };
  return { id, crew: full, size: ROLES.reduce((s, r) => s + full[r], 0), points };
}

/** The 20 jobs: 3 points for a crew of three, 5 for four, 7 for five, 10 for six. */
export const TASKS: readonly Task[] = [
  task('t01', 3, { r1: 2, r2: 1 }),
  task('t02', 3, { r2: 2, r4: 1 }),
  task('t03', 3, { r3: 2, r5: 1 }),
  task('t04', 3, { r4: 2, r3: 1 }),
  task('t05', 3, { r5: 2, r1: 1 }),
  task('t06', 5, { r1: 3, r4: 1 }),
  task('t07', 5, { r2: 3, r3: 1 }),
  task('t08', 5, { r3: 2, r5: 2 }),
  task('t09', 5, { r4: 2, r5: 2 }),
  task('t10', 5, { r1: 2, r2: 2 }),
  task('t11', 7, { r1: 3, r3: 2 }),
  task('t12', 7, { r2: 3, r1: 2 }),
  task('t13', 7, { r3: 3, r4: 2 }),
  task('t14', 7, { r5: 3, r3: 1, r4: 1 }),
  task('t15', 10, { r3: 2, r4: 2, r5: 2 }),
  task('t16', 10, { r1: 3, r2: 3 }),
  task('t17', 3, { r1: 1, r3: 1, r4: 1 }),
  task('t18', 3, { r2: 1, r3: 1, r5: 1 }),
  task('t19', 5, { r2: 2, r3: 1, r5: 1 }),
  task('t20', 7, { r1: 2, r5: 2, r4: 1 }),
];
export const TASK_IDS: readonly TaskId[] = TASKS.map((t) => t.id);
const taskById = new Map<TaskId, Task>(TASKS.map((t) => [t.id, t]));
export function taskOf(id: TaskId): Task {
  const t = taskById.get(id);
  if (!t) throw new Error(`no such task: ${id}`);
  return t;
}
export function isTask(id: unknown): id is TaskId { return typeof id === 'string' && taskById.has(id); }
