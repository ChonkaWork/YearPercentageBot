// The hub as the security boundary (docs/PLAN.md 13.2): two real sockets play the scripted game to the end; every frame each seat
// received is scanned, as raw text, for what belongs to the other time only.
import { afterEach, describe, expect, it } from 'vitest';
import { CASE } from '../src/content/case.ts';
import { startHub, type HubHandle } from './hub.ts';
import { playReal, sleep, WsClient } from './testkit.ts';

const hubs: HubHandle[] = [];
afterEach(async () => { for (const h of hubs.splice(0)) await h.close(); });

/** Strings written only in 2026 (the past phone must never receive them) and only in 1936 (the present phone must not). */
const PRESENT_ONLY = ['Гриньків', '1408', 'Сховок Б', 'конюшина, маківка'];
const PAST_ONLY = ['4:10', 'маківка, жолудь'];

describe('every frame of a scripted game over a real hub', () => {
  it('never carries the other time\'s private strings to a phone', async () => {
    const hub = await startHub({ port: 0, host: '127.0.0.1', staticDir: null, dataDir: null, homeCode: '1111', log: () => {} });
    hubs.push(hub);
    const url = `ws://127.0.0.1:${hub.port}/ws`;
    const a = await WsClient.connect(url);
    a.send({ t: 'create', name: 'Аня' });
    await a.waitFor((f) => f.t === 'seated');
    const b = await WsClient.connect(url);
    b.send({ t: 'join', code: '1111', name: 'Богдан' });
    await a.waitFor((f) => f.t === 'state' && f.room.game !== null);
    await b.waitFor((f) => f.t === 'state' && f.room.game !== null);
    // the past is seat 0, the present seat 1 (no swap in this game)
    expect(await playReal([a, b])).toBeGreaterThan(40);
    await sleep(60);
    expect(a.view()!.game!.phase).toBe('done');
    const past = a.frames.map((f) => JSON.stringify(f));
    const present = b.frames.map((f) => JSON.stringify(f));
    expect(past.length).toBeGreaterThan(40);

    // the past: no frame before «done» contains a present-only string; the result of «done» lists missed titles and pins only
    const doneAt = (frames: string[]): number => frames.findIndex((f) => f.includes('"phase":"done"'));
    for (const needle of PRESENT_ONLY) {
      const bad = past.slice(0, doneAt(past)).findIndex((f) => f.includes(needle));
      expect(bad, `past frame ${bad} has «${needle}»`).toBe(-1);
    }
    for (const needle of PAST_ONLY) {
      const bad = present.slice(0, doneAt(present)).findIndex((f) => f.includes(needle));
      expect(bad, `present frame ${bad} has «${needle}»`).toBe(-1);
    }
    // 1187 reaches the present only with the card it unlocks
    const firstIdx = present.findIndex((f) => f.includes('1187'));
    const found = present.findIndex((f) => f.includes('"found":[') && f.includes('"1187"'));
    expect(firstIdx).toBeGreaterThanOrEqual(0);
    expect(firstIdx).toBeGreaterThanOrEqual(found);
    // the case's secrets never travel at all, to either phone, in any frame
    const all = [...past, ...present].join('\n');
    for (const key of ['"facts"', '"essential"', '"props"', '"order"', '"target"', '"signNames"', '"rosetteNames"', '"codes"', '"milestones"', '"gates"']) expect(all, key).not.toContain(key);
    for (const q of CASE.questions) expect(past.slice(0, doneAt(past)).join('\n')).not.toContain(JSON.stringify(q.explain).slice(1, -1));
    // a note goes only to the seat that acted
    const notes = (c: WsClient): string[] => c.frames.filter((f) => f.t === 'note').map((f) => (f.t === 'note' ? f.note.k : ''));
    expect(notes(a)).toEqual(['drawer', 'click']);
    expect(notes(b).sort()).toEqual(['code_found', 'code_found', 'code_found', 'code_found', 'drawer', 'lab_done']);
    a.close();
    b.close();
  }, 60000);
});
