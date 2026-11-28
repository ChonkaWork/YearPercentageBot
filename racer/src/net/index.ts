// WS0 stub. WS5 owns this file from here on and adds the real transport selection (3.2).
import type { NetTransport, TransportOptions } from './transport';

export * from './transport';
export * from './session';

export function createTransport(opts: TransportOptions): Promise<NetTransport | null> {
  void opts;
  return Promise.resolve(null);
}
