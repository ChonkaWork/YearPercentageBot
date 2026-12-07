// A contact sheet of the generator for the eye: `npm run sheet` writes docs/sheet.html (ignored by git).
// Sections: every motif, every palette x manner as dreams, a few dealt spreads with a tuned hand and its best dream.
import { writeFileSync } from 'node:fs';
import { MANNER_IDS, MOTIF_IDS, PALETTE_IDS, RULES } from '../src/content/features.ts';
import { mannerTileSvg, memorySvg, motifTileSvg, paletteTileSvg, visionSvg } from '../src/art/render.ts';
import { dealHand, dealSpread } from '../src/engine/deal.ts';
import { memoryId, visionId } from '../src/engine/ids.ts';
import { handQuality, type Fragments } from '../src/engine/match.ts';
import { rng } from '../src/shared/rng.ts';

const only = process.argv[2] ?? 'all';
const rnd = rng(Number(process.argv[3] ?? 3));
let html = '<!doctype html><meta charset="utf-8"><style>body{margin:12px;background:#17131c;color:#eee;font:13px sans-serif}.r{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 14px}.r>div{width:var(--w,150px)}svg{display:block;width:100%;height:auto}.t>div{width:128px;background:#2a2233;border-radius:10px}.hit{outline:4px solid #ffd98a;border-radius:8px}h3{margin:6px 0}</style>';
const row = (cells: string[], cls = '', w = 150) => `<div class="r ${cls}" style="--w:${w}px">${cells.map((c) => `<div>${c}</div>`).join('')}</div>`;

if (only === 'all' || only === 'motifs') {
  html += '<h3>motifs</h3>' + row(MOTIF_IDS.map((m) => motifTileSvg(m)), 't');
  html += '<h3>palettes, manners</h3>' + row([...PALETTE_IDS.map((p) => paletteTileSvg(p)), ...MANNER_IDS.map((m) => mannerTileSvg(m))], 't');
}
if (only === 'all' || only === 'dreams') {
  html += '<h3>dreams: one row per manner</h3>';
  MANNER_IDS.forEach((manner, j) => {
    html += row(PALETTE_IDS.map((palette, i) => visionSvg(visionId({ motif: MOTIF_IDS[(i * 3 + j * 5) % MOTIF_IDS.length], palette, manner, seed: Math.floor(rnd() * 1e9) }))), '', 140);
  });
}
if (only === 'all' || only === 'spreads') {
  html += '<h3>spreads: six memories, the target outlined, then the best dream of a tuned hand</h3>';
  for (let k = 0; k < 4; k++) {
    const cards = dealSpread(RULES, rnd); const t = Math.floor(rnd() * cards.length);
    const others = cards.filter((_, i) => i !== t);
    const hand = dealHand(RULES, rnd, cards[t], others);
    const q = handQuality(hand, cards[t], others, RULES.goodMargin);
    const dream = visionSvg(visionId({ ...(q.bestDream as Fragments), seed: Math.floor(rnd() * 1e9) }));
    html += row([...cards.map((c, i) => `<div class="${i === t ? 'hit' : ''}">${memorySvg(memoryId(c))}</div>`), dream], '', 150);
    html += `<p>hand: ${hand.motifs.join(', ')} | ${hand.palettes.join(', ')} | ${hand.manners.join(', ')} &rarr; best: ${JSON.stringify(q.bestDream)} margin ${q.best.toFixed(2)}, good dreams ${q.good}</p>`;
  }
}
writeFileSync(new URL('../docs/sheet.html', import.meta.url), html);
console.log('docs/sheet.html');
