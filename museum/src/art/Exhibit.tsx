// Stand-in of step 0: a box with the name. The art stream replaces this file.
import type { ExhibitId } from '../shared/types.ts';
export function Exhibit({ id, state, size }: { id: ExhibitId; state: 'awake' | 'fresh' | 'act' | 'back'; size: number }) {
  return <span style={{ width: size, height: size, border: '1px solid', borderRadius: 4, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', fontSize: 9, flex: 'none' }}>{id} {state}</span>;
}
