import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { RULES } from '../src/shared/constants.ts';
import { startHub, type HubHandle } from './hub.ts';
import { playReal, sleep, WsClient } from './testkit.ts';

const dirs: string[] = [];
const hubs: HubHandle[] = [];
afterEach(async () => {
  for (const h of hubs.splice(0)) await h.close();
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});
const tmp = (): string => {
  const d = mkdtempSync(join(tmpdir(), 'office-restore-'));
  dirs.push(d);
  return d;
};
const start = async (data: string | null, homeCode: string | null = '1111'): Promise<HubHandle> => {
  const h = await startHub({ port: 0, host: '127.0.0.1', staticDir: null, dataDir: data, homeCode, seed: 9, log: () => {} });
  hubs.push(h);
  return h;
};
const url = (h: HubHandle): string => `ws://127.0.0.1:${h.port}/ws`;

async function seatBoth(hub: HubHandle): Promise<[WsClient, WsClient]> {
  const a = await WsClient.connect(url(hub));
  a.send({ t: 'create', name: 'Аня' });
  await a.waitFor((f) => f.t === 'seated');
  expect(a.code).toBe('1111');
  const b = await WsClient.connect(url(hub));
  b.send({ t: 'join', code: '1111', name: 'Богдан' });
  await a.waitFor((f) => f.t === 'state' && f.room.game !== null);
  await b.waitFor((f) => f.t === 'state' && f.room.game !== null);
  expect([a.seat, b.seat]).toEqual([0, 1]);
  for (const c of [a, b]) c.send({ t: 'intent', intent: { t: 'start', on: true } });
  await a.waitFor((f) => f.t === 'state' && f.room.game?.phase === 'recruit');
  await b.waitFor((f) => f.t === 'state' && f.room.game?.phase === 'recruit');
  return [a, b];
}

/** Kills the hub with its sockets, starts a new one on the same files and rejoins both phones with their tokens. */
async function restart(hub: HubHandle, data: string, a: WsClient, b: WsClient): Promise<{ hub: HubHandle; a: WsClient; b: WsClient }> {
  const tokens = { a: a.token, b: b.token };
  a.close();
  b.close();
  await hub.close();
  hubs.length = 0;
  expect(existsSync(join(data, '1111.json'))).toBe(true);
  expect(readdirSync(data).filter((n) => n.endsWith('.tmp'))).toEqual([]);
  const hub2 = await start(data);
  expect(hub2.stats().rooms).toBe(1);
  const a2 = await WsClient.connect(url(hub2));
  const b2 = await WsClient.connect(url(hub2));
  for (const [c, token] of [[a2, tokens.a], [b2, tokens.b]] as const) {
    c.send({ t: 'hello', v: 1 });
    c.send({ t: 'rejoin', code: '1111', token });
  }
  await a2.waitFor((f) => f.t === 'seated');
  await b2.waitFor((f) => f.t === 'seated');
  expect([a2.seat, b2.seat]).toEqual([0, 1]);
  await sleep(60);
  return { hub: hub2, a: a2, b: b2 };
}

describe('a scripted two-socket game over a real hub', () => {
  it('reaches done; the whole game, both phones agree', async () => {
    const hub = await start(null);
    const [a, b] = await seatBoth(hub);
    const n = await playReal([a, b], 'manager');
    await sleep(60);
    expect(n).toBeGreaterThan(50);
    const ga = a.view()!.game!;
    const gb = b.view()!.game!;
    expect(ga.phase).toBe('done');
    expect(gb.phase).toBe('done');
    expect(ga.winner).toBe(gb.winner);
    expect(ga.history).toEqual(gb.history);
    expect(ga.history.length).toBeGreaterThan(2);
    a.send({ t: 'intent', intent: { t: 'again', on: true } });
    b.send({ t: 'intent', intent: { t: 'again', on: true } });
    await a.waitFor((f) => f.t === 'state' && f.room.game?.phase === 'recruit' && f.room.game.round === 1);
    a.close();
    b.close();
  }, 60000);

  it('is killed mid-recruit and restored from disk: the same views, then the game goes on to done', async () => {
    const data = tmp();
    const hub1 = await start(data);
    const [a, b] = await seatBoth(hub1);
    // stop in the middle of round 3: seat 0 has hired, seat 1 has not moved yet
    await playReal([a, b], 'manager', (v) => v[0].round >= 3 && v[0].phase === 'recruit' && !v[0].battle && !v[1].battle && v[0].me.board.length >= 2 && !v[0].me.ready);
    await sleep(100);
    const wantA = a.view()!;
    const wantB = b.view()!;
    expect(wantA.game!.round).toBeGreaterThanOrEqual(3);
    expect(wantA.game!.me.board.length).toBeGreaterThanOrEqual(2);
    const r = await restart(hub1, data, a, b);
    expect(r.a.view()!.game).toEqual(wantA.game);
    expect(r.b.view()!.game).toEqual(wantB.game);
    expect(r.a.view()!.seats).toEqual([{ name: 'Аня', connected: true }, { name: 'Богдан', connected: true }]);
    await playReal([r.a, r.b], 'manager');
    await sleep(40);
    const done = r.a.view()!.game!;
    expect(done.phase).toBe('done');
    expect(r.b.view()!.game!.history).toEqual(done.history);
    r.a.close();
    r.b.close();
  }, 60000);

  it('is killed with an unseen battle on both phones: the rejoin brings the same battle again', async () => {
    const data = tmp();
    const hub1 = await start(data);
    const [a, b] = await seatBoth(hub1);
    await playReal([a, b], 'manager', (v) => v[0].battle !== null && v[1].battle !== null);
    await sleep(100);
    const wantA = a.view()!;
    const wantB = b.view()!;
    expect(wantA.game!.battle).not.toBeNull();
    const r = await restart(hub1, data, a, b);
    expect(r.a.view()!.game).toEqual(wantA.game);
    expect(r.b.view()!.game).toEqual(wantB.game);
    expect(r.a.view()!.game!.battle!.log.length).toBeGreaterThan(0);
    r.a.close();
    r.b.close();
  }, 60000);

  it('the restored room still lets a phone with lost storage take over a seat', async () => {
    const data = tmp();
    const hub1 = await start(data);
    const a = await WsClient.connect(url(hub1));
    a.send({ t: 'create', name: 'Аня' });
    await a.waitFor((f) => f.t === 'seated');
    const b = await WsClient.connect(url(hub1));
    b.send({ t: 'join', code: '1111', name: 'Богдан' });
    await b.waitFor((f) => f.t === 'state' && f.room.game !== null);
    a.close();
    b.close();
    await hub1.close();
    hubs.length = 0;
    const hub2 = await start(data);
    const c = await WsClient.connect(url(hub2));
    expect(await c.waitFor((f) => f.t === 'rooms')).toMatchObject({ open: [{ code: '1111' }] });
    c.send({ t: 'join', code: '1111', name: 'Нова' });
    await c.waitFor((f) => f.t === 'seated');
    expect(c.seat).toBe(0);
    expect(c.view()?.game?.phase ?? 'setup').toBe('setup');
    c.close();
  });
});

