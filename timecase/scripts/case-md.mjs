// Regenerates the second half of docs/CASE.md (everything below the marker line) from src/content/case.json.
// `node scripts/case-md.mjs`. The first half of CASE.md is written by hand.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const C = JSON.parse(readFileSync(fileURLToPath(new URL('../src/content/case.json', import.meta.url)), 'utf8'));
const mdPath = fileURLToPath(new URL('../docs/CASE.md', import.meta.url));
const MARK = '<!-- GENERATED: everything below comes from case.json (node scripts/case-md.mjs) -->';
const K = C.clock;
const words = (t) => t.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
const SIDE = { past: 'Ніч 1936', present: 'Архів 2026' };
const INK = { print: 'друк', type: 'машинка', loz: 'рука магістра', doc: 'рука доктора', clerk: 'інша рука', pencil: 'олівець' };
const FLAG = (f) => {
  if (f === 'sync') return 'стрілки вже переводили';
  if (f === 'drawer.past') return 'шухляду А відімкнено 1936 року';
  if (f === 'drawer.present') return 'шухляду А відімкнено 2026 року';
  if (f === 'b') return 'сховок Б відчинено (стрілки побували на 4:10)';
  if (f.startsWith('stash:')) return `у шухляді лежать «${C.items.find((i) => i.id === f.slice(6)).name}»`;
  if (f.startsWith('lab:')) return `лабораторія дослідила «${C.items.find((i) => i.id === f.slice(4)).name}»`;
  if (f.startsWith('idx:')) return `у картотеці знайдено № ${f.slice(4)}`;
  if (f.startsWith('node:')) return `відкрито \`${f.slice(5)}\``;
  return f;
};
const cond = (c) => {
  if (!c) return 'від першої секунди';
  const parts = [];
  if (c.all) parts.push(c.all.map(FLAG).join(' і '));
  if (c.any) parts.push('хоч одне з: ' + c.any.map(FLAG).join('; '));
  if (c.none) parts.push('поки не: ' + c.none.map(FLAG).join('; '));
  return parts.join('; ');
};
const fact = (f) => {
  if (f.k === 'req') return `\`req ${f.q}.${f.p} = ${f.v}\``;
  if (f.k === 'is') return `\`is ${f.q}.${f.o}.${f.p} = ${f.v}\``;
  if (f.k === 'not') return `\`not ${f.q} ${f.o}\``;
  if (f.k === 'alibi') return `\`alibi ${f.o} [${f.slots.join(', ')}]\``;
  if (f.k === 'claim') return `\`claim ${f.id}: ${f.o} [${f.slots.join(', ')}]\``;
  return `\`refute ${f.claim}\``;
};
const block = (b, depth = 0) => {
  const pre = '> '.repeat(1) + '  '.repeat(depth);
  const tag = [b.ink ? INK[b.ink] : null, b.tiny ? '**дрібно**' : null, b.when ? `умова: ${cond(b.when)}` : null].filter(Boolean).join(', ');
  const t = tag ? ` _(${tag})_` : '';
  if (b.k === 'h') return `${pre}**${b.text}**${t}`;
  if (b.k === 'p') return `${pre}${b.text}${t}`;
  if (b.k === 'row') return `${pre}| ${b.cells.join(' | ')} |${t}`;
  if (b.k === 'rule') return `${pre}———`;
  if (b.k === 'gap') return null;
  if (b.k === 'stamp') return `${pre}[печатка: ${b.text}]`;
  if (b.k === 'signs') return `${pre}[знаки: ${b.groups.map((g) => g.map((s) => K.signNames[s]).join(', ')).join(' · ')}]`;
  if (b.k === 'art') return `${pre}[ілюстрація \`${b.art}\`: ${Object.entries(b.labels).map(([k, v]) => `${k} = «${v}»`).join('; ')}]`;
  if (b.k === 'cols') return b.cols.map((col, i) => [`${pre}_(шпальта ${i + 1})_`, ...col.map((x) => block(x, depth)).filter(Boolean)].join('\n>\n')).join('\n>\n');
  return null;
};

const out = [];
const P = (s = '') => out.push(s);

P('## 6. Вступ і сторони');
P();
for (const t of C.intro) { P(`> ${t}`); P('>'); }
P();
for (const s of ['past', 'present']) P(`**${C.sides[s].name}** (${C.sides[s].tagline}; сцена: «${C.sides[s].scene}»). ${C.sides[s].brief}\n`);
P('Підозрювані (обоє бачать їх у записнику від початку):');
P();
for (const s of C.suspects) P(`- **${s.name}** (\`${s.id}\`). ${s.blurb}`);
P();

