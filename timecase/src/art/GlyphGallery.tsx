// The throwaway page `?glyphs` (docs/PLAN.md 14, step 0): all sixteen glyphs at 24, 56 and 120 px. Not part of the app.
import type { ReactElement } from 'react';
import { ROSETTE_PATHS } from './rosettes';
import { SIGN_PATHS } from './signs';

function Glyph({ d, size }: { d: string; size: number }): ReactElement {
  return <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" style={{ background: '#eee', margin: 2 }}><path d={d} fill="#123" /></svg>;
}

export function GlyphGallery(): ReactElement {
  const all: [string, string][] = [...Object.entries(SIGN_PATHS), ...Object.entries(ROSETTE_PATHS)];
  return (
    <div data-testid="glyph-gallery" style={{ background: '#fff', color: '#000', height: '100dvh', overflow: 'auto', padding: 8 }}>
      {all.map(([id, d]) => (
        <div key={id} data-testid={`glyph-${id}`} style={{ display: 'inline-block', margin: 6, textAlign: 'center' }}>
          <b>{id}</b><br />
          {[24, 56, 120].map((s) => <Glyph key={s} d={d} size={s} />)}
        </div>
      ))}
    </div>
  );
}
