// Rewrites the card and upgrade tables of docs/PLAN.md (between the CARDS markers) from src/content.
//   npx tsx scripts/cards-md.ts
import { readFileSync, writeFileSync } from 'node:fs';
import { CONTENT } from '../src/content/cards.ts';
import { CARD_TEXT, effectText, MARK_TEXT, numsText, UK } from '../src/content/uk.ts';
import { chanceOf } from '../src/engine/odds.ts';

const pc = (p: number): string => (p === 0 ? '—' : `${Math.round(100 * p)}%`);
const lines: string[] = [];
lines.push(`Start: ${CONTENT.rules.startCoins[0]} coins for the seat that moves first, ${CONTENT.rules.startCoins[1]} for the other; cards ${CONTENT.rules.startCards.map((id) => `«${CARD_TEXT[id].name}»`).join(' + ')}. Tip ${CONTENT.rules.tip}, terrace bonus ${CONTENT.rules.terraceBonus}, last chance ${CONTENT.rules.lastChance ? 'on' : 'off'}.`);
lines.push('');
lines.push('| id | Name | Family | Numbers | Price | Effect (as shown to the player) | Copies | 1 die | 2 dice |');
lines.push('|---|---|---|---|---|---|---|---|---|');
for (const d of CONTENT.cards) {
  lines.push(`| \`${d.id}\` | ${CARD_TEXT[d.id].name} | ${UK.kinds[d.kind].one} | ${numsText(d.nums)} | ${d.cost} | ${effectText(d)} | ${d.copies} | ${pc(chanceOf(d.nums, 1))} | ${pc(chanceOf(d.nums, 2))} |`);
}
lines.push('');
lines.push('| id | Upgrade | Price | Price when the opponent already has it |');
lines.push('|---|---|---|---|');
for (const m of CONTENT.landmarks) lines.push(`| \`${m.id}\` | ${MARK_TEXT[m.id].name} | ${m.cost} | ${m.follow} |`);
lines.push('');
lines.push(`All five upgrades cost ${CONTENT.landmarks.reduce((a, m) => a + m.cost, 0)} coins together at full price, ${CONTENT.landmarks.reduce((a, m) => a + m.follow, 0)} when every one is built second.`);

const url = new URL('../docs/PLAN.md', import.meta.url);
const text = readFileSync(url, 'utf8');
const next = text.replace(/<!-- CARDS:BEGIN -->[\s\S]*<!-- CARDS:END -->/, `<!-- CARDS:BEGIN -->\n${lines.join('\n')}\n<!-- CARDS:END -->`);
writeFileSync(url, next);
console.log(lines.join('\n'));
