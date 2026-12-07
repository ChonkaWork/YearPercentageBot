// The hint checker and the balance sim (docs/BALANCE.md). `npm run sim` prints a markdown report;
// `npm run sim -- --write` also writes it to docs/balance-report.md. `--games N`, `--deals N` change the sample.
import { writeFileSync } from 'node:fs';
import { chooseDream } from '../src/ai/ghostBot.ts';
import { choosePick, READERS, type Reader } from '../src/ai/mediumBot.ts';
import { MANNER_IDS, MOTIF_IDS, PALETTE_IDS, RULES } from '../src/content/features.ts';
import { dealArtHand, dealHand, dealSpread } from '../src/engine/deal.ts';
import { ART_TAGS } from '../src/engine/art.ts';
import { applyIntent, newGame, resultOf } from '../src/engine/engine.ts';
import { handQuality, parts, score, type Fragments } from '../src/engine/match.ts';
import { viewFor } from '../src/engine/view.ts';
import { rng } from '../src/shared/rng.ts';
import type { BotLevel, Deck, Rules, Seat } from '../src/shared/types.ts';

const arg = (name: string, def: number) => { const i = process.argv.indexOf('--' + name); return i > 0 ? Number(process.argv[i + 1]) : def; };
const GAMES = arg('games', 3000); const DEALS = arg('deals', 20000);
const out: string[] = [];
const say = (s = '') => { out.push(s); };
const pct = (x: number) => (100 * x).toFixed(1) + '%';
const f2 = (x: number) => x.toFixed(2);

// ---------- 1. the feature space: can every memory be hinted at? ----------
function coverage() {
  const rnd = rng(11);
  const all: Fragments[] = [];
  for (const motif of MOTIF_IDS) for (const palette of PALETTE_IDS) for (const manner of MANNER_IDS) all.push({ motif, palette, manner });
  let minTwo = Infinity; let sumTwo = 0; let minStrong = Infinity; let sumStrong = 0; let n = 0;
  for (let i = 0; i < 500; i++) {
    for (const card of dealSpread(RULES, rnd)) {
      let two = 0; let strong = 0;
      for (const v of all) {
        const p = parts(v, card);
        const hits = [p.motif, p.palette, p.manner].filter((x) => x >= 0.45).length;
        if (hits >= 2) two++;
        if (score(v, card) >= 1.5) strong++;
      }
      minTwo = Math.min(minTwo, two); sumTwo += two; minStrong = Math.min(minStrong, strong); sumStrong += strong; n++;
    }
  }
  say('## 1. The feature space');
  say();
  say(`${MOTIF_IDS.length} motifs x ${PALETTE_IDS.length} palettes x ${MANNER_IDS.length} manners = **${all.length} different dreams** (before the brush seed). ${n} random memory cards checked against all of them:`);
  say();
  say('| a dream that... | fewest per card | mean per card |');
  say('|---|---|---|');
  say(`| shares at least two clearly visible features with the card (likeness >= 0.45 in two of: thing, colour, manner) | ${minTwo} | ${(sumTwo / n).toFixed(0)} |`);
  say(`| is a strong hint for the card (score >= 1.5 of 2.5) | ${minStrong} | ${(sumStrong / n).toFixed(0)} |`);
  say();
}

// ---------- 2. the deal: what does the ghost hold? ----------
function dealStats(rules: Rules, label: string) {
  const rnd = rng(23);
  let good1 = 0; let good2 = 0; let trivial = 0; let hopeless = 0; let wrong = 0; let exact3 = 0; let sumGood = 0; let sumBest = 0;
  const hist = new Array(8).fill(0);
  for (let i = 0; i < DEALS; i++) {
    const cards = dealSpread(rules, rnd);
    const t = Math.floor(rnd() * cards.length);
    const target = cards[t]; const others = cards.filter((_, k) => k !== t);
    const hand = dealHand(rules, rnd, target, others);
    const q = handQuality(hand, target, others, RULES.goodMargin);
    if (q.good >= 1) good1++;
    if (q.good >= 2) good2++;
    if (q.best > RULES.trivialMargin) trivial++;
    if (q.best < RULES.goodMargin) hopeless++;
    if (q.best <= 0) wrong++;
    if (hand.motifs.includes(target.main) && hand.palettes.includes(target.palette) && hand.manners.includes(target.manner)) exact3++;
    sumGood += q.good; sumBest += q.best;
    hist[Math.max(0, Math.min(7, Math.floor((q.best + 0.25) / 0.25)))]++;
  }
  return { label, good1: good1 / DEALS, good2: good2 / DEALS, trivial: trivial / DEALS, hopeless: hopeless / DEALS, wrong: wrong / DEALS, exact3: exact3 / DEALS,
    meanGood: sumGood / DEALS, meanBest: sumBest / DEALS, hist: hist.map((h) => h / DEALS) };
}

