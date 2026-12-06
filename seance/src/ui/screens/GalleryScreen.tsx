// «Сонник» (`?gallery`, docs/PLAN.md 3.10): every fragment with its name, and a sample dream that changes on a button. No game state.
import { useState, type ReactElement } from 'react';
import { MannerTile, MotifTile, PaletteTile, VisionCard } from '../../art/Cards';
import { MANNER_IDS, MOTIF_IDS, PALETTE_IDS } from '../../content/features';
import { dreamCaption, MANNER_UK, MOTIF_UK, PALETTE_UK, UK } from '../../content/uk';
import { visionId } from '../../engine/ids';
import { rng } from '../../shared/rng';
import { Frame } from '../common/Frame';
import { galleryHref } from './TitleScreen';

const pickOf = <T,>(list: readonly T[], r: () => number): T => list[Math.min(list.length - 1, Math.floor(r() * list.length))];

/** The nth sample dream: a pure function of `n` and the page's own start, so that the button walks through different dreams. */
export function sampleDream(n: number, salt: number): { id: string; caption: string } {
  const r = rng((salt + n * 7919) >>> 0);
  const motif = pickOf(MOTIF_IDS, r);
  const palette = pickOf(PALETTE_IDS, r);
  const manner = pickOf(MANNER_IDS, r);
  const seed = Math.floor(r() * 1_000_000) + 1;
  return { id: visionId({ motif, palette, manner, seed }), caption: dreamCaption(motif, palette, manner) };
}

export function GalleryScreen(): ReactElement {
  const [salt] = useState(() => (Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0);
  const [n, setN] = useState(0);
  const dream = sampleDream(n, salt);
  return (
    <Frame testId="gallery-screen" className="gallery">
      <header className="gallery-head">
        <button type="button" className="btn btn-ghost gallery-back" data-testid="btn-gallery-back" onClick={() => location.assign(galleryHref(false))}>{UK.btnBack}</button>
        <h1>{UK.galleryTitle}</h1>
        <p className="note">{UK.galleryText}</p>
      </header>
      <section className="panel sample" data-testid="gallery-sample">
        <div className="sample-card" data-testid="gallery-dream" data-id={dream.id}><VisionCard key={dream.id} id={dream.id} label={dream.caption} /></div>
        <p className="sample-caption" data-testid="gallery-caption">{dream.caption}</p>
        <button type="button" className="btn primary" data-testid="btn-gallery-random" onClick={() => setN((x) => x + 1)}>{UK.galleryRandom}</button>
      </section>
      <section className="panel">
        <h2 className="sec">{UK.rowMotif}</h2>
        <ul className="frag-grid" data-testid="gallery-motifs">
          {MOTIF_IDS.map((id) => <li key={id} className="frag"><span className="frag-tile"><MotifTile id={id} label={MOTIF_UK[id]} /></span><span className="frag-name">{MOTIF_UK[id]}</span></li>)}
        </ul>
      </section>
      <section className="panel">
        <h2 className="sec">{UK.rowPalette}</h2>
        <ul className="frag-grid" data-testid="gallery-palettes">
          {PALETTE_IDS.map((id) => <li key={id} className="frag"><span className="frag-tile"><PaletteTile id={id} label={PALETTE_UK[id]} /></span><span className="frag-name">{PALETTE_UK[id]}</span></li>)}
        </ul>
      </section>
      <section className="panel">
        <h2 className="sec">{UK.rowManner}</h2>
        <ul className="frag-grid wide" data-testid="gallery-manners">
          {MANNER_IDS.map((id) => (
            <li key={id} className="frag"><span className="frag-tile"><MannerTile id={id} label={MANNER_UK[id].name} /></span><span className="frag-name">{MANNER_UK[id].name}</span><span className="frag-about">{MANNER_UK[id].about}</span></li>
          ))}
        </ul>
      </section>
    </Frame>
  );
}
