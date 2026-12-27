import { describe, expect, it } from 'vitest';
import { CARDS, isCake, RULES as R, TASK_IDS, taskOf } from '../content/cards.ts';
import { rng } from '../shared/rng.ts';
import { ROLES, type GameState, type Intent, type LogEntry, type Seat, type TurnIntent } from '../shared/types.ts';
import { allCards, applyIntent, legalIntents, newGame, resultOf } from './engine.ts';
import { callMax, covered, crewFor, doable, onlyPass, other, previewTurn, tableOf } from './rules.ts';
import { must, scene } from './testkit.ts';
import { viewFor } from './view.ts';

const err = (s: GameState, seat: Seat, i: Intent): string => { const r = applyIntent(R, s, seat, i, 0); return r.ok ? 'ok' : r.error; };
const entry = <K extends LogEntry['k']>(s: GameState, k: K): Extract<LogEntry, { k: K }>[] =>
  s.log.filter((e): e is Extract<LogEntry, { k: K }> => e.k === k);

/** A random whole game; `each` sees every state with the intent that led to the next one. */
function randomGame(seed: number, each?: (before: GameState, seat: Seat, intent: Intent, after: GameState) => void): GameState {
  let s = newGame(R, seed);
  const rnd = rng(seed ^ 77);
  for (let i = 0; s.phase === 'play'; i++) {
    if (i > 400) throw new Error('endless');
    const legal = legalIntents(R, s, s.turn);
    const intent = legal[Math.floor(rnd() * legal.length)];
    const after = must(s, s.turn, intent);
    each?.(s, s.turn, intent, after);
    s = after;
  }
  return s;
}

describe('the start', () => {
  it('lays four cards on the path, three jobs open, and lets the first card of the first turn arrive', () => {
    const s = newGame(R, 5);
    expect(entry(s, 'start')[0].cards).toEqual(s.row.slice(0, R.rowStart));
    expect(s.row.length).toBe(R.rowStart + 1);
    expect(entry(s, 'arrive')).toEqual([{ k: 'arrive', card: s.row[R.rowStart], look: false, seq: 2, seat: s.opener, turn: 1 }]);
    expect(s.deck.length).toBe(64 - R.rowStart - 1);
    expect(s.tasks.length).toBe(3);
    expect(s.pile.length).toBe(17);
    expect(s.flipsLeft).toBe(1);
    expect(s.turn).toBe(s.opener);
    expect(s.turnNo).toBe(1);
  });
  it('is a function of the seed; the seed also flips the coin for the first move', () => {
    expect(newGame(R, 9)).toEqual(newGame(R, 9));
    expect(newGame(R, 9).deck).not.toEqual(newGame(R, 10).deck);
    const openers = Array.from({ length: 60 }, (_, i) => newGame(R, i).opener);
    expect(openers.filter((o) => o === 0).length).toBeGreaterThan(15);
    expect(openers.filter((o) => o === 1).length).toBeGreaterThan(15);
    expect(newGame(R, 9, { first: 1 }).opener).toBe(1);
  });
});

describe('a new card', () => {
  it('arrives by itself at the start of every turn', () => {
    const s = scene({ row: ['p01'], next: ['p15'] });
    const t = must(s, 0, { t: 'call', role: 'r1', task: null });
    expect(t.turn).toBe(1);
    expect(t.row).toEqual(['p15']);
    expect(entry(t, 'arrive')).toEqual([{ k: 'arrive', card: 'p15', look: false, seq: 2, seat: 1, turn: 12 }]);
  });
  it('may be asked for once more per turn, and stays', () => {
    const s = scene({ row: ['p01'], next: ['p15', 'p28'] });
    const t = must(s, 0, { t: 'flip' });
    expect(t.row).toEqual(['p01', 'p15']);
    expect(t.turn).toBe(0);
    expect(t.flipsLeft).toBe(0);
    expect(entry(t, 'arrive')[0].look).toBe(true);
    expect(err(t, 0, { t: 'flip' })).toBe('no_flips');
    const u = must(t, 0, { t: 'call', role: 'r1', task: null });
    expect(u.flipsLeft).toBe(1);
    expect(u.row).toEqual(['p15', 'p28']);
  });
  it('pushes the oldest off a full path, out of the game', () => {
    const row = ['l1', 'p01', 'p02', 'p15', 'p16', 'p28', 'p29', 'p40'];
    const s = must(scene({ row, next: ['p50'] }), 0, { t: 'flip' });
    expect(s.row).toEqual([...row.slice(1), 'p50']);
    expect(s.gone).toEqual(['l1']);
    expect(entry(s, 'leave')[0].cards).toEqual(['l1']);
  });
  it('cannot be asked for when the deck is empty', () => {
    expect(err(scene({ row: ['p01'], deckLeft: 0 }), 0, { t: 'flip' })).toBe('deck_empty');
  });
});

