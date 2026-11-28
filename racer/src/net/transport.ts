export type Unsub = () => void;
export interface NetPeer {
  peer: string;
  self: boolean;
  presence: Readonly<Record<string, unknown>>;
  updatedAt: number;
}
export interface NetRoom {
  readonly name: string | null; // null = lobby
  setPresence(patch: Record<string, unknown>): void; // fire-and-forget; null value removes a key; never throws
  peers(): readonly NetPeer[];
  onPeers(cb: (peers: readonly NetPeer[]) => void): Unsub;
  connected(): boolean;
  onConnection(cb: (connected: boolean) => void): Unsub;
  onEnded(cb: (code: string) => void): Unsub; // room lost (terminal or join failure after reconnect)
  leave(): void;
}
export interface NetTransport {
  readonly kind: 'lan' | 'room' | 'local' | 'memory';
  readonly lobby: NetRoom;
  join(name: string): Promise<NetRoom>; // rejects with Error(code)
  now(): number; // ms; performance.now() or the memory hub's virtual clock
  dispose(): void;
}
export interface TransportOptions {
  mode: 'auto' | 'lan' | 'room' | 'local' | 'off';
  lag?: number;
  jitter?: number;
  drop?: number;
  wsUrl?: string;
}