function deals() {
  const plain = dealStats({ ...RULES, dealTries: 1 }, 'plain random hand');
  const tuned = dealStats(RULES, `tuned hand (up to ${RULES.dealTries} tries)`);
  say('## 2. The deal');
  say();
  say(`A hand is ${RULES.handMotifs} things + ${RULES.handPalettes} colours + ${RULES.handManners} manners = ${RULES.handMotifs * RULES.handPalettes * RULES.handManners} possible dreams. `
    + `The **margin** of a dream = its score for the target minus its best score for any other card on the table. `
    + `A dream is **good** at margin >= ${RULES.goodMargin}; a hand is **trivial** if its best dream has margin > ${RULES.trivialMargin}. ${DEALS} deals each:`);
  say();
  say('| | ' + [plain, tuned].map((d) => d.label).join(' | ') + ' |');
  say('|---|---|---|');
  const row = (name: string, f: (d: typeof plain) => string) => say(`| ${name} | ${f(plain)} | ${f(tuned)} |`);
  row('hands with at least one good dream', (d) => pct(d.good1));
  row('hands with at least two good dreams', (d) => pct(d.good2));
  row('good dreams per hand (of 36), mean', (d) => f2(d.meanGood));
  row('best margin, mean', (d) => f2(d.meanBest));
  row('hopeless hands (best margin < ' + RULES.goodMargin + ')', (d) => pct(d.hopeless));
  row('hands whose best dream points at another card (margin <= 0)', (d) => pct(d.wrong));
  row('trivial hands (best margin > ' + RULES.trivialMargin + ')', (d) => pct(d.trivial));
  row('hands holding the exact thing + colour + manner of the target', (d) => pct(d.exact3));
  say();
  say('Best margin of the hand, distribution:');
  say();
  const names = ['< 0', '0-0.25', '0.25-0.5', '0.5-0.75', '0.75-1', '1-1.25', '1.25-1.5', '>= 1.5'];
  say('| best margin | ' + names.join(' | ') + ' |');
  say('|---|' + names.map(() => '---').join('|') + '|');
  for (const d of [plain, tuned]) say(`| ${d.label} | ` + d.hist.map(pct).join(' | ') + ' |');
  say();
}

// ---------- 3. whole games ----------
interface GameStat { win: number; stars: number[]; dreams: number; first: number; found: number; perMemory: number }
function play(rules: Rules, level: BotLevel, reader: Reader, n: number, seed0: number, deck: Deck = 'compose'): GameStat {
  const st: GameStat = { win: 0, stars: [0, 0, 0, 0], dreams: 0, first: 0, found: 0, perMemory: 0 };
  const rnd = rng(seed0);
  let memories = 0;
  for (let g = 0; g < n; g++) {
    let s = newGame(rules, seed0 * 7919 + g, { now: 0, deck });
    while (s.phase !== 'done') {
      const seat: Seat = s.phase === 'dream' ? s.ghost : ((1 - s.ghost) as Seat);
      const view = viewFor(rules, s, seat);
      const intent = s.phase === 'dream' ? chooseDream(view, level, rnd) : choosePick(view, reader, rnd);
      const res = applyIntent(rules, s, seat, intent, 0);
      if (!res.ok) throw new Error('sim: ' + res.error);
      s = res.state;
    }
    const r = resultOf(rules, s)!;
    if (r.outcome === 'won') st.win++;
    st.stars[r.stars]++; st.dreams += r.visions; st.first += r.firstTry; st.found += r.found;
    for (const x of r.rounds) if (x.found) { st.perMemory += x.visions; memories++; }
  }
  st.perMemory /= Math.max(1, memories);
  return st;
}

