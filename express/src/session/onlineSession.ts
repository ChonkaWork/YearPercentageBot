// STUB (WS3 implements, PLAN 2.4 and 6.2).
import type { Session, StorageLike } from '../shared/session';

export type WebSocketCtor = typeof WebSocket;

export function createOnlineSession(_o: { url: string; name: string; storage: StorageLike; WebSocket?: WebSocketCtor }):
  Session & { create(): void; join(code: string): void; debugCut(ms: number): void } {
  throw new Error('not implemented');
}
