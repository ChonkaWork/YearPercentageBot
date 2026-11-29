// The patch set and the night track of «Шито-крито». Own design, tuned with scripts/balance.ts (docs/BALANCE.md).
// Do not change a number here without re-running `npm run sim` and updating BALANCE.md.
import type { Cell, Fabric, PieceDef, Rules } from '../shared/types.ts';

export const RULES: Rules = {
  grid: 8,
  end: 40,
  bells: [5, 11, 17, 23, 28, 33, 38],
  bellBase: 2,
  latky: [7, 15, 22, 30, 36],
  startThread: 8,
  secondSeatThread: 0,
  tieTo: 'second',
  window: 3,
  holePenalty: 2,
  catSize: 6,
  catBonus: 6,
  startPiece: 'nytka',
};

/** Rows of a tiny picture: '#' is a cell. */
function shape(...rows: string[]): Cell[] {
  const out: Cell[] = [];
  rows.forEach((row, y) => [...row].forEach((ch, x) => { if (ch === '#') out.push([x, y]); }));
  return out;
}

function p(id: string, name: string, acc: string, cells: Cell[], cost: number, time: number, spiders: number, fabric: Fabric, hue: PieceDef['hue']): PieceDef {
  return { id, name, acc, cells, cost, time, spiders, fabric, hue };
}

export const PIECES: readonly PieceDef[] = [
  // ---- 2 and 3 cells ----
  p('nytka', 'Нитка', 'Нитку', shape('##'), 1, 1, 0, 'plain', 5),
  p('svichka', 'Свічка', 'Свічку', shape('###'), 2, 1, 0, 'stripes', 4),
  p('kihot', 'Кіготь', 'Кіготь', shape('#.', '##'), 1, 2, 0, 'plain', 1),
  // ---- 4 cells ----
  p('mitla', 'Мітла', 'Мітлу', shape('####'), 2, 2, 0, 'herring', 4),
  p('skrynia', 'Скриня', 'Скриню', shape('##', '##'), 5, 2, 1, 'checks', 2),
  p('kliuka', 'Клюка', 'Клюку', shape('#..', '###'), 3, 1, 0, 'stripes', 3),
  p('mukhomor', 'Мухомор', 'Мухомор', shape('###', '.#.'), 4, 2, 1, 'dots', 1),
  p('blyskavka', 'Блискавка', 'Блискавку', shape('.##', '##.'), 1, 2, 0, 'stars', 5),
  // ---- 5 cells ----
  p('vereteno', 'Веретено', 'Веретено', shape('#####'), 5, 1, 0, 'herring', 0),
  p('kocherga', 'Кочерга', 'Кочергу', shape('#...', '####'), 4, 3, 1, 'plain', 3),
  p('kazan', 'Казан', 'Казан', shape('#.#', '###'), 2, 3, 0, 'checks', 0),
  p('zirka', 'Зірка', 'Зірку', shape('.#.', '###', '.#.'), 3, 3, 1, 'stars', 2),
  p('kapeliukh', 'Капелюх', 'Капелюх', shape('.#.', '.#.', '###'), 5, 2, 1, 'moons', 0),
  p('kazhan', 'Кажан', 'Кажана', shape('#..', '##.', '.##'), 1, 3, 0, 'webs', 0),
  p('harbuz', 'Гарбуз', 'Гарбуз', shape('.#', '##', '##'), 7, 3, 2, 'dots', 3),
  p('hadiuka', 'Гадюка', 'Гадюку', shape('##..', '.###'), 3, 2, 0, 'herring', 2),
  p('serp', 'Серп', 'Серп', shape('#..', '#..', '###'), 6, 4, 2, 'moons', 5),
  p('kliuch', 'Ключ', 'Ключ', shape('.#..', '####'), 4, 2, 0, 'plain', 4),
  p('korin', 'Корінь', 'Корінь', shape('##.', '.#.', '.##'), 0, 4, 0, 'stripes', 2),
  p('zhaba', 'Жаба', 'Жабу', shape('.##', '##.', '.#.'), 4, 3, 1, 'dots', 2),
  // ---- 6 cells ----
  p('pavutyna', 'Павутина', 'Павутину', shape('###', '###'), 9, 4, 3, 'webs', 5),
  p('pomelo', 'Помело', 'Помело', shape('...#', '####', '...#'), 6, 4, 2, 'stripes', 1),
  p('skhody', 'Сходи', 'Сходи', shape('#..', '##.', '.##', '..#'), 1, 4, 0, 'checks', 4),
  p('chobit', 'Чобіт', 'Чобіт', shape('#..', '##.', '###'), 5, 3, 1, 'plain', 0),
  p('opudalo', 'Опудало', 'Опудало', shape('.#.', '###', '.#.', '.#.'), 4, 4, 1, 'herring', 3),
  p('sova', 'Сова', 'Сову', shape('#.#', '###', '.#.'), 4, 3, 1, 'moons', 1),
  p('vuzh', 'Вуж', 'Вужа', shape('###..', '..###'), 3, 3, 0, 'stars', 3),
  // ---- 7 cells ----
  p('kistka', 'Кістка', 'Кістку', shape('#.#', '###', '#.#'), 3, 5, 1, 'plain', 5),
  p('vyla', 'Вила', 'Вила', shape('#.#', '###', '.#.', '.#.'), 7, 4, 2, 'stripes', 5),
  p('brama', 'Брама', 'Браму', shape('###', '#.#', '#.#'), 4, 4, 1, 'checks', 1),
];

export const PIECE_BY_ID: ReadonlyMap<string, PieceDef> = new Map(PIECES.map((x) => [x.id, x]));

export function pieceOf(id: string): PieceDef {
  const d = PIECE_BY_ID.get(id);
  if (!d) throw new Error(`unknown piece ${id}`);
  return d;
}