function games() {
  say('## 3. Whole games');
  say();
  say(`The ghost is the solo bot (\`kind\` = the clearest dream it holds, \`sly\` = one of its three clearest). The medium is a model of a person: `
    + `it adds up the likeness of every dream to every card, notices a non-exact likeness only with probability \`notice\`, and adds noise. ${GAMES} games per cell, candle ${RULES.candle}, ${RULES.memories} memories, ${RULES.spread} cards.`);
  say();
  say('| ghost | medium | wins | 3 stars | 2 | 1 | lost | memories found | dreams per found memory | found with the first dream | dreams per game |');
  say('|---|---|---|---|---|---|---|---|---|---|---|');
  const cell = (rules: Rules, level: BotLevel, name: keyof typeof READERS, tag = '') => {
    const s = play(rules, level, READERS[name], GAMES, 5);
    say(`| ${level}${tag} | ${name} (notice ${READERS[name].notice}, noise ${READERS[name].noise}) | ${pct(s.win / GAMES)} | ${pct(s.stars[3] / GAMES)} | ${pct(s.stars[2] / GAMES)} | ${pct(s.stars[1] / GAMES)} | ${pct(s.stars[0] / GAMES)} | ${f2(s.found / GAMES)} | ${f2(s.perMemory)} | ${pct(s.first / GAMES / rules.memories)} | ${f2(s.dreams / GAMES)} |`);
  };
  for (const level of ['kind', 'sly'] as BotLevel[]) for (const name of ['sharp', 'usual', 'dreamy', 'blind'] as const) cell(RULES, level, name);
  say();
  say('The same with a plain random hand (no tuning), to show what the dealer is for:');
  say();
  say('| ghost | medium | wins | 3 stars | 2 | 1 | lost | memories found | dreams per found memory | found with the first dream | dreams per game |');
  say('|---|---|---|---|---|---|---|---|---|---|---|');
  for (const name of ['sharp', 'usual', 'dreamy'] as const) cell({ ...RULES, dealTries: 1 }, 'kind', name, ', random hand');
  say();
  say('The length of the candle (ghost `kind` / medium `usual`, and ghost `sly` / medium `dreamy`):');
  say();
  say('| candle | wins, kind + usual | 3 stars | wins, sly + dreamy | wins, kind + blind |');
  say('|---|---|---|---|---|');
  for (const candle of [8, 9, 10, 11, 12]) {
    const rules = { ...RULES, candle };
    const a = play(rules, 'kind', READERS.usual, GAMES, 5); const b = play(rules, 'sly', READERS.dreamy, GAMES, 5); const c = play(rules, 'kind', READERS.blind, GAMES, 5);
    say(`| ${candle}${candle === RULES.candle ? ' (shipped)' : ''} | ${pct(a.win / GAMES)} | ${pct(a.stars[3] / GAMES)} | ${pct(b.win / GAMES)} | ${pct(c.win / GAMES)} |`);
  }
  say();
}