describe('autosave details', () => {
  it('rejects a rejoin with a bad token after a restart', async () => {
    const data = tmp();
    const hub1 = await start(data);
    const a = await WsClient.connect(url(hub1));
    a.send({ t: 'create', name: 'Аня' });
    await a.waitFor((f) => f.t === 'seated');
    a.close();
    await hub1.close();
    hubs.length = 0;
    const hub2 = await start(data);
    const c = await WsClient.connect(url(hub2));
    c.send({ t: 'rejoin', code: a.code, token: 'nope' });
    expect(await c.waitFor((f) => f.t === 'rejected')).toEqual({ t: 'rejected', error: 'bad_token' });
    c.send({ t: 'rejoin', code: a.code, token: a.token });
    await c.waitFor((f) => f.t === 'seated');
    c.close();
  });

  it('skips a room saved with an unknown card or employee id, another version, or a damaged game, and a corrupt file', async () => {
    const data = tmp();
    const hub1 = await start(data, null);
    const mk = async (name: string): Promise<{ code: string }> => {
      const a = await WsClient.connect(url(hub1));
      a.send({ t: 'create', name });
      await a.waitFor((f) => f.t === 'seated');
      const b = await WsClient.connect(url(hub1));
      b.send({ t: 'join', code: a.code, name: 'B' });
      await b.waitFor((f) => f.t === 'state' && f.room.game !== null);
      for (const c of [a, b]) c.send({ t: 'intent', intent: { t: 'start', on: true } });
      await b.waitFor((f) => f.t === 'state' && f.room.game?.phase === 'recruit');
      return { code: a.code };
    };
    const codes = [await mk('one'), await mk('two'), await mk('three'), await mk('four'), await mk('five'), await mk('six')].map((x) => x.code);
    await hub1.close();
    hubs.length = 0;
    const edit = (code: string, fn: (g: Record<string, any>) => void): void => {   // eslint-disable-line @typescript-eslint/no-explicit-any
      const p = join(data, `${code}.json`);
      const j = JSON.parse(readFileSync(p, 'utf8')) as { game: Record<string, any> };   // eslint-disable-line @typescript-eslint/no-explicit-any
      fn(j.game);
      writeFileSync(p, JSON.stringify(j));
    };
    edit(codes[0], (g) => { g.players[0].deck.push('no_such_card'); });
    edit(codes[1], (g) => { g.v = 2; });
    edit(codes[2], (g) => { g.players = 'x'; });
    edit(codes[3], (g) => { g.pool.no_such_employee = 3; });
    edit(codes[4], (g) => { g.players[1].board.push({ uid: 99, id: 'no_such_employee', gold: false, atk: 1, hp: 1, kw: [], temp: [] }); });
    writeFileSync(join(data, 'ZZZZ.json'), '{ broken');
    const hub2 = await start(data, null);
    expect(hub2.stats().rooms).toBe(1);
    const c = await WsClient.connect(url(hub2));
    const rooms = await c.waitFor((f) => f.t === 'rooms');
    expect(rooms).toMatchObject({ open: [{ code: codes[5], name: 'six' }] });   // both seats away: a takeover is possible, so it is listed
  });

  it('a room with only known ids is kept', async () => {
    const data = tmp();
    const hub1 = await start(data, null);
    const a = await WsClient.connect(url(hub1));
    a.send({ t: 'create', name: 'one' });
    await a.waitFor((f) => f.t === 'seated');
    const b = await WsClient.connect(url(hub1));
    b.send({ t: 'join', code: a.code, name: 'two' });
    await b.waitFor((f) => f.t === 'state' && f.room.game !== null);
    await hub1.close();
    hubs.length = 0;
    const j = JSON.parse(readFileSync(join(data, `${a.code}.json`), 'utf8')) as { game: { players: { health: number }[] } };
    expect(j.game.players[0].health).toBe(RULES.health);
    const hub2 = await start(data, null);
    expect(hub2.stats().rooms).toBe(1);
  });

  it('--no-save writes nothing', async () => {
    const data = tmp();
    const hub = await start(null);
    const a = await WsClient.connect(url(hub));
    a.send({ t: 'create', name: 'x' });
    await a.waitFor((f) => f.t === 'seated');
    await sleep(300);
    expect(readdirSync(data)).toEqual([]);
    a.close();
  });
});
