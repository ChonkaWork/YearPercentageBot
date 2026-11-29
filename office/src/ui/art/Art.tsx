import type { ReactElement } from 'react';
import { DeptGlyph } from './glyphs';
import { DEPT_COLOR } from './kit';
import { ART } from './index';
import type { Dept } from '../../shared/types';

const warned = new Set<string>();

/** One 64x64 picture. `dept` colours the main shape and is the fallback glyph. */
export function Art({ id, dept }: { id: string; dept: Dept | null }): ReactElement {
  const C = ART[id];
  const color = dept ? DEPT_COLOR[dept] : '#8a97a3';
  if (!C) {
    if (import.meta.env?.DEV && !warned.has(id)) { warned.add(id); console.warn(`no icon for ${id}`); }
    return <div className="art-fallback">{dept ? <DeptGlyph dept={dept} size={28} /> : null}</div>;
  }
  return <svg className="art" viewBox="0 0 64 64" aria-hidden="true" focusable="false"><C c={color} /></svg>;
}
