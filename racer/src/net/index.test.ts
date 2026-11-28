import { describe, expect, it } from 'vitest';
import { MemoryHub } from './memoryAdapter';
import { createTransport, type TransportFactories } from './index';
import type { NetTransport } from './transport';

function factories(over: Partial<TransportFactories>, log: string[] = []): TransportFactories {
  const hub = new MemoryHub();
  const mk = (name: string): Promise<NetTransport | null> => {
    log.push(name);
    return Promise.resolve(hub.createTransport(name));
  };
  return {
    lan: () => mk('lan'),
    room: () => mk('room'),
    local: () => mk('local'),
    inArtifact: () => false,
    ...over,
  };
}

describe('createTransport selection (3.2)', () => {
  it('off resolves null without trying anything', async () => {
    const log: string[] = [];
    expect(await createTransport({ mode: 'off' }, factories({}, log))).toBeNull();
    expect(log).toEqual([]);
  });
  it('auto outside an artifact tries only the lan hub', async () => {
    const log: string[] = [];
    const t = await createTransport({ mode: 'auto' }, factories({}, log));
    expect(t).not.toBeNull();
    expect(log).toEqual(['lan']);
    const none = await createTransport({ mode: 'auto' }, factories({ lan: () => Promise.resolve(null) }, log));
    expect(none).toBeNull();
    expect(log).toEqual(['lan']);
  });
  it('auto inside an artifact uses the room adapter and falls through to null', async () => {
    const log: string[] = [];
    expect(await createTransport({ mode: 'auto' }, factories({ inArtifact: () => true }, log))).not.toBeNull();
    expect(log).toEqual(['room']);
    expect(await createTransport({ mode: 'auto' }, factories({ inArtifact: () => true, room: () => Promise.resolve(null) }, log))).toBeNull();
    expect(log).toEqual(['room']);
  });
  it('explicit modes try only their own adapter, and never throw', async () => {
    const log: string[] = [];
    await createTransport({ mode: 'lan' }, factories({ inArtifact: () => true }, log));
    await createTransport({ mode: 'room' }, factories({}, log));
    await createTransport({ mode: 'local' }, factories({}, log));
    expect(log).toEqual(['lan', 'room', 'local']);
    const boom = (): Promise<NetTransport | null> => Promise.reject(new Error('x'));
    expect(await createTransport({ mode: 'lan' }, factories({ lan: boom }))).toBeNull();
    expect(await createTransport({ mode: 'auto' }, factories({ lan: boom }))).toBeNull();
  });
  it('the real factories resolve null in a bare node environment', async () => {
    expect(await createTransport({ mode: 'room' })).toBeNull();
    expect(await createTransport({ mode: 'auto' })).toBeNull(); // the stub lan adapter resolves null
    expect(await createTransport({ mode: 'off' })).toBeNull();
  });
});