P('## 7. Годинник у даних');
P();
P(`- Став на ${K.start.h}:${String(K.start.m).padStart(2, '0')} (21:45). «Година О. Л.»: ${K.target.h}:${String(K.target.m).padStart(2, '0')}.`);
P('- Знаки на кільці (година → знак → цифра):');
P();
P('| Година | Знак | Цифра | Видно 2026 року |');
P('|---|---|---|---|');
K.signs.forEach((s, i) => P(`| ${i + 1} | ${K.signNames[s]} (\`${s}\`) | ${i + 1 === 10 ? '0' : i + 1 <= 9 ? i + 1 : 'мовчить'} | ${K.legiblePresent.includes(i + 1) ? 'так' : 'ні'} |`));
P();
P(`- Розети зліва направо: ${K.rosettes.map((r) => K.rosetteNames[r]).join(', ')}. Порядок натискання: ${K.order.map((i) => K.rosetteNames[K.rosettes[i]]).join(', ')} (за місцем: ${K.order.map((i) => i + 1).join(', ')}).`);
P(`- На споді (лише 2026): ${K.inscriptions.present.under.map((l) => `«${l}»`).join(' ')}`);
P(`- Табличка на дверцятах (лише 2026): ${K.inscriptions.present.plate.map((l) => `«${l}»`).join(' ')}`);
P(`- Пляшечки з таці: ${C.items.map((i) => `${i.name} (\`${i.id}\`)`).join(', ')}.`);
P();

P('## 8. Картки й документи');
P();
P('Для кожного вузла: де лежить, коли стає доступним, які факти несе, рядок для записника, текст. У документах позначено **дрібно**: такий текст читається лише після наближення.');
P();
for (const side of ['past', 'present']) {
  const ns = C.nodes.filter((n) => n.side === side);
  P(`### 8.${side === 'past' ? 1 : 2}. ${SIDE[side]}`);
  P();
  for (const n of ns) {
    P(`**\`${n.id}\` — ${n.title}** (${n.kind === 'doc' ? 'документ' : 'картка'})`);
    P();
    const where = n.at === 'intro' ? 'вступна картка, відкривається сама' : n.at.startsWith('part:') ? `частина годинника \`${n.at.slice(5)}\`` : `місце «${C.spots.find((s) => s.id === n.at.slice(5) && s.side === side).name}»`;
    P(`- Де: ${where}. Доступно: ${cond(n.when)}. ${n.essential ? 'Обов\'язковий.' : 'Необов\'язковий.'}`);
    P(`- Факти: ${n.facts.length ? n.facts.map(fact).join('; ') : 'лише оповідь'}.`);
    P(`- Записник: ${n.pin}`);
    P();
    P(`> ${n.text}`);
    if (n.doc) {
      P('>');
      P(`> _Документ, папір \`${n.doc.paper}\`:_`);
      P('>');
      P(n.doc.blocks.map((b) => block(b)).filter(Boolean).join('\n>\n'));
    }
    P();
  }
}

P('## 9. Картотека музею');
P();
P(`> ${C.index.prompt}`);
P();
P('| Номер | Що знаходиться |');
P('|---|---|');
for (const [code, node] of Object.entries(C.index.codes)) P(`| ${code} | \`${node}\` — ${C.nodes.find((n) => n.id === node).title} |`);
P();
P(`Будь-який інший номер: «${C.index.wrongText}» і мінус ${C.scoring.wrongCost} бал.`);
P();

P('## 10. Фінальні запитання');
P();
C.questions.forEach((q, i) => {
  P(`**${i + 1}. ${q.text}** (${q.points} балів)`);
  P();
  for (const o of q.options) P(`- ${o.id === q.answer ? '**' + o.text + '** ← правильно' : o.text}`);
  P();
  P(`Пояснення: ${q.explain}`);
  P();
});

P('## 11. Підказки');
P();
P(`Ціна: ${C.scoring.hintCosts.join(' / ')} балів за перший, другий і третій рівень. Показується перша невиконана віха, де ще є непоказаний рівень.`);
P();
for (const m of C.milestones) {
  P(`**\`${m.id}\`** — виконано, коли: ${m.done ? cond(m.done) : 'ніколи (фінальні підказки)'}.`);
  P();
  m.hints.forEach((t, i) => P(`${i + 1}. ${t}`));
  P();
}

P('## 12. Бали');
P();
P(`- Запитання: ${C.questions.map((q) => `${q.id} ${q.points}`).join(', ')}. Разом 100.`);
P(`- Підказки: −${C.scoring.hintCosts.join(' / −')}.`);
P(`- Хибний номер у картотеці або хибний порядок розет: −${C.scoring.wrongCost}, разом не більше −${C.scoring.wrongMax}.`);
P(`- Кожен аналіз у лабораторії після першого: −${C.scoring.labCost}, разом не більше −${C.scoring.labMax}.`);
P(`- Зірки: ${C.scoring.stars.map((s) => `від ${s.min} — ${s.stars}★ «${s.title}»`).join('; ')}. Якщо «хто» названо хибно, не більше однієї зірки.`);
P(`- Обсяг: ${SIDE.past} — ${C.nodes.filter((n) => n.side === 'past').length} вузлів; ${SIDE.present} — ${C.nodes.filter((n) => n.side === 'present').length} вузлів.`);
P();

P('## 13. Епілог');
P();
P(`**${C.epilogue.title}**`);
P();
for (const t of C.epilogue.paragraphs) { P(`> ${t}`); P('>'); }
P();

const md = readFileSync(mdPath, 'utf8');
const at = md.indexOf(MARK);
if (at < 0) throw new Error('marker not found in docs/CASE.md');
writeFileSync(mdPath, md.slice(0, at) + MARK + '\n\n' + out.join('\n').replace(/\n{3,}/g, '\n\n').trimEnd() + '\n');
console.log('docs/CASE.md updated');
