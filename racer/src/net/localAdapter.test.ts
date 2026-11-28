import { describe, expect, it, vi } from 'vitest';
import { createLocalTransport, type ChannelLike, type LocalDeps } from './localAdapter';
import type { NetPeer, NetTransport } from './transport';

/** A bus that behaves like BroadcastChannel: every other channel hears a post, the sender never does. */
class Bus {
  chans: FakeChannel[] = [];
  log: Record<string, unknown>[] = [];
  make = (): ChannelLike => {
    const c = new FakeChannel(this);
    this.chans.push(c);
    return c;
  };
}
class FakeChannel implements ChannelLike {
  onmessage: ((e: { data: unknown }) => void) | null = null;
  closed = false;
  constructor(private bus: Bus) {}
  postMessage(m: unknown): void {
    if (this.closed) return;
    this.bus.log.push(m as Record<string, unknown>);
    for (const c of this.bus.chans) if (c !== this && !c.closed && c.onmessage) c.onmessage({ data: JSON.parse(JSON.stringify(m)) });
  }
  close(): void {
    this.closed = true;
  }
}

/** Manual clock and timers. */
class Clock {
  t = 0;
  timers: { id: number; at: number; every: number | null; fn: () => void }[] = [];
  n = 0;
  deps(bus: Bus, id: string, extra: Partial<LocalDeps> = {}): LocalDeps {
    return {
      channel: () => bus.make(),
      now: () => this.t,
      setTimeout: (fn, ms) => this.add(fn, ms, null),
      clearTimeout: (id2) => this.remove(id2 as number),
      setInterval: (fn, ms) => this.add(fn, ms, ms),
      clearInterval: (id2) => this.remove(id2 as number),
      random: () => 0.5,
      peerId: id,
      ...extra,
    };
  }
  add(fn: () => void, ms: number, every: number | null): number {
    const id = ++this.n;
    this.timers.push({ id, at: this.t + ms, every, fn });
    return id;
  }
  remove(id: number): void {
    this.timers = this.timers.filter((x) => x.id !== id);
  }
  advance(ms: number): void {
    const end = this.t + ms;
    for (;;) {
      this.timers.sort((a, b) => a.at - b.at);
      const nx = this.timers[0];
      if (!nx || nx.at > end) break;
      this.t = nx.at;
      if (nx.every) nx.at += nx.every;
      else this.timers.shift();
      nx.fn();
    }
    this.t = end;
  }
}

const peerOf = (ps: readonly NetPeer[], id: string): NetPeer | undefined => ps.find((p) => p.peer === id);
function mk(clock: Clock, bus: Bus, id: string, opts: Parameters<typeof createLocalTransport>[0] = { mode: 'local' }): NetTransport {
  const t = createLocalTransport(opts, clock.deps(bus, id));
  expect(t).not.toBeNull();
  return t as NetTransport;
}