// ---------- 4. the art deck («Гравюри») ----------
function artDeals() {
  const rnd = rng(31);
  const run = (tries: number) => {
    const rules = { ...RULES, artTries: tries };
    let good1 = 0; let good2 = 0; let trivial = 0; let hopeless = 0; let wrong = 0; let sumGood = 0; let sumBest = 0;
    const hist = new Array(8).fill(0);
    for (let i = 0; i < DEALS; i++) {
      const cards = dealSpread(rules, rnd);
      const t = Math.floor(rnd() * cards.length);
      const target = cards[t]; const others = cards.filter((_, k) => k !== t);
      const hand = dealArtHand(rules, rnd, target, others);
      const q = handQuality(hand, target, others, RULES.goodMargin);
      if (q.good >= 1) good1++;
      if (q.good >= 2) good2++;
      if (q.best > RULES.trivialMargin) trivial++;
      if (q.best < RULES.goodMargin) hopeless++;
      if (q.best <= 0) wrong++;
      sumGood += q.good; sumBest += q.best;
      hist[Math.max(0, Math.min(7, Math.floor((q.best + 0.25) / 0.25)))]++;
    }
    return { good1: good1 / DEALS, good2: good2 / DEALS, trivial: trivial / DEALS, hopeless: hopeless / DEALS, wrong: wrong / DEALS, meanGood: sumGood / DEALS, meanBest: sumBest / DEALS, hist: hist.map((h) => h / DEALS) };
  };
  const plain = run(1); const tuned = run(RULES.artTries);
  const motifCount = new Map<string, number>();
  for (const t of ART_TAGS) for (const m of t.motifs) motifCount.set(m, (motifCount.get(m) ?? 0) + 1);
  const mannerCount = new Map<string, number>();
  for (const t of ART_TAGS) mannerCount.set(t.manner, (mannerCount.get(t.manner) ?? 0) + 1);
  say('## 4. The art deck («Гравюри»)');
  say();
  say(`${ART_TAGS.length} engravings, each with 1-3 motifs and one manner (\`src/content/engravings.json\`). In the game an engraving gets a tint from the ghost's palettes, so a dream has the same three features as before: the best of its motifs, the tint, the manner. `
    + `Hand: ${RULES.handArt} engravings + ${RULES.handPalettes} tints = ${RULES.handArt * RULES.handPalettes} possible dreams. Motifs on the deck: ${[...motifCount.entries()].sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(', ')}. Manners: ${[...mannerCount.entries()].sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(', ')}.`);
  say();
  say(`The dealer is the same idea as in section 3 (the band ${RULES.goodMargin}..${RULES.trivialMargin}, at least ${RULES.goodCount} good dreams); it samples up to ${RULES.artTries} hands, most of them built around one engraving that has something to say about the target. ${DEALS} deals each:`);
  say();
  say(`| | plain random hand | the dealer (up to ${RULES.artTries} samples) |`);
  say('|---|---|---|');
  const row = (name: string, f: (d: typeof plain) => string) => say(`| ${name} | ${f(plain)} | ${f(tuned)} |`);
  row('hands with at least one good dream', (d) => pct(d.good1));
  row('hands with at least two good dreams', (d) => pct(d.good2));
  row(`good dreams per hand (of ${RULES.handArt * RULES.handPalettes}), mean`, (d) => f2(d.meanGood));
  row('best margin, mean', (d) => f2(d.meanBest));
  row('hopeless hands (best margin < ' + RULES.goodMargin + ')', (d) => pct(d.hopeless));
  row('hands whose best dream points at another card (margin <= 0)', (d) => pct(d.wrong));
  row('trivial hands (best margin > ' + RULES.trivialMargin + ')', (d) => pct(d.trivial));
  say();
  const names = ['< 0', '0-0.25', '0.25-0.5', '0.5-0.75', '0.75-1', '1-1.25', '1.25-1.5', '>= 1.5'];
  say('| best margin | ' + names.join(' | ') + ' |');
  say('|---|' + names.map(() => '---').join('|') + '|');
  say('| plain random | ' + plain.hist.map(pct).join(' | ') + ' |');
  say('| the dealer | ' + tuned.hist.map(pct).join(' | ') + ' |');
  say();
  say('Whole games with the art deck (same bots and readers as in section 3):');
  say();
  say('| ghost | medium | wins | 3 stars | 2 | 1 | lost | memories found | dreams per found memory | found with the first dream | dreams per game |');
  say('|---|---|---|---|---|---|---|---|---|---|---|');
  const cell = (rules: Rules, level: BotLevel, name: keyof typeof READERS, tag = '') => {
    const s = play(rules, level, READERS[name], GAMES, 5, 'art');
    say(`| ${level}${tag} | ${name} | ${pct(s.win / GAMES)} | ${pct(s.stars[3] / GAMES)} | ${pct(s.stars[2] / GAMES)} | ${pct(s.stars[1] / GAMES)} | ${pct(s.stars[0] / GAMES)} | ${f2(s.found / GAMES)} | ${f2(s.perMemory)} | ${pct(s.first / GAMES / rules.memories)} | ${f2(s.dreams / GAMES)} |`);
  };
  for (const level of ['kind', 'sly'] as BotLevel[]) for (const name of ['sharp', 'usual', 'dreamy', 'blind'] as const) cell(RULES, level, name);
  say();
  say('The same with a plain random art hand (no tuning):');
  say();
  say('| ghost | medium | wins | 3 stars | 2 | 1 | lost | memories found | dreams per found memory | found with the first dream | dreams per game |');
  say('|---|---|---|---|---|---|---|---|---|---|---|');
  for (const name of ['sharp', 'usual', 'dreamy'] as const) cell({ ...RULES, artTries: 1 }, 'kind', name, ', random hand');
  say();
}

say('# Balance report (generated by `npm run sim -- --write`)');
say();
coverage(); deals(); games(); artDeals();
const text = out.join('\n') + '\n';
process.stdout.write(text);
if (process.argv.includes('--write')) writeFileSync(new URL('../docs/balance-report.md', import.meta.url), text);
