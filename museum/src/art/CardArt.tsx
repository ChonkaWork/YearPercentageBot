// Stand-in of step 0: a box with the name. The art stream replaces this file.
import type { CardId } from '../shared/types.ts';
export function CardArt({ id, w }: { id: CardId; w: number }) {
  return <span style={{ width: w, height: Math.round(w * 0.7), border: '1px solid', borderRadius: 4, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', fontSize: 9, flex: 'none' }}>{id}</span>;
}
