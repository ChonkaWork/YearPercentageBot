// Renders the metric table of docs/SIZE8-EXPERIMENT.md from the JSON files written by scripts/size8.ts.
//   tsx scripts/size8-table.ts A.json B.json C.json ...
import { readFileSync } from 'node:fs';

type R = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
const rs: R[] = process.argv.slice(2).map((f) => JSON.parse(readFileSync(f, 'utf8')) as R);
const pc = (x: number): string => `${(x * 100).toFixed(1)}%`;
const f1 = (x: number): string => x.toFixed(1), f2 = (x: number): string => x.toFixed(2);
const rows: [string, (r: R) => string][] = [
  ['Board / rounds', (r) => `${r.grid}x${r.grid} / ${r.rounds}`],
  ['Mean final score (strong mirror)', (r) => f1(r.meanScore)],
  ['SD of final score (strong mirror)', (r) => f1(r.sdScore)],
  ['SD / mean', (r) => f2(r.sdScore / r.meanScore)],
  ['Decided by < 5 points (strong vs strong-alt)', (r) => pc(r.close5)],
  ['Exact ties (strong vs strong-alt)', (r) => pc(r.tie)],
  ['Mean winning margin (strong vs strong-alt)', (r) => f1(r.duelMeanMargin)],
  ['Strong beats greedy', (r) => pc(r.strongVsGreedy)],
  ['All four houses: mean round (when reached)', (r) => f2(r.allFourMean)],
  ['All four houses by round 4', (r) => pc(r.allFourBy4)],
  ['All four houses by round 6', (r) => pc(r.allFourBy6)],
  ['All four houses never', (r) => pc(r.allFourNever)],
  ['Houses connected at the end (mean)', (r) => f2(r.housesEnd)],
  ['Points: deliveries / halts / orders', (r) => `${pc(r.share.deliveries)} / ${pc(r.share.halts)} / ${pc(r.share.orders)}`],
  ['Mean points: deliveries / halts / orders', (r) => `${f1(r.pts.deliveries)} / ${f1(r.pts.halts)} / ${f1(r.pts.orders)}`],
  ['Mean loose ends', (r) => f2(r.looseEnds)],
  ['Board fill at the end (pieces / free cells)', (r) => `${pc(r.boardFill)} (${f1(r.piecesEnd)} pieces)`],
  ['Dice skipped per player per game', (r) => f2(r.skippedPerPlayer)],
  ['Worst skip rate of a face', (r) => { const w = [...r.faces].sort((a: R, b: R) => b.skipRate - a.skipRate)[0]; return `${w.face} ${pc(w.skipRate)}`; }],
  ['Bot time per turn, ms (parallel load)', (r) => f1(r.botMsPerTurn)],
];
const out: string[] = [];
out.push(`| Metric | ${rs.map((r) => r.label).join(' | ')} |`, `|---|${rs.map(() => '---').join('|')}|`);
for (const [name, f] of rows) out.push(`| ${name} | ${rs.map(f).join(' | ')} |`);
out.push('', 'Order fulfilment (share of games in which the order was in play and a player fulfilled it; mirror games):', '');
const ids: string[] = rs[0].orders.map((o: R) => o.order);
out.push(`| Order | ${rs.map((r) => r.label).join(' | ')} |`, `|---|${rs.map(() => '---').join('|')}|`);
for (const id of ids) out.push(`| ${id} | ${rs.map((r) => pc(r.orders.find((o: R) => o.order === id).byOne)).join(' | ')} |`);
out.push('', 'Round in which all four houses are first connected (share of players):', '');
const maxR = Math.max(...rs.map((r) => r.rounds));
out.push(`| Round | ${rs.map((r) => r.label).join(' | ')} |`, `|---|${rs.map(() => '---').join('|')}|`);
for (let k = 1; k <= maxR; k++) out.push(`| ${k} | ${rs.map((r) => (k > r.rounds ? '-' : pc(r.allFourDist[`r${k}`] ?? 0))).join(' | ')} |`);
out.push(`| never | ${rs.map((r) => pc(r.allFourDist.never)).join(' | ')} |`);
console.log(out.join('\n'));
