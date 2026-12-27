// Who each of the sixty looks like. Pure data: portraitOf(id) is the same every time.
// Every person is tuned by hand so that the face and the nickname make one joke; a hash fills the small things left open.
import { PEOPLE_UK, type Mood } from '../../content/theme/names.ts';
import type { CardId, Role } from '../../shared/types.ts';

export type Skin = 0 | 1 | 2 | 3;
export type HairColor = 0 | 1 | 2 | 3; // black, dark brown, chestnut, grey
export type Cloth = 0 | 1 | 2 | 3 | 4; // wool, clay, slate, moss, soot
export type Head = 'round' | 'long' | 'broad';
export type Build = 'slim' | 'mid' | 'stout';
export type Age = 'child' | 'adult' | 'old';
export type Hair = 'cap' | 'tufts' | 'long' | 'braids' | 'knot' | 'curls' | 'buns' | 'pigtails' | 'messy' | 'bowl' | 'tail' | 'wet';
export type Hat = 'none' | 'band' | 'straw' | 'cap' | 'kerchief' | 'knit' | 'flower' | 'boat' | 'holed' | 'borrowed';
export type Facial = 'none' | 'mous' | 'beard' | 'longbeard' | 'stubble' | 'handlebar';
export type Trim = 'none' | 'v' | 'belt' | 'beads';
/** Changes to the face on top of the mood. */
export type Eyes = 'wink' | 'content' | 'tired' | 'squint' | 'side' | 'up';
export type Mouth = 'blow' | 'wobble' | 'tongue' | 'sealed' | 'chew';
export type Prop =
  | 'arrow' | 'drips' | 'reeds' | 'patch' | 'frog' | 'hush' | 'tar' | 'duck' | 'grass'
  | 'count' | 'needle' | 'unravel' | 'string' | 'measure' | 'threads' | 'frost' | 'manybeads' | 'lamp'
  | 'salt' | 'spoon' | 'crumbs' | 'pot' | 'stink' | 'bowl' | 'lidpot' | 'fish' | 'burnt' | 'soot'
  | 'stop' | 'ear' | 'question' | 'chin' | 'heart' | 'tears' | 'shout' | 'nightstar'
  | 'smoke' | 'ash' | 'heat' | 'pillow' | 'flint' | 'bandage' | 'campfire' | 'log';
/** What happens to the craft's own thing: flipped paddle, dead torch, no shawl. */
export type Tool = 'normal' | 'flipped' | 'out' | 'none';

export interface PortraitSpec {
  role: Role;
  look: 'f' | 'm' | null;
  mood: Mood;
  skin: Skin;
  hair: Hair;
  hairColor: HairColor;
  hat: Hat;
  facial: Facial;
  head: Head;
  build: Build;
  age: Age;
  cloth: Cloth;
  trim: Trim;
  nose: 0 | 1 | 2;
  cheeks: boolean;
  earring: boolean;
  eyes: Eyes | null;
  mouth: Mouth | null;
  tilt: number;
  tool: Tool;
  props: Prop[];
}

export function fnv1a(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  return h >>> 0;
}

const FIRST: [Role, number][] = [['r1', 1], ['r2', 15], ['r3', 28], ['r4', 40], ['r5', 50]];
/** p01..p14 are boat people, p15..p27 weavers, p28..p39 cooks, p40..p49 storytellers, p50..p60 fire keepers. */
export function roleOfPerson(id: CardId): Role {
  const n = Number(id.slice(1));
  return FIRST.reduce<Role>((role, [r, from]) => (n >= from ? r : role), 'r1');
}

type Tune = Partial<Omit<PortraitSpec, 'role' | 'look'>> & { g?: 'f' | 'm' };
type Row = [skin: Skin, hairColor: HairColor, hair: Hair, cloth: Cloth, more?: Tune];