describe('a call', () => {
  it('brings two of a craft at an empty fire, the oldest first', () => {
    const s = scene({ row: ['p03', 'p15', 'p01', 'p02'] });
    const t = must(s, 0, { t: 'call', role: 'r1', task: null });
    expect(t.camps[0].home).toEqual(['p03', 'p01']);
    expect(t.row.slice(0, 2)).toEqual(['p15', 'p02']);
    expect(entry(t, 'call')[0]).toMatchObject({ role: 'r1', cards: ['p03', 'p01'], seat: 0 });
  });
  it('brings one more for everybody of that craft at the fire; other crafts do not count', () => {
    expect(callMax(R, ['p01', 'p02', 'p15'], 'r1')).toBe(4);
    expect(callMax(R, ['p01', 'p02', 'p15'], 'r3')).toBe(2);
    const s = scene({ row: ['p03', 'p04', 'p05', 'p06', 'p07'], mine: ['p01', 'p15'] });
    expect(must(s, 0, { t: 'call', role: 'r1', task: null }).camps[0].home).toEqual(['p01', 'p15', 'p03', 'p04', 'p05']);
  });
  it('needs somebody of that craft on the path', () => {
    const s = scene({ row: ['p01', 'l1'] });
    expect(err(s, 0, { t: 'call', role: 'r2', task: null })).toBe('no_people');
    expect(err(s, 0, { t: 'call', role: 'r9' as never, task: null })).toBe('no_people');
  });
});

describe('a honey cake', () => {
  it('brings over the opponent\'s newest person of the chosen craft and is eaten', () => {
    const s = scene({ row: ['p20', 'l2', 'l1'], mine: ['p01'], theirs: ['p28', 'p40', 'p29', 'p41'], next: ['p60'] });
    const t = must(s, 0, { t: 'lure', role: 'r3', task: null });
    expect(t.camps[0].home).toEqual(['p01', 'p29']);
    expect(t.camps[1].home).toEqual(['p28', 'p40', 'p41']);
    expect(t.row).toEqual(['p20', 'l1', 'p60']);                    // the oldest cake goes
    expect(t.gone).toEqual(['l2']);
    expect(entry(t, 'lure')[0]).toMatchObject({ role: 'r3', card: 'p29', cake: 'l2' });
  });
  it('needs a cake on the path and somebody of that craft over there', () => {
    expect(err(scene({ row: ['p20'], theirs: ['p28'] }), 0, { t: 'lure', role: 'r3', task: null })).toBe('no_cake');
    expect(err(scene({ row: ['l1'], theirs: ['p28'] }), 0, { t: 'lure', role: 'r1', task: null })).toBe('no_target');
  });
  it('may complete a crew at once', () => {
    const s = scene({ row: ['l1'], mine: ['p28', 'p29'], theirs: ['p50'], tasks: ['t03', 't16', 't15'] });
    const t = must(s, 0, { t: 'lure', role: 'r5', task: 't03' });
    expect(t.camps[0]).toEqual({ home: [], score: 3, done: ['t03'] });
    expect(t.row.slice(0, 3)).toEqual(['p28', 'p29', 'p50']);
  });
});

