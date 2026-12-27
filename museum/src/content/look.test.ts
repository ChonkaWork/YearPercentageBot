import { describe, expect, it } from 'vitest';
import { HALL_LOOK, KEEPER_LOOK, PALETTE as P } from './look.ts';

function light(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
const contrast = (a: string, b: string): number => { const [x, y] = [light(a), light(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };

describe('colours', () => {
  it('small text is readable: 4.5 to 1 or better', () => {
    const pairs: [string, string][] = [[P.ink, P.cream], [P.ink, P.creamLo], [P.inkLo, P.cream], [P.ink, P.brass], [P.ink, P.gold], [P.str, P.cream], [P.coin, P.cream], [P.mess, P.cream], [P.risk, P.cream],
      [P.text, P.parquet], [P.text, P.parquetHi], [P.textLo, P.parquet], [P.textLo, P.parquetHi], [P.riskHi, P.parquet], ...Object.values(HALL_LOOK).map((h): [string, string] => [P.text, h.deep]), ...Object.values(KEEPER_LOOK).map((k): [string, string] => [P.text, k.deep])];
    for (const [a, b] of pairs) expect(contrast(a, b), `${a} on ${b}`).toBeGreaterThanOrEqual(4.5);
  });
  it('parts of the picture stand out: 3 to 1 or better', () => {
    for (const [a, b] of [[P.messHi, P.parquet], [P.strHi, P.parquet], [P.gold, P.parquet], [P.brass, P.parquet], [P.lamp, P.parquetHi]]) expect(contrast(a, b), `${a} on ${b}`).toBeGreaterThanOrEqual(3);
  });
});