// The twelve faces of the approved sketch (p01 p03 p05 p15 p20 p28 p31 p40 p41 p50 p51 p58) keep their sketched parts.
const PEOPLE: Record<CardId, Row> = {
  // boat people
  p01: [1, 1, 'curls', 1, { trim: 'v' }],
  p02: [3, 0, 'pigtails', 2, { g: 'f', tool: 'flipped', eyes: 'side', props: ['arrow'], trim: 'belt' }],
  p03: [0, 2, 'cap', 3, { hat: 'cap', trim: 'belt', head: 'broad' }],
  p04: [2, 0, 'wet', 4, { build: 'slim', head: 'long', props: ['drips'], trim: 'v' }],
  p05: [2, 0, 'cap', 0, { hat: 'straw', trim: 'beads', head: 'broad' }],
  p06: [0, 2, 'bowl', 2, { g: 'm', facial: 'beard', build: 'stout', head: 'broad', props: ['reeds'], trim: 'none' }],
  p07: [1, 1, 'messy', 3, { g: 'm', hat: 'holed', props: ['patch'], facial: 'stubble' }],
  p08: [0, 2, 'pigtails', 0, { g: 'f', age: 'child', props: ['frog'], eyes: 'up', trim: 'v' }],
  p09: [2, 0, 'long', 2, { hat: 'flower', build: 'slim', head: 'long', eyes: 'content', props: ['hush'], trim: 'none' }],
  p10: [3, 0, 'cap', 4, { hat: 'boat', facial: 'handlebar', build: 'stout', head: 'broad', trim: 'beads' }],
  p11: [1, 1, 'messy', 4, { g: 'm', facial: 'stubble', eyes: 'tired', props: ['tar'], trim: 'none', head: 'long' }],
  p12: [2, 1, 'tail', 3, { age: 'child', hat: 'band', props: ['duck'], trim: 'none' }],
  p13: [3, 0, 'long', 0, { g: 'm', hat: 'straw', eyes: 'content', tilt: 8, props: ['grass'], trim: 'v' }],
  p14: [0, 2, 'wet', 1, { g: 'm', age: 'child', props: ['drips'], trim: 'belt', cheeks: true }],
  // weavers
  p15: [0, 0, 'braids', 1, { hat: 'band' }],
  p16: [1, 3, 'buns', 2, { g: 'f', age: 'old', hat: 'none', props: ['count'] }],
  p17: [0, 2, 'knot', 3, { props: ['needle'], head: 'long' }],
  p18: [2, 0, 'bowl', 2, { g: 'm', mood: 'grumpy', facial: 'beard', props: ['unravel'], head: 'broad', build: 'stout' }],
  p19: [3, 0, 'pigtails', 1, { g: 'f', mouth: 'tongue', earring: true, hat: 'band' }],
  p20: [3, 0, 'knot', 1, { cheeks: true }],
  p21: [0, 3, 'cap', 4, { g: 'm', age: 'old', facial: 'mous', props: ['string'], eyes: 'up', head: 'long' }],
  p22: [1, 0, 'buns', 0, { g: 'f', hat: 'flower', earring: true, eyes: null }],
  p23: [2, 1, 'bowl', 3, { g: 'm', hat: 'cap', eyes: 'squint', props: ['measure'], build: 'slim' }],
  p24: [0, 2, 'messy', 2, { props: ['threads'], head: 'round' }],
  p25: [1, 0, 'messy', 1, { g: 'm', tool: 'none', props: ['frost'], build: 'slim', trim: 'none', cloth: 4 }],
  p26: [3, 1, 'curls', 3, { hat: 'borrowed', props: ['manybeads'] }],
  p27: [2, 0, 'tail', 4, { g: 'm', eyes: 'squint', props: ['lamp'], facial: 'mous' }],
  // cooks
  p28: [1, 2, 'curls', 2, { trim: 'belt', head: 'broad' }],
  p29: [2, 1, 'long', 3, { g: 'f', hat: 'kerchief', props: ['salt'], trim: 'v', eyes: 'content' }],
  p30: [0, 1, 'cap', 1, { g: 'm', facial: 'stubble', build: 'stout', head: 'broad', props: ['spoon'], trim: 'none' }],
  p31: [2, 3, 'tufts', 4, { g: 'm', age: 'old', facial: 'mous', trim: 'v', head: 'broad' }],
  p32: [3, 0, 'messy', 0, { age: 'child', mouth: 'chew', props: ['crumbs', 'bowl'], trim: 'none', cheeks: true }],
  p33: [0, 2, 'buns', 2, { g: 'f', hat: 'kerchief', props: ['pot'], trim: 'belt' }],
  p34: [1, 3, 'buns', 3, { g: 'f', age: 'old', hat: 'kerchief', props: ['stink'], trim: 'beads', head: 'long' }],
  p35: [2, 1, 'tail', 1, { g: 'm', build: 'slim', head: 'long', mouth: 'chew', props: ['bowl'], trim: 'v' }],
  p36: [0, 0, 'bowl', 2, { g: 'm', hat: 'band', props: ['lidpot'], trim: 'none' }],
  p37: [3, 0, 'knot', 0, { g: 'f', eyes: 'wink', mouth: 'sealed', earring: true, props: ['hush'], trim: 'beads' }],
  p38: [1, 0, 'curls', 3, { g: 'm', facial: 'mous', build: 'stout', head: 'broad', props: ['fish'], trim: 'belt' }],
  p39: [2, 2, 'braids', 0, { g: 'f', hat: 'kerchief', props: ['burnt', 'soot'] }],
  // storytellers
  p40: [1, 3, 'tufts', 3, { g: 'm', age: 'old', trim: 'beads', head: 'long' }],
  p41: [0, 3, 'cap', 1, { g: 'm', age: 'old', hat: 'cap', trim: 'v', cheeks: true }],
  p42: [2, 2, 'long', 4, { g: 'f', mood: 'talk', hat: 'band', props: ['stop'], trim: 'v', earring: true }],
  p43: [3, 1, 'braids', 2, { hat: 'kerchief', props: ['ear'], trim: 'beads' }],
  p44: [0, 1, 'tufts', 3, { props: ['question', 'chin'], facial: 'mous', head: 'round' }],
  p45: [1, 0, 'bowl', 1, { g: 'm', facial: 'handlebar', props: ['heart'], trim: 'belt', build: 'stout' }],
  p46: [3, 3, 'long', 0, { g: 'm', age: 'old', facial: 'longbeard', hat: 'band', head: 'long' }],
  p47: [2, 0, 'messy', 1, { build: 'stout', head: 'broad', tilt: -8, props: ['tears'], trim: 'v', facial: 'stubble' }],
  p48: [0, 2, 'buns', 2, { g: 'f', hat: 'knit', eyes: 'wink', props: ['nightstar'], trim: 'none' }],
  p49: [1, 1, 'curls', 3, { g: 'f', hat: 'flower', props: ['shout'], earring: true, trim: 'beads' }],
  // fire keepers
  p50: [1, 1, 'long', 2, { g: 'f', hat: 'band', trim: 'beads', head: 'round' }],
  p51: [0, 2, 'cap', 3, { g: 'm', trim: 'v', head: 'round' }],
  p52: [2, 1, 'tail', 0, { g: 'm', mouth: 'blow', props: ['ash', 'soot'], trim: 'v' }],
  p53: [0, 3, 'cap', 1, { g: 'm', age: 'old', hat: 'knit', facial: 'beard', eyes: 'content', props: ['heat'], head: 'broad', build: 'stout' }],
  p54: [1, 2, 'braids', 4, { g: 'f', tool: 'out', trim: 'belt' }],
  p55: [2, 0, 'long', 0, { g: 'f', tilt: 17, props: ['pillow'], trim: 'none' }],
  p56: [3, 0, 'messy', 3, { g: 'm', facial: 'stubble', props: ['flint', 'question'], head: 'long', trim: 'v' }],
  p57: [1, 1, 'bowl', 2, { mouth: 'wobble', props: ['bandage'], trim: 'belt' }],
  p58: [3, 0, 'knot', 0, { g: 'm', trim: 'belt', head: 'round', props: ['smoke'] }],
  p59: [2, 1, 'pigtails', 4, { hat: 'band', earring: true, props: ['campfire'], trim: 'v' }],
  p60: [0, 2, 'curls', 3, { g: 'm', facial: 'beard', build: 'stout', head: 'broad', props: ['log'], trim: 'none' }],
};

export function portraitOf(id: CardId): PortraitSpec {
  const row = PEOPLE[id];
  if (!row) throw new Error(`no portrait for ${id}`);
  const [skin, hairColor, hair, cloth, more = {}] = row;
  const { g, ...tune } = more;
  const h = fnv1a(id);
  const person = PEOPLE_UK[id]!;
  return {
    role: roleOfPerson(id),
    look: person.look ?? g ?? null,
    mood: person.mood ?? 'calm',
    skin, hairColor, hair, cloth,
    hat: 'none',
    facial: 'none',
    head: (['round', 'long', 'broad'] as const)[(h >>> 7) % 3]!,
    build: 'mid',
    age: 'adult',
    trim: 'none',
    nose: ((h >>> 21) % 3) as 0 | 1 | 2,
    cheeks: (h >>> 23) % 3 === 0,
    earring: false,
    eyes: null,
    mouth: null,
    tilt: 0,
    tool: 'normal',
    props: [],
    ...tune,
  };
}