describe('a pass', () => {
  it('is legal only when there is nobody to call and nobody to lure', () => {
    expect(err(scene({ row: ['p01'] }), 0, { t: 'pass', task: null })).toBe('must_act');
    expect(err(scene({ row: ['l1'], theirs: ['p28'] }), 0, { t: 'pass', task: null })).toBe('must_act');
    const s = scene({ row: ['l1'], deckLeft: 0 });
    expect(onlyPass(s, 0)).toBe(true);
    expect(legalIntents(R, s, 0)).toEqual([{ t: 'pass', task: null }]);
    const t = must(s, 0, { t: 'pass', task: null });
    expect(t.turn).toBe(1);
    expect(entry(t, 'pass').length).toBe(1);
    expect(must(t, 1, { t: 'pass', task: null }).phase).toBe('done');
  });
  it('may still do a job', () => {
    const s = scene({ row: [], mine: ['p28', 'p29', 'p50'], tasks: ['t03', 't16', 't15'], deckLeft: 0 });
    expect(must(s, 0, { t: 'pass', task: 't03' }).camps[0].score).toBe(3);
  });
});

describe('a job', () => {
  it('is done in the same move, pays, sends its longest-seated crew back to the end of the path and is replaced', () => {
    const s = scene({ row: ['p40', 'p15', 'p16'], mine: ['p03', 'p28', 'p01', 'p02'], tasks: ['t16', 't10', 't15'], next: ['p60'], nextTask: 't03' });
    const t = must(s, 0, { t: 'call', role: 'r2', task: 't10' });
    expect(t.camps[0]).toEqual({ home: ['p28', 'p02'], score: 5, done: ['t10'] });
    expect(t.row).toEqual(['p40', 'p03', 'p01', 'p15', 'p16', 'p60']);
    expect(t.tasks).toEqual(['t16', 't03', 't15']);
    expect(entry(t, 'task')[0]).toMatchObject({ task: 't10', slot: 1, points: 5, score: 5, crew: ['p03', 'p01', 'p15', 'p16'], seat: 0 });
    expect(entry(t, 'open')[0]).toMatchObject({ task: 't03', slot: 1 });
  });
  it('is one per turn, chosen by the player, and never forced', () => {
    const s = scene({ row: ['p01'], mine: ['p28', 'p29', 'p50', 'p51'], tasks: ['t03', 't08', 't16'] });
    expect(doable(s.tasks, s.camps[0].home)).toEqual(['t08', 't03']);
    const with0 = legalIntents(R, s, 0).filter((i) => i.t === 'call');
    expect(with0).toEqual([{ t: 'call', role: 'r1', task: null }, { t: 'call', role: 'r1', task: 't08' }, { t: 'call', role: 'r1', task: 't03' }]);
    expect(must(s, 0, { t: 'call', role: 'r1', task: null }).camps[0].score).toBe(0);
  });
  it('needs to be open and to have its whole crew at the fire after the call', () => {
    const s = scene({ row: ['p01'], mine: ['p28', 'p29'], tasks: ['t03', 't08', 't16'] });
    expect(err(s, 0, { t: 'call', role: 'r1', task: 't03' })).toBe('no_crew');
    expect(err(s, 0, { t: 'call', role: 'r1', task: 't04' })).toBe('no_task');
    expect(err(s, 0, { t: 'call', role: 'r1', task: 'x' })).toBe('no_task');
  });
  it('leaves an empty slot when the pile has run out', () => {
    const done = TASK_IDS.filter((t) => !['t03', 't16'].includes(t));
    const s = scene({ row: ['p50'], mine: ['p28', 'p29'], tasks: ['t03', null, 't16'], done: [done, []] });
    const t = must(s, 0, { t: 'call', role: 'r5', task: 't03' });
    expect(t.tasks).toEqual([null, null, 't16']);
    expect(entry(t, 'open').length).toBe(0);
  });
  it('covered and crewFor count the crew for the pips', () => {
    expect(covered(['p01', 'p02', 'p03', 'p28'], taskOf('t10'))).toEqual({ r1: 2, r2: 0, r3: 0, r4: 0, r5: 0 });
    expect(crewFor(['p01', 'p15'], taskOf('t10'))).toBeNull();
    expect(crewFor(['p15', 'p01', 'p02', 'p03', 'p16'], taskOf('t10'))).toEqual(['p15', 'p01', 'p02', 'p16']);
  });
});

