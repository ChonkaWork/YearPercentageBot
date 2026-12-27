// Stand-in of step 0: a box with the name. The art stream replaces this file.
import type { Hall } from '../shared/types.ts';
export function HallArt({ hall, w, h, dark }: { hall: Hall; w: number; h: number; dark?: boolean }) {
  return <span style={{ width: w, height: h, border: '1px solid', borderRadius: 4, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', fontSize: 9, flex: 'none' }}>{hall}{dark ? ' dark' : ''}</span>;
}
