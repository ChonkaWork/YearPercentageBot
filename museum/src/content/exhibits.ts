// The sixteen exhibits as data (docs/PLAN.md 2.9): five of each hall and the mammoth who walks. Names and characters: uk.ts.
import type { ExhibitDef, ExhibitId, Hall, NightNo } from '../shared/types.ts';

export const EXHIBITS: readonly ExhibitDef[] = [
  // Природа
  { id: 'boar', hall: 'nature', need: 4, from: 1, acts: [{ k: 'mess', n: 1, where: 'here' }] },
  { id: 'hedgehog', hall: 'nature', need: 9, from: 1, acts: [{ k: 'str', n: -1 }] },
  { id: 'bear', hall: 'nature', need: 14, from: 1, acts: [{ k: 'mess', n: 1, where: 'here' }, { k: 'str', n: -1 }] },
  { id: 'owl', hall: 'nature', need: 11, from: 2, acts: [{ k: 'drop', n: 1 }] },
  { id: 'pike', hall: 'nature', need: 12, from: 4, acts: [{ k: 'pep', n: -1, who: 'me' }] },
  // Старовина
  { id: 'armor', hall: 'antiq', need: 5, from: 1, acts: [{ k: 'coin', n: -1 }] },
  { id: 'baba', hall: 'antiq', need: 10, from: 1, acts: [{ k: 'mess', n: 1, where: 'here' }] },
  { id: 'portrait', hall: 'antiq', need: 14, from: 1, acts: [{ k: 'coin', n: -1 }, { k: 'mess', n: 1, where: 'here' }] },
  { id: 'cannon', hall: 'antiq', need: 13, from: 3, acts: [{ k: 'mess', n: 2, where: 'tidiest' }] },
  { id: 'jug', hall: 'antiq', need: 13, from: 5, acts: [{ k: 'drop', n: 1 }, { k: 'mess', n: 1, where: 'here' }] },
  // Побут
  { id: 'samovar', hall: 'home', need: 5, from: 1, acts: [{ k: 'mess', n: 1, where: 'here' }] },
  { id: 'phone', hall: 'home', need: 9, from: 1, acts: [{ k: 'mess', n: 1, where: 'tidiest' }] },
  { id: 'carpet', hall: 'home', need: 13, from: 1, acts: [{ k: 'mess', n: 1, where: 'here' }] },
  { id: 'clock', hall: 'home', need: 12, from: 2, acts: [{ k: 'rest', n: 1, where: 'all' }] },
  { id: 'featherbed', hall: 'home', need: 11, from: 4, acts: [{ k: 'pep', n: -1, who: 'both' }] },
  // the one who walks
  { id: 'mammoth', hall: null, need: 22, from: 6, acts: [{ k: 'mess', n: 1, where: 'here' }] },
];
export const EXHIBIT_IDS: readonly ExhibitId[] = EXHIBITS.map((e) => e.id);
const BY_ID = new Map(EXHIBITS.map((e) => [e.id, e]));
export function isExhibit(id: unknown): id is ExhibitId { return typeof id === 'string' && BY_ID.has(id); }
export function exhibitOf(id: ExhibitId): ExhibitDef {
  const e = BY_ID.get(id);
  if (!e) throw new Error(`no such exhibit: ${id}`);
  return e;
}
export function poolOf(hall: Hall, night: NightNo): ExhibitDef[] { return EXHIBITS.filter((e) => e.hall === hall && e.from <= night); }
