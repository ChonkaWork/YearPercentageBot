// Stand-in of step 0 for the art page (`?debug&gallery`). The art stream replaces this file.
import { EXHIBITS } from '../content/exhibits.ts';
import { Exhibit } from './Exhibit.tsx';

export function Gallery() {
  return <main data-testid="gallery">{EXHIBITS.map((e) => <Exhibit key={e.id} id={e.id} state="awake" size={78} />)}</main>;
}
