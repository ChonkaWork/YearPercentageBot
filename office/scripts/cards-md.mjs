// Writes docs/CARDS.md from src/content/cards.json. Run: npm run cards
import { readFileSync, writeFileSync } from 'node:fs';

const data = JSON.parse(readFileSync(new URL('../src/content/cards.json', import.meta.url), 'utf8'));
const DEPT = { sales: 'Продажі', acc: 'Бухгалтерія', mgmt: 'Керівництво', wh: 'Склад', hr: 'HR', rec: 'Рецепція', misc: 'Інші' };
const KW = { taunt: 'Відповідальний за все', shield: 'На лікарняному', toxic: 'Токсичний', overtime: 'Понаднормові', reborn: 'Повернення', cleave: 'Розсилка всім' };
const COPIES = [8, 7, 6, 5, 4];
const KIND = { coin: 'одразу', trick: 'на працівника', event: 'на планірку' };
const cell = (s) => String(s).replace(/\|/g, '/');
const body = (e) => [e.kw.map((k) => `**${KW[k]}**`).join(', '), e.text].filter(Boolean).join('. ').replace(/\.\./g, '.') || '—';

let out = '# «Велика планірка»: картки\n\nЗгенеровано з `src/content/cards.json` командою `npm run cards`. Руками не редагувати.\n';
for (const f of [1, 2, 3, 4, 5]) {
  const list = data.employees.filter((e) => !e.token && e.floor === f);
  out += `\n## Поверх ${f} (${list.length} працівників, по ${COPIES[f - 1]} копій)\n\n| id | Ім'я | Відділ | А/З | Здібність | Золотий | Іконка |\n|---|---|---|---|---|---|---|\n`;
  for (const e of list) out += `| \`${e.id}\` | ${cell(e.name)} | ${DEPT[e.dept]} | ${e.atk}/${e.hp} | ${cell(body(e))} | ${cell(e.textGold || '×2 сили')} | ${cell(e.icon)} |\n`;
}
out += '\n## Жетони (лише на планірці)\n\n| id | Ім\'я | Відділ | А/З | Слова | Іконка |\n|---|---|---|---|---|---|\n';
for (const e of data.employees.filter((x) => x.token)) out += `| \`${e.id}\` | ${e.name} | ${DEPT[e.dept]} | ${e.atk}/${e.hp} | ${e.kw.map((k) => KW[k]).join(', ')} | ${e.icon} |\n`;
out += '\n## Картки колоди\n\n| id | Назва | Ціна | Відділ | Коли діє | Текст | Свої | Іконка |\n|---|---|---|---|---|---|---|---|\n';
for (const c of data.cards) out += `| \`${c.id}\` | ${cell(c.name)} | ${c.cost || 'стартова'} | ${c.dept ? DEPT[c.dept] : '—'} | ${KIND[c.kind]} | ${cell(c.text)} | ${cell(c.allyText || '—')} | ${cell(c.icon)} |\n`;
const byDept = {};
for (const e of data.employees.filter((x) => !x.token)) (byDept[e.dept] ??= []).push(e.name);
out += '\n## Відділи\n\n| Відділ | Працівників | Хто |\n|---|---|---|\n';
for (const [d, names] of Object.entries(byDept)) out += `| ${DEPT[d]} | ${names.length} | ${names.join(', ')} |\n`;
writeFileSync(new URL('../docs/CARDS.md', import.meta.url), out);
console.log(`docs/CARDS.md: ${data.employees.length} employees, ${data.cards.length} cards`);