describe('the limits', () => {
  const nine = ['p15', 'p16', 'p28', 'p29', 'p40', 'p41', 'p50', 'p01', 'p02'];
  it('the longest-seated of a fire over ten walk back to the path', () => {
    const s = scene({ row: ['p03', 'p04', 'p51'], mine: nine, next: ['p60'] });
    const t = must(s, 0, { t: 'call', role: 'r1', task: null });
    expect(t.camps[0].home).toEqual([...nine.slice(1), 'p03', 'p04']);
    expect(t.row).toEqual(['p51', 'p15', 'p60']);
    expect(entry(t, 'back')[0].cards).toEqual(['p15']);
  });
  it('a job comes first, so its crew makes room', () => {
    const s = scene({ row: ['p03', 'p04', 'p51'], mine: nine, tasks: ['t11', 't16', 't15'] });
    const t = must(s, 0, { t: 'call', role: 'r1', task: 't11' });
    expect(entry(t, 'back').length).toBe(0);
    expect(t.camps[0].home.length).toBe(6);
  });
  it('a crew that walks back pushes the oldest off a full path', () => {
    const row = ['p40', 'p41', 'l1', 'p51', 'p52', 'p53', 'p54', 'p01'];
    const s = scene({ row, mine: ['p02', 'p15'], tasks: ['t01', 't16', 't15'], next: ['p60'] });
    const t = must(s, 0, { t: 'call', role: 'r1', task: 't01' });
    // 7 stay, 3 come back: ten, so two leave; then the next card arrives and one more leaves
    expect(entry(t, 'leave').map((e) => e.cards)).toEqual([['p40', 'p41'], ['l1']]);
    expect(t.row).toEqual(['p51', 'p52', 'p53', 'p54', 'p02', 'p15', 'p01', 'p60']);
    expect(t.gone).toEqual(['p40', 'p41', 'l1']);
  });
});

