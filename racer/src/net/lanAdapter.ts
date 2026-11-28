// WS0 stub. WS12 replaces this file with the real WebSocket adapter (3.11).
import type { NetTransport, TransportOptions } from './transport';

export function createLanTransport(_opts: TransportOptions): Promise<NetTransport | null> {
  return Promise.resolve(null);
}
