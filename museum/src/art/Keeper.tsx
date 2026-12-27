// Stand-in of step 0: a box with the name. The art stream replaces this file.
import type { Keeper as KeeperId } from '../shared/types.ts';
export function Keeper({ id, mood, size }: { id: KeeperId; mood: 'calm' | 'glad' | 'doze'; size: number }) {
  return <span style={{ width: size, height: size, border: '1px solid', borderRadius: 4, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', fontSize: 9, flex: 'none' }}>{id} {mood}</span>;
}
