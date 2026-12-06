// The paper (docs/PLAN.md 4.1): one element of logical width 1440 px, any height, plain HTML. The paper kind gives the background, frame and stains.
import { forwardRef, useMemo, type CSSProperties, type ReactElement } from 'react';
import type { DocView } from '../../shared/types';
import { Blocks, type Changed } from './blocks';
import { hashSeed, mottling, paperGrain, woodGrain } from './textures';

interface Stain { k: 'ring' | 'blot' | 'fox' | 'smudge'; x: number; y: number; s: number; r: number }

/** Stains and ageing, from a seed (the node id), kept out of the text: edges and margins, low contrast. */
function stainsFor(paper: DocView['paper'], seed: string): Stain[] {
  let a = hashSeed(paper + seed) || 1;
  const next = (): number => { a = (Math.imul(a, 1664525) + 1013904223) >>> 0; return a / 4294967296; };
  const out: Stain[] = [];
  const edge = (): number => (next() < 0.5 ? 1 + next() * 5 : 94 - next() * 4);
  const n = paper === 'label' || paper === 'frame' ? 0 : paper === 'slip' ? 3 : 5;
  for (let i = 0; i < n; i++) {
    const k = (['fox', 'fox', 'blot', 'smudge', 'ring'] as const)[Math.floor(next() * 5)];
    out.push({ k, x: next() < 0.7 ? edge() : 10 + next() * 80, y: 3 + next() * 94, s: k === 'ring' ? 150 + next() * 70 : 20 + next() * 60, r: next() * 360 });
  }
  if (paper === 'letter' || paper === 'form' || paper === 'news') out.push({ k: 'ring', x: 84 + next() * 8, y: 6 + next() * 12, s: 190, r: next() * 360 });
  return out;
}

export interface DocPageProps { doc: DocView; seed: string; modern?: boolean; changed?: Changed }

export const DocPage = forwardRef<HTMLDivElement, DocPageProps>(function DocPage({ doc, seed, modern, changed }, ref): ReactElement {
  const stains = useMemo(() => stainsFor(doc.paper, seed), [doc.paper, seed]);
  const grain = useMemo(() => paperGrain(doc.paper === 'news' || doc.paper === 'ledger'), [doc.paper]);
  const mottle = useMemo(() => mottling(), []);
  const wood = useMemo(() => (doc.paper === 'frame' ? woodGrain() : ''), [doc.paper]);
  const style = { '--grain': grain ? `url(${grain})` : 'none', '--mottle': mottle ? `url(${mottle})` : 'none', '--wood': wood ? `url(${wood})` : 'none' } as CSSProperties;
  const leaf = doc.paper === 'leaf';
  const head = leaf ? doc.blocks.slice(0, 2) : [];
  const rest = leaf ? doc.blocks.slice(2) : doc.blocks;
  return (
    <div ref={ref} className={`doc-page paper-${doc.paper}${modern ? ' modern' : ''}`} lang="uk" style={style} data-paper={doc.paper} data-testid="doc-page">
      <div className="paper-decor" aria-hidden="true">
        {doc.paper === 'letter' ? <><i className="fold" style={{ top: '33.3%' }} /><i className="fold" style={{ top: '66.6%' }} /><i className="fold v" style={{ left: '50%' }} /></> : null}
        {doc.paper === 'map' ? <><i className="fold" style={{ top: '50%' }} /><i className="fold v" style={{ left: '50%' }} /></> : null}
        {doc.paper === 'form' && !modern ? <><i className="punch" style={{ top: '24%' }} /><i className="punch" style={{ top: '76%' }} /></> : null}
        {doc.paper === 'leaf' ? <i className="perf" /> : null}
        {doc.paper === 'slip' ? <><i className="punch slip-hole" /></> : null}
        {stains.map((s, i) => <i key={i} className={`stain ${s.k}`} style={{ left: `${s.x}%`, top: `${s.y}%`, width: s.s, height: s.s, transform: `translate(-50%,-50%) rotate(${s.r}deg)` }} />)}
      </div>
      <div className="doc-body">
        {leaf ? <div className="leaf-band"><Blocks blocks={head} changed={changed} /></div> : null}
        <Blocks blocks={rest} changed={changed} />
      </div>
    </div>
  );
});