describe('local adapter (fake BroadcastChannel)', () => {
  it('returns null when BroadcastChannel is unavailable', () => {
    expect(createLocalTransport({ mode: 'local' }, { channel: () => null })).toBeNull();
    expect(
      createLocalTransport(
        { mode: 'local' },
        {
          channel: () => {
            throw new Error('x');
          },
        },
      ),
    ).toBeNull();
  });

  it('hello: a newcomer sees existing presence, existing peers see the newcomer', () => {
    const clock = new Clock();
    const bus = new Bus();
    const a = mk(clock, bus, 'peer-a');
    a.lobby.setPresence({ ag: { v: 1 } });
    const b = mk(clock, bus, 'peer-b');
    expect(peerOf(b.lobby.peers(), 'peer-a')!.presence).toEqual({ ag: { v: 1 } });
    expect(peerOf(a.lobby.peers(), 'peer-b')).toBeDefined();
    expect(peerOf(b.lobby.peers(), 'peer-b')!.self).toBe(true);
    expect(bus.log.some((m) => m['t'] === 'hello')).toBe(true);
  });

  it('sends the full merged object on every change and merges nulls', () => {
    const clock = new Clock();
    const bus = new Bus();
    const a = mk(clock, bus, 'peer-a');
    const b = mk(clock, bus, 'peer-b');
    a.lobby.setPresence({ x: 1, y: 2 });
    a.lobby.setPresence({ y: null, z: 3 });
    const last = bus.log.filter((m) => m['t'] === 'p').pop()!;
    expect(last).toEqual({ t: 'p', room: '', peer: 'peer-a', presence: { x: 1, z: 3 } });
    expect(peerOf(b.lobby.peers(), 'peer-a')!.presence).toEqual({ x: 1, z: 3 });
  });

  it('named rooms are separate; join/leave and bye', async () => {
    const clock = new Clock();
    const bus = new Bus();
    const a = mk(clock, bus, 'peer-a');
    const b = mk(clock, bus, 'peer-b');
    const ra = await a.join('game-1');
    const rb = await b.join('game-1');
    ra.setPresence({ q: 1 });
    expect(peerOf(rb.peers(), 'peer-a')!.presence).toEqual({ q: 1 });
    expect(peerOf(b.lobby.peers(), 'peer-a')!.presence).toEqual({});
    const seen: number[] = [];
    rb.onPeers((ps) => seen.push(ps.length));
    ra.leave();
    expect(bus.log.some((m) => m['t'] === 'bye' && m['room'] === 'game-1')).toBe(true);
    expect(rb.peers().map((p) => p.peer)).toEqual(['peer-b']);
    expect(seen).toEqual([1]);
    await expect(a.join('Bad')).rejects.toThrow('invalid_argument');
  });

  it('heartbeats every second and expires silent peers after 3 s', () => {
    const clock = new Clock();
    const bus = new Bus();
    const a = mk(clock, bus, 'peer-a');
    const b = mk(clock, bus, 'peer-b');
    a.lobby.setPresence({ x: 1 });
    clock.advance(1000);
    expect(bus.log.filter((m) => m['t'] === 'hb' && m['peer'] === 'peer-a').length).toBeGreaterThanOrEqual(2);
    clock.advance(2500);
    expect(peerOf(b.lobby.peers(), 'peer-a')).toBeDefined(); // heartbeats keep it alive
    // peer a goes silent (tab frozen): drop its channel without a bye
    bus.chans[0].closed = true;
    clock.advance(3600);
    expect(peerOf(b.lobby.peers(), 'peer-a')).toBeUndefined();
    expect(peerOf(b.lobby.peers(), 'peer-b')).toBeDefined();
  });

  it('applies lag, jitter and drop on receive but never drops bye', () => {
    const clock = new Clock();
    const bus = new Bus();
    const a = mk(clock, bus, 'peer-a');
    const dropper = createLocalTransport({ mode: 'local', lag: 100, jitter: 0, drop: 0.5 }, clock.deps(bus, 'peer-b', { random: () => 0.1 }))!;
    a.lobby.setPresence({ x: 1 });
    expect(peerOf(dropper.lobby.peers(), 'peer-a')).toBeUndefined(); // random 0.1 < drop 0.5: dropped
    const lagged = createLocalTransport({ mode: 'local', lag: 100 }, clock.deps(bus, 'peer-c'))!;
    a.lobby.setPresence({ x: 2 });
    expect(peerOf(lagged.lobby.peers(), 'peer-a')).toBeUndefined();
    clock.advance(99);
    expect(peerOf(lagged.lobby.peers(), 'peer-a')).toBeUndefined();
    clock.advance(2);
    expect(peerOf(lagged.lobby.peers(), 'peer-a')!.presence).toEqual({ x: 2 });
    a.lobby.leave(); // lobby leave is a no-op
    a.dispose(); // sends bye for the lobby (delayed by the lag, never dropped)
    clock.advance(101);
    expect(peerOf(lagged.lobby.peers(), 'peer-a')).toBeUndefined();
    expect(peerOf(lagged.lobby.peers(), 'peer-c')!.self).toBe(true);
  });

  it('enforces the 4 KiB merged-size limit with a console error', () => {
    const clock = new Clock();
    const bus = new Bus();
    const err = vi.spyOn(console, 'error').mockImplementation(() => {});
    const a = mk(clock, bus, 'peer-a');
    const b = mk(clock, bus, 'peer-b');
    a.lobby.setPresence({ ok: 1 });
    a.lobby.setPresence({ big: 'y'.repeat(5000) });
    expect(err).toHaveBeenCalledTimes(1);
    expect(peerOf(b.lobby.peers(), 'peer-a')!.presence).toEqual({ ok: 1 });
    // oversize frames from the wire are ignored too
    bus.chans[0].postMessage({ t: 'p', room: '', peer: 'peer-evil', presence: { big: 'z'.repeat(5000) } });
    expect(peerOf(b.lobby.peers(), 'peer-evil')).toBeUndefined();
    err.mockRestore();
  });

  it('ignores malformed frames', () => {
    const clock = new Clock();
    const bus = new Bus();
    const a = mk(clock, bus, 'peer-a');
    const inject = (m: unknown): void => bus.chans[0].postMessage(m);
    for (const bad of [null, 5, 'x', [], { t: 'p' }, { t: 'p', room: '' }, { t: 'p', room: '', peer: 7, presence: {} }, { t: 'p', room: '', peer: 'e', presence: [] }, { t: 'p', room: '', peer: 'peer-a', presence: { me: 1 } }, { t: 'zz', room: '', peer: 'e' }, { t: 'p', room: 'nope', peer: 'e', presence: {} }]) inject(bad);
    expect(a.lobby.peers().map((p) => p.peer)).toEqual(['peer-a']);
    expect(peerOf(a.lobby.peers(), 'peer-a')!.presence).toEqual({});
  });

  it('dispose closes the channel and stops timers', () => {
    const clock = new Clock();
    const bus = new Bus();
    const a = mk(clock, bus, 'peer-a');
    a.dispose();
    expect(bus.chans[0].closed).toBe(true);
    expect(clock.timers).toHaveLength(0);
    a.lobby.setPresence({ x: 1 }); // never throws
  });
});