describe('the end', () => {
  it('the first mover sees the last card: the other one still gets a turn, without a new card', () => {
    let s = scene({ row: ['p01', 'p15'], next: ['p28'], deckLeft: 1, turn: 1 });
    s = must(s, 1, { t: 'call', role: 'r1', task: null });
    expect(s.lastRound).toBe(true);
    expect(entry(s, 'last').length).toBe(1);
    expect(s.phase).toBe('play');
    s = must(s, 0, { t: 'call', role: 'r2', task: null });
    expect(s.phase).toBe('play');
    expect(s.row).toEqual(['p28']);
    s = must(s, 1, { t: 'call', role: 'r3', task: null }, 65000);
    expect(s.phase).toBe('done');
    expect(s.finishedAt).toBe(65000);
    expect(s.turnNo % 2).toBe(0);
  });
  it('the second mover sees the last card: the game ends with their turn', () => {
    let s = scene({ row: ['p01', 'p15'], next: ['p28'], deckLeft: 1, turn: 0 });
    s = must(s, 0, { t: 'call', role: 'r1', task: null });
    expect(s.lastRound).toBe(true);
    expect(must(s, 1, { t: 'call', role: 'r2', task: null }).phase).toBe('done');
  });
  it('an extra look can end the deck too', () => {
    const s = must(scene({ row: ['p01'], next: ['p28'], deckLeft: 1 }), 0, { t: 'flip' });
    expect(s.lastRound).toBe(true);
    expect(s.phase).toBe('play');
  });
  it('refuses everything but «again» when it is over', () => {
    const s = randomGame(3);
    expect(err(s, 0, { t: 'flip' })).toBe('bad_phase');
    expect(err(s, 1, { t: 'pass', task: null })).toBe('bad_phase');
    expect(err(s, 0, { t: 'dance' } as never)).toBe('unknown');
    expect(legalIntents(R, s, 0)).toEqual([]);
    expect(err(newGame(R, 1), 0, { t: 'again', on: true })).toBe('bad_phase');
  });
  it('more points win; then more people at the fire; then the second mover', () => {
    const end = (mine: string[], theirs: string[], done: [string[], string[]], opener: Seat = 0): GameState =>
      ({ ...scene({ row: [], mine, theirs, done, deckLeft: 0, opener, turn: other(opener) }), phase: 'done', finishedAt: 60000 });
    const by = (s: GameState): [Seat, string] => { const r = resultOf(R, s); return [r.winner, r.decidedBy]; };
    expect(by(end(['p01'], [], [['t16'], ['t01', 't02']]))).toEqual([0, 'points']);
    expect(by(end(['p01'], ['p15', 'p16'], [['t01'], ['t02']]))).toEqual([1, 'people']);
    expect(by(end(['p01'], ['p15'], [['t01'], ['t02']], 0))).toEqual([1, 'second']);
    expect(by(end(['p01'], ['p15'], [['t01'], ['t02']], 1))).toEqual([0, 'second']);
    expect(resultOf(R, end([], [], [['t16', 't15', 't14'], []])).titles).toEqual([2, 0]);
    expect(resultOf(R, end([], [], [['t16'], []])).minutes).toBe(1);
  });
  it('a rematch needs both, deals anew and lets the loser move first', () => {
    const s = randomGame(4);
    const a = must(s, 0, { t: 'again', on: true });
    expect(a.phase).toBe('done');
    expect(must(a, 0, { t: 'again', on: false }).again).toEqual([false, false]);
    const n = must(a, 1, { t: 'again', on: true }, 99);
    expect(n.phase).toBe('play');
    expect(n.game).toBe(1);
    expect(n.startedAt).toBe(99);
    expect(n.opener).toBe(other(resultOf(R, s).winner));
    expect(n.deck).not.toEqual(newGame(R, s.seed).deck);
    expect(n.camps[0]).toEqual({ home: [], score: 0, done: [] });
  });
});

describe('turn order', () => {
  it('only the player to move may move', () => {
    const s = newGame(R, 2);
    const no = other(s.turn);
    for (const i of legalIntents(R, s, s.turn)) expect(err(s, no, i)).toBe('not_your_turn');
    expect(legalIntents(R, s, no)).toEqual([]);
  });
});

