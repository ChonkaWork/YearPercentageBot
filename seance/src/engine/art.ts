// The art deck's catalogue as the engine sees it: the tags of every engraving (src/content/engravingTags.json, written by
// scripts/curate.ts together with the credits in engravings.json). Kept apart from the credits so that the rules carry only tags.
// The client's entry chunk does not import this file: a card is drawn from its id alone (`parseArtVision` in ids.ts).
import tags from '../content/engravingTags.json';
import type { ArtFragments, Fragments } from './match.ts';
import { parseArtVision, parseVision } from './ids.ts';
import type { ArtId, MannerId, MotifId } from '../shared/types.ts';

export interface ArtTags { id: ArtId; motifs: MotifId[]; manner: MannerId }
export const ART_TAGS: readonly ArtTags[] = tags as ArtTags[];
export const ART_IDS: readonly ArtId[] = ART_TAGS.map((t) => t.id);
const BY_ID = new Map<ArtId, ArtTags>(ART_TAGS.map((t) => [t.id, t]));

export const isArtId = (id: unknown): id is ArtId => typeof id === 'string' && BY_ID.has(id);
export const artTags = (id: ArtId): ArtTags | undefined => BY_ID.get(id);

/** The features of a sent dream of either kind: what the checker, the bots and the medium model compare with the memories. */
export function dreamOf(id: string): Fragments | ArtFragments {
  const a = parseArtVision(id);
  if (a) {
    const t = BY_ID.get(a.art);
    if (!t) throw new Error('unknown engraving ' + a.art);
    return { motifs: t.motifs, palette: a.palette, manner: t.manner, art: a.art };
  }
  const v = parseVision(id);
  if (!v) throw new Error('bad dream id ' + id);
  return v;
}

/** True for an id of the art deck that names an engraving which exists. */
export function validArtVision(id: string): boolean {
  const a = parseArtVision(id);
  return !!a && BY_ID.has(a.art);
}
