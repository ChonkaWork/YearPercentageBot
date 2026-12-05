import { describe, expect, it } from 'vitest';
import { UK } from '../content/uk';
import type { Action, PayEvent } from '../shared/types';
import { actionLines, eventLines, throwLines, turnLines, type Who } from './logLines';

const me: Who = { names: ['Оля', 'Андрій'], you: 0 };
const hot: Who = { names: [null, null], you: null };
const e = (o: Partial<PayEvent>): PayEvent => ({ k: 'bank', to: 0, from: null, card: 'bakery', count: 1, amount: 2, short: 0, ...o });
const roll = (dice: number[], again = false): Extract<Action, { act: 'roll' }> => ({ seq: 1, seat: 0, act: 'roll', dice, again, waits: false, events: [], coins: [0, 0] });

describe('log lines', () => {
  it('a throw: one die, a pair, my name as «Ти», a re-throw first', () => {
    expect(throwLines(roll([6]), me)).toEqual(['Ти: випало 6']);
    expect(throwLines({ ...roll([6]), seat: 1 }, me)).toEqual(['Андрій: випало 6']);
    expect(throwLines(roll([3, 4]), me)).toEqual(['Ти: випало 3 + 4 = 7']);
    expect(throwLines(roll([2], true), me)).toEqual(['Оля перекидає', 'Ти: випало 2']);
    expect(throwLines(roll([2]), hot)).toEqual([`${UK.hotseatNames[0]}: випало 2`]);
  });

  it('bank, with and without copies', () => {
    expect(eventLines(e({}), me)).toEqual(['Пекарня: Ти +2']);
    expect(eventLines(e({ count: 3, amount: 6, to: 1 }), me)).toEqual(['Пекарня ×3: Андрій +6']);
  });

  it('take and fine, with the short line', () => {
    expect(eventLines(e({ k: 'take', card: 'truck', from: 1, to: 0, amount: 2 }), me)).toEqual(['Фудтрак: Андрій платить 2']);
    expect(eventLines(e({ k: 'take', card: 'kiosk', from: 0, to: 1, count: 2, amount: 1, short: 1 }), me)).toEqual(['Ятка з пиріжками ×2: Оля платить 1', '(мало бути 2, але гаманець порожній)']);
    expect(eventLines(e({ k: 'fine', card: 'inspector', from: 1, to: 0, amount: 5, short: 2 }), me)).toEqual(['Знайомий санінспектор: Андрій платить штраф 5', '(мало бути 7, але гаманець порожній)']);
  });

  it('tip and terrace', () => {
    expect(eventLines(e({ k: 'tip', card: null }), me)).toEqual(['Чайові: Ти +2']);
    expect(eventLines(e({ k: 'terrace', card: null, amount: 1, to: 1 }), me)).toEqual(['Літня тераса: Андрій +1']);
  });

  it('buy, build, pass and the extra turn', () => {
    expect(turnLines({ seq: 2, seat: 1, act: 'buy', card: 'coffee', cost: 4, extraTurn: false }, me)).toEqual(['Андрій купує кавомашину']);
    expect(turnLines({ seq: 2, seat: 0, act: 'build', mark: 'terrace', cost: 9, extraTurn: false }, me)).toEqual(['Оля будує літню терасу']);
    expect(turnLines({ seq: 2, seat: 0, act: 'pass', extraTurn: true }, me)).toEqual(['Оля нічого не купує', 'Дубль за столиком шефа: Оля ходить ще раз']);
  });

  it('a whole action in order', () => {
    const a: Action = { ...roll([3]), events: [e({}), e({ k: 'tip', card: null, amount: 1 })] };
    expect(actionLines(a, me)).toEqual(['Ти: випало 3', 'Пекарня: Ти +2', 'Чайові: Ти +1']);
  });
});
