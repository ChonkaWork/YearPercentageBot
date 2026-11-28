// Hand-written subset of the artifact `room` capability (contract: artifact-capabilities room.d.ts).
// Only the presence arm, named rooms and the connection state are described; `emit`/`on` are never used.
interface ClaudeRoomPeer {
  peer: string;
  sameTab: boolean;
  isMe: boolean;
  kind: 'viewer' | 'agent';
  guest: boolean;
  by: string | null;
  presence: Readonly<Record<string, unknown>>;
  updatedAt: number;
}
interface ClaudeRoomError {
  code: string;
  message: string;
}
interface ClaudeRoomShared {
  presence(patch: Record<string, unknown>): Promise<void>;
  peers(): readonly ClaudeRoomPeer[];
  onPeers(handler: (change: { peers: readonly ClaudeRoomPeer[] }) => void, onError?: (e: ClaudeRoomError) => void): () => void;
  connected(): boolean;
  onConnection(handler: (connected: boolean) => void, onError?: (e: ClaudeRoomError) => void): () => void;
}
interface ClaudeNamedRoom extends ClaudeRoomShared {
  readonly name: string;
  leave(): Promise<void>;
}
interface ClaudeRoomNamespace extends ClaudeRoomShared {
  join(name: string): Promise<ClaudeNamedRoom>;
}
interface Window {
  claude?: { use?: (capability: string) => Promise<unknown> };
}
