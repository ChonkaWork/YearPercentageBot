// Placeholder so the client shell (onlineSession) can import `engine2/serialize` before V1 lands.
// V1 owns this file: on merge take V1's version (same exports).
import type { Game2State } from '../shared/types2';

export function encodeGame2(_g: Game2State): string { throw new Error('not implemented: encodeGame2'); }
/** Strict; null on anything malformed or inconsistent. */
export function decodeGame2(_text: string): Game2State | null { throw new Error('not implemented: decodeGame2'); }
