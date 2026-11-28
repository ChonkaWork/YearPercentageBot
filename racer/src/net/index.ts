import { createLanTransport } from './lanAdapter';
import { createLocalTransport } from './localAdapter';
import { createRoomTransport } from './roomAdapter';
import type { NetTransport, TransportOptions } from './transport';

export * from './transport';
export * from './session';
export { MemoryHub } from './memoryAdapter';

export interface TransportFactories {
  lan(opts: TransportOptions): Promise<NetTransport | null>;
  room(opts: TransportOptions): Promise<NetTransport | null>;
  local(opts: TransportOptions): Promise<NetTransport | null>;
  inArtifact(): boolean;
}

const realFactories: TransportFactories = {
  lan: (o) => createLanTransport(o),
  room: (o) => createRoomTransport(o),
  local: (o) => Promise.resolve(createLocalTransport(o)),
  inArtifact: () => typeof (globalThis as { window?: Window }).window?.claude?.use === 'function',
};

async function safe(p: () => Promise<NetTransport | null>): Promise<NetTransport | null> {
  try {
    return await p();
  } catch {
    return null;
  }
}

/** Selection order of 3.2. `factories` is only for tests. */
export async function createTransport(opts: TransportOptions, factories: TransportFactories = realFactories): Promise<NetTransport | null> {
  switch (opts.mode) {
    case 'off':
      return null;
    case 'lan':
      return safe(() => factories.lan(opts));
    case 'room':
      return safe(() => factories.room(opts));
    case 'local':
      return safe(() => factories.local(opts));
    case 'auto': {
      if (!factories.inArtifact()) return safe(() => factories.lan(opts));
      return safe(() => factories.room(opts));
    }
    default:
      return null;
  }
}
