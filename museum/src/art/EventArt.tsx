// Stand-in of step 0: a box with the name. The art stream replaces this file.
import type { EventId } from '../shared/types.ts';
export function EventArt({ id, size }: { id: EventId; size: number }) {
  return <span style={{ width: size, height: size, border: '1px solid', borderRadius: 4, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', fontSize: 9, flex: 'none' }}>{id}</span>;
}
