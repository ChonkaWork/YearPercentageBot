// Stand-in of step 0: a box with the name. The art stream replaces this file.
import type { Hall } from '../shared/types.ts';
export function ResultArt({ won, hall, w }: { won: boolean; hall: Hall | null; w: number }) {
  return <span style={{ width: w, height: Math.round(w * 140 / 344), border: '1px solid', borderRadius: 4, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', fontSize: 9, flex: 'none' }}>{won ? 'won' : `lost ${hall}`}</span>;
}