describe('the preview', () => {
  it('names the jobs that become possible and what the opponent could do next', () => {
    // I call the cooks. The boat people I leave would finish «Нове вітрило» for the opponent, who holds two weavers.
    const s = scene({ row: ['p28', 'p01', 'p29', 'p02'], mine: ['p50'], theirs: ['p15', 'p16'], tasks: ['t03', 't10', 't16'] });
    const p = previewTurn(R, tableOf(s), 0, { t: 'call', role: 'r3', task: null });
    if (!p.ok) throw new Error(p.error);
    expect(p.preview.come).toEqual(['p28', 'p29']);
    expect(p.preview.possible).toEqual(['t03']);
    expect(p.preview.threats).toEqual([{ task: 't10', points: 5, via: 'call', role: 'r1' }]);
    // with the job done, its crew stands on the path
    const q = previewTurn(R, tableOf(s), 0, { t: 'call', role: 'r3', task: 't03' });
    if (!q.ok) throw new Error(q.error);
    expect(q.preview.row).toEqual(['p01', 'p02', 'p50', 'p28', 'p29']);
    expect(q.preview.threats.map((t) => t.task)).toEqual(['t10']);
  });
  it('threats: ready, by a cake, and nobody who will be pushed off a full path before the opponent moves', () => {
    const s = scene({ row: ['p40', 'l1'], mine: ['p50'], theirs: ['p28', 'p29', 'p51', 'p52'], tasks: ['t08', 't05', 't16'] });
    const p = previewTurn(R, tableOf(s), 0, { t: 'call', role: 'r4', task: null });
    if (!p.ok) throw new Error(p.error);
    expect(p.preview.threats).toEqual([{ task: 't08', points: 5, via: 'ready', role: null }]);
    const c = scene({ row: ['p40', 'l1', 'p01'], theirs: ['p51', 'p52'], tasks: ['t05', 't15', 't16'] });
    const q = previewTurn(R, tableOf(c), 0, { t: 'call', role: 'r1', task: null });
    expect(q.ok && q.preview.threats).toEqual([{ task: 't05', points: 3, via: 'lure', role: 'r1' }]);
    // p01 is the oldest of nine: after my call eight stand there, so the next arrival pushes p01 out before the opponent can call it
    const full = scene({ row: ['p01', 'p15', 'p16', 'p17', 'p18', 'p40', 'p41', 'l1'], mine: ['p50', 'p53', 'p54', 'p55', 'p56', 'p57', 'p58', 'p59', 'p60', 'p28'],
      theirs: ['p51', 'p52'], tasks: ['t05', 't15', 't16'] });
    const w = previewTurn(R, tableOf(full), 0, { t: 'call', role: 'r4', task: null });
    expect(w.ok && w.preview.row).toEqual(['p01', 'p15', 'p16', 'p17', 'p18', 'l1', 'p50', 'p53']);
    expect(w.ok && w.preview.threats).toEqual([]);
  });
  it('shows no threats when nobody moves after me', () => {
    const s = scene({ row: ['p40', 'p41'], theirs: ['p28', 'p29', 'p51'], tasks: ['t03', 't15', 't16'], deckLeft: 0, turn: 0, opener: 1 });
    const p = previewTurn(R, tableOf(s), 0, { t: 'call', role: 'r4', task: null });
    expect(p.ok && p.preview.threats).toEqual([]);
  });
  it('equals what the engine does, from the view of either seat, over 300 random games', () => {
    let turns = 0; let jobs = 0; let backs = 0; let lures = 0; let threats = 0; let kept = 0;
    for (let seed = 1; seed <= 300; seed++) {
      let foreseen: { task: string; seat: Seat }[] = [];
      randomGame(seed, (before, seat, intent, after) => {
        // what was announced as the opponent's options is really legal for them when their turn begins (a look may then push it away)
        for (const f of foreseen) {
          kept += 1;
          expect(f.seat).toBe(seat);
          expect(legalIntents(R, before, seat).some((i) => 'task' in i && i.task === f.task), `seed ${seed}: ${f.task}`).toBe(true);
        }
        foreseen = [];
        if (intent.t === 'flip') return;
        const views = [0, 1].map((v) => previewTurn(R, viewFor(R, before, v as Seat), seat, intent as TurnIntent));
        expect(views[0]).toEqual(views[1]);
        const out = views[0];
        if (!out.ok) throw new Error(out.error);
        const p = out.preview;
        turns += 1; if (p.task) jobs += 1; if (p.back.length) backs += 1; if (p.cake) lures += 1; threats += p.threats.length;
        expect(after.camps[seat].home).toEqual(p.mine);
        expect(after.camps[other(seat)].home).toEqual(p.theirs);
        expect(after.camps[seat].score - before.camps[seat].score).toBe(p.points);
        const arrived = after.phase === 'play' && before.deck.length > 0 ? 1 : 0;
        const expectRow = arrived ? [...p.row, after.row[after.row.length - 1]].slice(-R.rowMax) : p.row;
        expect(after.row).toEqual(expectRow);
        const added = after.log.filter((e) => e.seq > before.seq);
        const first = added[0];
        if (first.k === 'call') expect(first.cards).toEqual(p.come);
        else if (first.k === 'lure') expect([first.card, first.cake]).toEqual([p.come[0], p.cake]);
        else expect(first.k).toBe('pass');
        const t = added.find((e) => e.k === 'task');
        expect(t ? (t as { crew: string[] }).crew : []).toEqual(p.crew);
        const b = added.find((e) => e.k === 'back');
        expect(b ? (b as { cards: string[] }).cards : []).toEqual(p.back);
        const l = added.find((e) => e.k === 'leave' && e.turn === before.turnNo);
        expect(l ? (l as { cards: string[] }).cards : []).toEqual(p.leave);
        foreseen = after.phase === 'play' ? p.threats.map((x) => ({ task: x.task, seat: other(seat) })) : [];
      });
    }
    expect(turns).toBeGreaterThan(8000);
    for (const n of [jobs, backs, lures, threats, kept]) expect(n).toBeGreaterThan(100);
  });
});

