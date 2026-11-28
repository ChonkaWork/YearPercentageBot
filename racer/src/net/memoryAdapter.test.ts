import { describe, expect, it, vi } from 'vitest';
import { MemoryHub } from './memoryAdapter';
import type { NetPeer } from './transport';

function peerOf(peers: readonly NetPeer[], id: string): NetPeer | undefined {
  return peers.find((p) => p.peer === id);
}

describe('MemoryHub', () => {
  it('delivers lobby presence after the configured lag and marks self', () => {
    const hub = new MemoryHub();
    hub.setLink({ lag: 100 });
    const a = hub.createTransport('a');
    const b = hub.createTransport('b');
    hub.advance(200);
    expect(a.lobby.peers().map((p) => [p.peer, p.self])).toEqual([['a', true], ['b', false]]);
    a.lobby.setPresence({ x: 1 });
    expect(peerOf(a.lobby.peers(), 'a')!.presence).toEqual({ x: 1 }); // own entry is immediate
    hub.advance(99);
    expect(peerOf(b.lobby.peers(), 'a')!.presence).toEqual({});
    hub.advance(2);
    expect(peerOf(b.lobby.peers(), 'a')!.presence).toEqual({ x: 1 });
    expect(a.kind).toBe('memory');
    expect(a.now()).toBe(hub.now());
  });

  it('keeps per-sender order under jitter and ends on the latest state', () => {
    const hub = new MemoryHub(3);
    hub.setLink({ lag: 50, jitter: 200 });
    const a = hub.createTransport('a');
    const b = hub.createTransport('b');
    hub.advance(1000);
    const seen: number[] = [];
    b.lobby.onPeers((ps) => {
      const v = peerOf(ps, 'a')?.presence['n'];
      if (typeof v === 'number') seen.push(v);
    });
    for (let i = 1; i <= 40; i++) {
      a.lobby.setPresence({ n: i });
      hub.advance(40);
    }
    hub.advance(2000);
    expect(seen.length).toBeGreaterThan(5);
    expect([...seen].sort((x, y) => x - y)).toEqual(seen); // never goes backwards
    expect(seen[seen.length - 1]).toBe(40);
  });

  it('coalesces writes to 30 Hz per peer and room and merges patches', () => {
    const hub = new MemoryHub();
    const a = hub.createTransport('a');
    const b = hub.createTransport('b');
    hub.advance(100);
    const base = hub.sent('a');
    a.lobby.setPresence({ x: 1 });
    a.lobby.setPresence({ y: 2 });
    a.lobby.setPresence({ x: 3 });
    hub.advance(0);
    expect(hub.sent('a') - base).toBe(1);
    expect(peerOf(b.lobby.peers(), 'a')!.presence).toEqual({ x: 3, y: 2 });
    for (let i = 0; i < 100; i++) {
      a.lobby.setPresence({ n: i });
      hub.advance(5);
    }
    const frames = hub.sent('a') - base - 1;
    expect(frames).toBeLessThanOrEqual(Math.ceil(0.5 * 30) + 1); // 500 ms -> at most ~15 frames
    expect(frames).toBeGreaterThanOrEqual(10);
    hub.advance(100);
    expect(peerOf(b.lobby.peers(), 'a')!.presence['n']).toBe(99);
  });

  it('removes a key on a null value', () => {
    const hub = new MemoryHub();
    const a = hub.createTransport('a');
    const b = hub.createTransport('b');
    a.lobby.setPresence({ x: 1, y: 2 });
    hub.advance(100);
    a.lobby.setPresence({ x: null });
    hub.advance(100);
    expect(peerOf(b.lobby.peers(), 'a')!.presence).toEqual({ y: 2 });
  });

  it('drops frames at the requested rate but state converges (the hub re-asserts)', () => {
    const hub = new MemoryHub(5);
    hub.setLink({ lag: 20, drop: 0.5 });
    const a = hub.createTransport('a');
    const b = hub.createTransport('b');
    hub.advance(500);
    let got = 0;
    b.lobby.onPeers(() => got++);
    for (let i = 1; i <= 200; i++) {
      a.lobby.setPresence({ n: i });
      hub.advance(34);
    }
    hub.advance(1000);
    expect(peerOf(b.lobby.peers(), 'a')!.presence['n']).toBe(200);
    expect(got).toBeGreaterThan(50);
  });

  it('isolates named rooms from the lobby and from each other', async () => {
    const hub = new MemoryHub();
    const a = hub.createTransport('a');
    const b = hub.createTransport('b');
    const c = hub.createTransport('c');
    const ra = await a.join('room-1');
    const rb = await b.join('room-1');
    const rc = await c.join('room-2');
    hub.advance(100);
    expect(ra.name).toBe('room-1');
    expect(a.lobby.name).toBeNull();
    ra.setPresence({ hi: 1 });
    hub.advance(100);
    expect(peerOf(rb.peers(), 'a')!.presence).toEqual({ hi: 1 });
    expect(rc.peers().map((p) => p.peer)).toEqual(['c']);
    expect(peerOf(b.lobby.peers(), 'a')!.presence).toEqual({});
    expect(await a.join('room-1')).toBe(ra);
    await expect(a.join('Bad Name')).rejects.toThrow('invalid_argument');
    ra.leave();
    hub.advance(100);
    expect(rb.peers().map((p) => p.peer)).toEqual(['b']);
  });

  it('peers() is the same frozen array until something changes', () => {
    const hub = new MemoryHub();
    const a = hub.createTransport('a');
    hub.createTransport('b');
    hub.advance(50);
    const p1 = a.lobby.peers();
    expect(a.lobby.peers()).toBe(p1);
    expect(Object.isFrozen(p1)).toBe(true);
    hub.advance(50);
    expect(a.lobby.peers()).toBe(p1);
    a.lobby.setPresence({ z: 1 });
    expect(a.lobby.peers()).not.toBe(p1);
  });

  it('disconnect stops delivery both ways and reconnect re-asserts presence', async () => {
    const hub = new MemoryHub();
    const a = hub.createTransport('a');
    const b = hub.createTransport('b');
    const ra = await a.join('r');
    const rb = await b.join('r');
    hub.advance(100);
    const states: boolean[] = [];
    ra.onConnection((c) => states.push(c));
    hub.disconnect('a');
    hub.advance(10);
    expect(ra.connected()).toBe(false);
    expect(rb.connected()).toBe(true);
    ra.setPresence({ held: 1 });
    rb.setPresence({ other: 1 });
    hub.advance(500);
    expect(peerOf(rb.peers(), 'a')!.presence).toEqual({});
    expect(peerOf(ra.peers(), 'b')!.presence).toEqual({});
    expect(peerOf(ra.peers(), 'a')!.presence).toEqual({ held: 1 }); // local view keeps its own state
    hub.reconnect('a');
    hub.advance(100);
    expect(states).toEqual([false, true]);
    expect(peerOf(rb.peers(), 'a')!.presence).toEqual({ held: 1 });
    expect(peerOf(ra.peers(), 'b')!.presence).toEqual({ other: 1 });
  });

  it('kill removes the peer for everyone; evict removes it until reconnect', async () => {
    const hub = new MemoryHub();
    const a = hub.createTransport('a');
    const b = hub.createTransport('b');
    const c = hub.createTransport('c');
    const ra = await a.join('r');
    const rb = await b.join('r');
    const rc = await c.join('r');
    ra.setPresence({ me: 'a' });
    hub.advance(100);
    expect(rb.peers()).toHaveLength(3);
    hub.evict('a');
    hub.advance(100);
    expect(rb.peers().map((p) => p.peer)).toEqual(['b', 'c']);
    hub.reconnect('a');
    hub.advance(100);
    expect(peerOf(rb.peers(), 'a')!.presence).toEqual({ me: 'a' });
    hub.kill('c');
    hub.advance(100);
    expect(rb.peers().map((p) => p.peer).sort()).toEqual(['a', 'b']);
    expect(rc.connected()).toBe(false);
    expect(hub.errors).toEqual([]);
  });

  it('refuses presence above 4 KiB with an error and does not apply it', () => {
    const hub = new MemoryHub();
    const err = vi.spyOn(console, 'error').mockImplementation(() => {});
    const a = hub.createTransport('a');
    const b = hub.createTransport('b');
    a.lobby.setPresence({ ok: 1 });
    a.lobby.setPresence({ big: 'x'.repeat(5000) });
    hub.advance(100);
    expect(peerOf(b.lobby.peers(), 'a')!.presence).toEqual({ ok: 1 });
    expect(hub.errors).toHaveLength(1);
    expect(err).toHaveBeenCalled();
    err.mockRestore();
  });

  it('is deterministic for a seed', () => {
    const run = (): number[] => {
      const hub = new MemoryHub(11);
      hub.setLink({ lag: 30, jitter: 90, drop: 0.2 });
      const a = hub.createTransport('a');
      const b = hub.createTransport('b');
      const out: number[] = [];
      b.lobby.onPeers((ps) => out.push(Math.round(hub.now()) * 1000 + Number(peerOf(ps, 'a')?.presence['n'] ?? 0)));
      for (let i = 0; i < 50; i++) {
        a.lobby.setPresence({ n: i });
        hub.advance(17);
      }
      hub.advance(1000);
      return out;
    };
    expect(run()).toEqual(run());
  });
});
