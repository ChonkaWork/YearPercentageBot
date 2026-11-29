import { describe, expect, it } from 'vitest';
import type { Game2State } from '../shared/types2';
import { applyIntent2, newGame2, redactFor2 } from './game';
import { legalActions2, legalSpecials2 } from './legal';
import { decodeGame2, encodeGame2 } from './serialize';
import { randomRound2 } from './testkit';

function finished(seed: number): Game2State {
  let g = newGame2({ seed });
  for (let r = 1; r <= 7; r++) {
    for (const seat of [0, 1] as const) {
      for (const i of randomRound2(g, seat)) {
        const res = applyIntent2(g, seat, i);
        if (res.ok) g = res.state;
      }
    }
  }
  for (const seat of [0, 1] as const) {
    const res = applyIntent2(g, seat, { t: 'ready' });
    if (res.ok) g = res.state;
  }
  return g;
}
const mutate = (g: Game2State, f: (o: any) => void): string => {
  const o = JSON.parse(encodeGame2(g));
  f(o);
  return JSON.stringify(o);
};

describe('encodeGame2 and decodeGame2', () => {
  it('round-trips a fresh game, a mid-round state, a redacted view and a finished game', () => {
    let g = newGame2({ seed: 31 });
    expect(decodeGame2(encodeGame2(g))).toEqual(g);
    const a = legalActions2(g, 0, 0)[0];
    const r = applyIntent2(g, 0, { t: 'act', action: a });
    if (!r.ok) throw new Error('setup');
    g = r.state;
    const sp = legalSpecials2(g, 0)[0];
    const r2 = applyIntent2(g, 0, { t: 'act', action: sp });
    if (!r2.ok) throw new Error('setup');
    g = r2.state;
    expect(decodeGame2(encodeGame2(g))).toEqual(g);
    expect(decodeGame2(encodeGame2(redactFor2(g, 1)))).toEqual(redactFor2(g, 1));
    const done = finished(32);
    expect(done.phase).toBe('over');
    expect(decodeGame2(encodeGame2(done))).toEqual(done);
  });
  it('round-trips the sealed phase', () => {
    let g = newGame2({ seed: 33 });
    for (let r = 1; r <= 7; r++) for (const seat of [0, 1] as const) for (const i of randomRound2(g, seat)) {
      const res = applyIntent2(g, seat, i);
      if (res.ok) g = res.state;
    }
    expect(g.phase).toBe('sealed');
    const one = applyIntent2(g, 0, { t: 'ready' });
    if (!one.ok) throw new Error('setup');
    expect(decodeGame2(encodeGame2(one.state))).toEqual(one.state);
  });
  it('rejects non-JSON and the wrong shape', () => {
    for (const t of ['', 'x', '{', 'null', '[]', '5', '"a"', '{}', '{"v":1}']) expect(decodeGame2(t)).toBeNull();
  });
  const g = finished(34);
  const mid = (() => {
    const s = newGame2({ seed: 35 });
    const r = applyIntent2(s, 0, { t: 'act', action: legalActions2(s, 0, 0)[0] });
    return r.ok ? r.state : s;
  })();
  const bad: [string, (o: any) => void, Game2State?][] = [
    ['wrong version', (o) => { o.v = 1; }],
    ['wrong rules', (o) => { o.rules = 'pax'; }],
    ['seed not an integer', (o) => { o.seed = 1.5; }],
    ['round 0', (o) => { o.round = 0; }],
    ['round 8', (o) => { o.round = 8; }],
    ['unknown phase', (o) => { o.phase = 'x'; }],
    ['eleven exits', (o) => { o.layout.exits.pop(); }],
    ['an old ten-exit layout', (o) => { o.layout.exits.splice(10, 2); }],
    ['exit on the wrong cell', (o) => { o.layout.exits[3].cell = 6; }],
    ['exit on the wrong side', (o) => { o.layout.exits[3].side = 0; }],
    ['place repeated', (o) => { o.layout.exits[1].place = o.layout.exits[2].place; }],
    ['place with the wrong net', (o) => { const e = o.layout.exits[0]; e.net = e.net === 'rail' ? 'road' : 'rail'; }],
    ['unknown place', (o) => { o.layout.exits[0].place = 'mordor'; }],
    ['an old game with quests and the four-dice roll', (o) => { o.quests = ['express', 'fiveStops', 'heart']; o.dice = { rail: 'railS', road: 'roadS', free: 'S', magic: 'owl' }; }],
    ['bad route die', (o) => { o.dice.routes[0] = 'stS'; }],
    ['three dice only', (o) => { o.dice.routes.pop(); }],
    ['bad special die', (o) => { o.dice.special = 'owl'; }],
    ['one player', (o) => { o.players.pop(); }],
    ['two pieces on one cell', (o) => { o.players[0].pieces.push({ ...o.players[0].pieces[0] }); }, g],
    ['piece off the board', (o) => { o.players[0].pieces[0].cell = 49; }, g],
    ['non-canonical piece', (o) => { const p = o.players[0].pieces.find((x: any) => x.kind === 'railS' || x.kind === 'roadS'); if (p) { p.rot = (p.rot + 2) % 4; } else throw new Error('no straight'); }, g],
    ['unknown kind', (o) => { o.players[0].pieces[0].kind = 'tunnel'; }, g],
    ['specialsUsed not matching the board', (o) => { o.players[0].specialsUsed = ['roadFork', 'roadFork']; }, g],
    ['specialsUsed missing a board special', (o) => { o.players[0].specialsUsed = []; o.players[1].specialsUsed = []; }, g],
    ['a fourth special', (o) => { o.players[0].specialsUsed = ['roadFork', 'railFork', 'roadCross', 'railCross']; }, g],
    ['phase over without final', (o) => { o.final = null; }, g],
    ['final while placing', (o) => { o.phase = 'sealed'; }, g],
    ['winner missing', (o) => { o.winner = null; }, g],
    ['winner garbage', (o) => { o.winner = 2; }, g],
    ['final of the wrong shape', (o) => { o.final = [1, 2]; }, g],
    ['ready while placing', (o) => { o.players[0].ready = true; }],
    ['pending not on the board', (o) => { o.players[0].pending[0].cell = (o.players[0].pending[0].cell + 1) % 49; }, mid],
    ['pending count mismatch', (o) => { o.players[0].pendingCount = 3; }, mid],
    ['piece from a future round', (o) => { o.players[0].pieces = [{ cell: 0, kind: 'railS', rot: 0, flip: false, round: 5 }]; }],
    ['skipped negative', (o) => { o.players[0].skipped = -1; }],
  ];
  for (const [name, f, base] of bad) {
    it(`returns null for ${name}`, () => {
      expect(decodeGame2(mutate(base ?? newGame2({ seed: 36 }), f))).toBeNull();
    });
  }
  it('accepts the unmutated bases', () => {
    expect(decodeGame2(encodeGame2(g))).not.toBeNull();
    expect(decodeGame2(encodeGame2(mid))).not.toBeNull();
  });
});
