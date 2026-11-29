// Writes src/content/tiles.json from the compact list below. Run: node scripts/make-tiles.mjs
// One line = one tile, in value order (line 1 = value 1). A cell is a terrain letter plus an optional number of wisps.
// B bog, W wood, M moor, L lake, G grave, H garden (herbs).
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const SET_ID = 'mochari-1';
export const SPEC = `
B G
W H
M G
B W
B M
W M
B L
W L
M L
B B
W W
W W
M M
L L
B G1
L G1
B H1
W G1
M H1
B G1
L1 B
W1 B
L1 M
M1 W
L1 W
M1 L
M1 B
W1 M
B1 L
W1 B
B1 M
W1 L
B1 W
B1 B
W H2
M H2
B G2
B L2
W M2
G1 H2
`;

const NAMES = { B: 'bog', W: 'wood', M: 'moor', L: 'lake', G: 'grave', H: 'garden' };
const cell = (s) => {
  const t = NAMES[s[0]];
  const w = s.length > 1 ? Number(s.slice(1)) : 0;
  if (!t || ![0, 1, 2].includes(w)) throw new Error(`bad cell ${s}`);
  return { t, w };
};

export function build(spec = SPEC) {
  const lines = spec.trim().split('\n').map((l) => l.trim());
  return lines.map((l, i) => {
    const [a, b] = l.split(/\s+/);
    const value = i + 1;
    const wisps = cell(a).w + cell(b).w;
    const rarity = wisps === 0 ? 'common' : wisps === 1 ? 'uncommon' : 'rare';
    return { id: `t${String(value).padStart(2, '0')}`, value, a: cell(a), b: cell(b), rarity };
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const tiles = build();
  const here = dirname(fileURLToPath(import.meta.url));
  const body = tiles.map((t) => '    ' + JSON.stringify(t)).join(',\n');
  writeFileSync(join(here, '..', 'src', 'content', 'tiles.json'), `{\n  "v": 1,\n  "id": "${SET_ID}",\n  "tiles": [\n${body}\n  ]\n}\n`);
  const cells = {}, wisps = {};
  for (const t of tiles) for (const c of [t.a, t.b]) { cells[c.t] = (cells[c.t] ?? 0) + 1; wisps[c.t] = (wisps[c.t] ?? 0) + c.w; }
  console.log(`${tiles.length} tiles`, { cells, wisps });
}
