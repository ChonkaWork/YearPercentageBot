// The art deck («Гравюри») on the hub: the deck is chosen at room creation, shown in the lobby, kept by the room across rematches and restarts,
// and the medium never receives the ghost's hand. Rooms without the option are the procedural dreams.
import { describe, expect, it } from 'vitest';
import { RULES } from '../src/content/features.ts';
import type { Intent } from '../src/shared/types.ts';
import { parseFrame, parseIntent, Rooms } from './rooms.ts';
import type { RoomStore } from './store.ts';
import { driveFake, FakeClient, mediumLeaks } from './testkit.ts';

function lcg(seed: number): () => number {
  let s = seed >>> 0;
  return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 2 ** 32);
}
const setup = (store: RoomStore | null = null) => new Rooms({ store, now: () => 1_000_000, random: lcg(7) });
function two(rooms: Rooms, create: Record<string, unknown> = { t: 'create', name: 'Аня' }) {
  const a = new FakeClient(rooms); a.send(create); a.view();
  const b = new FakeClient(rooms); b.send({ t: 'join', code: a.code, name: 'Богдан' }); b.view();
  return { a, b };
}

describe('the deck of a room', () => {
  it('create with deck "art": the lobby says so, the game is the art deck, the medium holds no hand', () => {
    const rooms = setup();
    const a = new FakeClient(rooms);
    a.send({ t: 'create', name: 'Аня', deck: 'art' });
    expect(a.view()!.deck).toBe('art');
    expect(a.view()!.game).toBeNull();
    const b = new FakeClient(rooms);
    b.send({ t: 'join', code: a.code, name: 'Богдан' });
    for (const c of [a, b]) { expect(c.view()!.deck).toBe('art'); expect(c.view()!.game!.deck).toBe('art'); }
    const ghost = a.view()!.game!.role === 'ghost' ? a : b; const medium = ghost === a ? b : a;
    expect(ghost.view()!.game!.hand!.art).toHaveLength(RULES.handArt);
    expect(medium.view()!.game!.hand).toBeNull();
    const art = ghost.view()!.game!.hand!.art![0];
    expect(medium.raw.join('')).not.toContain('"art":[');
    expect(medium.raw.join('')).not.toContain(art);
  });

  it('a room made without the option, or with "compose", is the procedural deck (and says nothing on the wire)', () => {
    const rooms = setup();
    const { a } = two(rooms);
    expect(a.view()!.deck).toBeUndefined();
    expect(a.view()!.game!.deck).toBe('compose');
    expect(a.view()!.game!.hand!.art).toBeUndefined();
    const { a: c } = two(rooms, { t: 'create', name: 'Оля', deck: 'compose' });
    expect(c.view()!.game!.deck).toBe('compose');
  });

  it('plays an art game to the end through the hub; every frame to the medium is clean; a sent engraving reaches both phones', () => {
    const rooms = setup();
    const { a, b } = two(rooms, { t: 'create', name: 'Аня', deck: 'art' });
    const ghost = a.view()!.game!.role === 'ghost' ? a : b; const medium = ghost === a ? b : a;
    driveFake([a, b], 1);
    for (const c of [a, b]) expect(c.view()!.game!.rounds[0].visions[0]).toMatch(/^a-e\d{3}-[a-z]+$/);
    driveFake([a, b]);
    expect(a.view()!.game!.phase).toBe('done');
    const leak = mediumLeaks(medium.raw);
    expect(leak.problems).toEqual([]);
    expect(leak.states).toBeGreaterThan(5);
    // a rematch keeps the deck
    a.send({ t: 'intent', intent: { t: 'again', on: true } });
    b.send({ t: 'intent', intent: { t: 'again', on: true } });
    expect(a.view()!.game!.game).toBe(1);
    expect(a.view()!.game!.deck).toBe('art');
    expect([a, b].some((c) => c.view()!.game!.hand?.art?.length === RULES.handArt)).toBe(true);
  });

  it('refuses the wrong kind of send for the deck', () => {
    const rooms = setup();
    const { a, b } = two(rooms, { t: 'create', name: 'Аня', deck: 'art' });
    const ghost = a.view()!.game!.role === 'ghost' ? a : b;
    const h = ghost.view()!.game!.hand!;
    ghost.send({ t: 'intent', intent: { t: 'send', motif: 'moon', palette: h.palettes[0], manner: 'solo' } });
    expect(ghost.lastRejected()).toBe('not_in_hand');
    const plain = two(setup());
    const g2 = plain.a.view()!.game!.role === 'ghost' ? plain.a : plain.b;
    g2.send({ t: 'intent', intent: { t: 'sendArt', art: 'e001', palette: g2.view()!.game!.hand!.palettes[0] } });
    expect(g2.lastRejected()).toBe('not_in_hand');
  });

  it('is saved with the room and restored: in the lobby (no game yet) and in a game', () => {
    const saved: ReturnType<Rooms['snapshot']> = [];
    const store = { save: (r: (typeof saved)[number]) => { const i = saved.findIndex((x) => x.code === r.code); if (i >= 0) saved[i] = r; else saved.push(r); }, load: () => saved, remove: () => {}, flush: () => {}, close: () => {} } as unknown as RoomStore;
    const rooms = setup(store);
    const a = new FakeClient(rooms);
    a.send({ t: 'create', name: 'Аня', deck: 'art' });
    a.view();
    expect(saved[0].deck).toBe('art');
    const lobby = new Rooms({ store: { ...store, load: () => JSON.parse(JSON.stringify(saved)) } as unknown as RoomStore, now: () => 1_000_001, random: lcg(8) });
    const a2 = new FakeClient(lobby);
    a2.send({ t: 'rejoin', code: a.code, token: a.token });
    expect(a2.view()!.deck).toBe('art');
    // a game in progress
    const b = new FakeClient(lobby);
    b.send({ t: 'join', code: a.code, name: 'Богдан' });
    expect(b.view()!.game!.deck).toBe('art');
    const again = new Rooms({ store: { ...store, load: () => JSON.parse(JSON.stringify(lobby.snapshot())) } as unknown as RoomStore, now: () => 1_000_002, random: lcg(9) });
    const a3 = new FakeClient(again);
    a3.send({ t: 'rejoin', code: a.code, token: a.token });
    expect(a3.view()!.game!.deck).toBe('art');
    expect(a3.view()!.deck).toBe('art');
  });
});

describe('parsing', () => {
  it('create takes only a known deck; sendArt needs a real engraving and a palette and nothing else', () => {
    expect(parseFrame(JSON.stringify({ t: 'create', name: 'x', deck: 'art' }))).toEqual({ t: 'create', name: 'x', deck: 'art' });
    expect(parseFrame(JSON.stringify({ t: 'create', name: 'x' }))).toEqual({ t: 'create', name: 'x' });
    expect(parseFrame(JSON.stringify({ t: 'create', name: 'x', deck: 'other' }))).toBeNull();
    expect(parseFrame(JSON.stringify({ t: 'create', name: 'x', deck: 'art', more: 1 }))).toBeNull();
    const ok: Intent = { t: 'sendArt', art: 'e001', palette: 'sea' };
    expect(parseIntent(ok)).toEqual(ok);
    expect(parseIntent({ t: 'sendArt', art: 'e999', palette: 'sea' })).toBeNull();
    expect(parseIntent({ t: 'sendArt', art: 'e001', palette: 'red' })).toBeNull();
    expect(parseIntent({ t: 'sendArt', art: 'e001', palette: 'sea', x: 1 })).toBeNull();
    expect(parseIntent({ t: 'sendArt', art: '../../etc', palette: 'sea' })).toBeNull();
  });
});