describe('whole games', () => {
  it('always end, with equal turns, and never lose a card or a job', () => {
    for (let seed = 1; seed <= 300; seed++) {
      const s = randomGame(seed, (before, _seat, _intent, after) => {
        expect(allCards(after).sort()).toEqual([...CARDS].sort());
        expect(after.row.length).toBeLessThanOrEqual(R.rowMax);
        for (const c of after.camps) {
          expect(c.home.length).toBeLessThanOrEqual(R.homeMax);
          expect(c.home.some(isCake)).toBe(false);
          expect(c.score).toBe(c.done.reduce((n, t) => n + taskOf(t).points, 0));
        }
        const jobs = [...after.pile, ...after.tasks.filter((t) => t !== null), ...after.camps[0].done, ...after.camps[1].done];
        expect(jobs.sort()).toEqual([...TASK_IDS].sort());
        expect(after.seq).toBeGreaterThan(before.seq);
      });
      expect(s.turnNo % 2).toBe(0);
      expect(s.deck.length).toBe(0);
      expect(s.log.length).toBeLessThanOrEqual(R.logKeep);
    }
  });
  it('an intent never changes the state it was applied to', () => {
    randomGame(8, (before, seat, intent) => {
      const copy = JSON.stringify(before);
      applyIntent(R, before, seat, intent, 0);
      expect(JSON.stringify(before)).toBe(copy);
    });
  });
});

describe('the view', () => {
  it('hides the seed, the generator, the deck and the job pile, and is the same for both apart from «you»', () => {
    let s = newGame(R, 12345);
    const rnd = rng(1);
    while (s.phase === 'play') {
      const a = viewFor(R, s, 0); const b = viewFor(R, s, 1);
      for (const v of [a, b]) {
        for (const k of ['seed', 'rs', 'pile']) expect(k in v).toBe(false);
        expect(Array.isArray(v.deck)).toBe(false);
        const text = JSON.stringify(v);
        for (const c of s.deck) expect(text).not.toContain(`"${c}"`);
        for (const t of s.pile) expect(text).not.toContain(`"${t}"`);
      }
      expect({ ...a, you: 1, yourTurn: b.yourTurn }).toEqual(b);
      expect(a.yourTurn).toBe(s.turn === 0);
      // two states that differ only in the hidden order look the same
      expect(viewFor(R, { ...s, seed: 1, rs: 2, deck: s.deck.slice().reverse(), pile: s.pile.slice().reverse() }, 0)).toEqual(a);
      expect(ROLES.reduce((n, r) => n + a.deck.people[r], 0) + a.deck.cakes).toBe(a.deckLeft);
      const legal = legalIntents(R, s, s.turn);
      expect(legalIntents(R, viewFor(R, s, s.turn), s.turn)).toEqual(legal);
      s = must(s, s.turn, legal[Math.floor(rnd() * legal.length)]);
    }
    expect(viewFor(R, s, 0).result).toEqual(resultOf(R, s));
  });
  it('carries what the sun bar needs', () => {
    const v = viewFor(R, newGame(R, 1), 0);
    expect(v.deckTotal).toBe(64 - R.rowStart);
    expect(v.deckLeft).toBe(v.deckTotal - 1);
  });
});
