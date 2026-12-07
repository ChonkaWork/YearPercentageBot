// Curation of the «Гравюри» deck from Wikimedia Commons (public domain / CC0 only). Re-runnable.
//
//   npx tsx scripts/curate.ts search [workdir]     query the Commons API, keep public-domain files, write <workdir>/candidates.json
//   npx tsx scripts/curate.ts shortlist [workdir]  narrow the candidates down (aspect ratio, titles, a cap per query) -> shortlist.json
//   npx tsx scripts/curate.ts fetch  [workdir]     download the 640 px thumbnails of the shortlist (for looking at them, and for `build`)
//   npx tsx scripts/curate.ts build  [workdir]     for every pick of scripts/picks.json: download a thumbnail, crop to 5:7,
//                                                   write public/deck/<id>.webp, src/content/engravings.json, engravingTags.json
//
// Behind an HTTPS proxy run it with NODE_USE_ENV_PROXY=1 (Node 22.21+ then honours HTTPS_PROXY for fetch).
// Only commons.wikimedia.org (API) and upload.wikimedia.org (files) are contacted; requests are sequential with a pause.
// Downloaded files are data: they are only handed to ImageMagick `convert` (which reads a pixel image), never executed.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const UA = 'home-boardgame-curator/1.0 (private, non-commercial)';
const API = 'https://commons.wikimedia.org/w/api.php';
const root = join(import.meta.dirname, '..');
const cmd = process.argv[2] ?? 'search';
const work = process.argv[3] ?? join(root, '.curation');
mkdirSync(work, { recursive: true });
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
// The API takes a request every couple of seconds. The file host (upload.wikimedia.org) throttles a client address hard: after a
// few 429s it answers `Retry-After: 600` and keeps doing so while requests keep coming. So: one file at a time, 8 s apart, and a
// long, quiet rest (no probing) when it says so.
const PAUSE_MS = 2200;
const FILE_PAUSE_MS = 8000;
async function get(url: string, tries = 6): Promise<Response> {
  const file = new URL(url).hostname === 'upload.wikimedia.org';
  for (let i = 0; i < tries; i++) {
    const r = await fetch(url, { headers: { 'User-Agent': UA } });
    if (r.status === 429 || r.status >= 500) {
      const asked = Number(r.headers.get('retry-after')) || 10 * (i + 1);
      const rest = asked >= 300 ? 1800 : Math.min(120, asked + 5);
      console.error(`${r.status} from ${new URL(url).hostname} (${url.slice(-70)}) ${(await r.text()).slice(0, 160).replace(/\s+/g, " ")} resting ${rest} s`);
      await sleep(rest * 1000);
      continue;
    }
    await sleep(file ? FILE_PAUSE_MS : PAUSE_MS);
    return r;
  }
  throw new Error('giving up on ' + url);
}

// ---- 1. what to look for ----
// Each query is a CirrusSearch string in the File namespace. `incategory:` follows exact category names.
export const QUERIES: string[] = [
  'incategory:"Odilon Redon" lithograph',
  'incategory:"Lithographs by Odilon Redon"',
  'incategory:"Les Origines (Odilon Redon)"',
  'incategory:"Dans le rêve"',
  'incategory:"À Edgar Poe"',
  'incategory:"Le Songe"',
  'incategory:"La Tentation de saint Antoine (Redon)"',
  'incategory:"Gustave Doré" engraving',
  'incategory:"Works by Gustave Doré"',
  'incategory:"Gustave Doré illustrations for The Raven"',
  'incategory:"Gustave Doré illustrations for Idylls of the King"',
  'incategory:"Gustave Doré - Les Contes de Perrault"',
  'incategory:"Gustave Doré illustrations of Don Quixote"',
  'incategory:"Gustave Doré - The Rime of the Ancient Mariner"',
  'Grandville "Un autre monde"',
  'incategory:"Jean Ignace Isidore Gérard dit Grandville"',
  'incategory:"Kunstformen der Natur"',
  'Haeckel Kunstformen der Natur plate',
  'incategory:"Alchemical illustrations"',
  'alchemy engraving emblem symbol',
  'incategory:"Atalanta Fugiens"',
  'incategory:"Emblem books"',
  'incategory:"Emblemata"',
  'incategory:"Hieronymus Bosch" detail',
  'incategory:"Works by William Blake"',
  'William Blake Songs of Innocence relief etching',
  'Harry Clarke illustration Fairy Tales Hans Andersen',
  'Harry Clarke Edgar Allan Poe Tales of Mystery and Imagination',
  'incategory:"Fairy tale illustrations" engraving',
  'Victorian fairy tale illustration engraving moon',
  'Walter Crane illustration fairy',
  'Arthur Rackham illustration',
  'Edmund Dulac illustration',
  'Kay Nielsen illustration',
  'incategory:"Illustrations by John Tenniel"',
  'Tenniel Alice illustration',
  'incategory:"Illustrations by Gustave Doré" moon',
  'Albrecht Dürer woodcut Melencolia',
  'Dürer woodcut Apocalypse',
  'Goya Los caprichos',
  'Piranesi Carceri',
  'Max Klinger engraving',
  'Gustave Doré Paradise Lost',
  'Gustave Doré London pilgrimage',
  'Gustave Doré Divine Comedy Paradiso',
  'Hokusai woodblock print',
  'Hiroshige woodblock print night',
  'Vintage engraving lighthouse',
  'Vintage engraving key',
  'Vintage engraving clock',
  'Vintage engraving owl moon night',
  'Vintage engraving snail',
  'Vintage engraving butterfly moth',
  'Vintage engraving fish',
  'Vintage engraving ship sea',
  'Vintage engraving staircase',
  'Vintage engraving tree dream',
  'Vintage engraving cat',
  'Vintage engraving hand',
  'Vintage engraving eye',
  'Vintage engraving door',
  'Vintage engraving mirror',
  'Vintage engraving umbrella',
  'Vintage engraving candle',
  'Vintage engraving letter envelope',
  'Vintage engraving star constellation',
  'Vintage engraving cup',
  'Vintage engraving window',
  'Vintage engraving cloud',
  'Vintage engraving wave',
];

// queries per motif of the game: the deck must have something for every motif (one or two plain words, because every word narrows the search)
const MOTIF_WORDS: Record<string, string[]> = {
  moon: ['moon', 'crescent'], star: ['stars', 'comet'], cloud: ['clouds'], bird: ['owl', 'bird'], moth: ['moth', 'butterfly'], fish: ['fish'], wave: ['waves', 'sea storm'],
  boat: ['ship', 'boat'], umbrella: ['umbrella'], lighthouse: ['lighthouse'], key: ['key'], door: ['doorway', 'door'], window: ['window'], stairs: ['staircase', 'steps'],
  cup: ['goblet', 'teacup'], candle: ['candle', 'lamp'], clock: ['clock', 'hourglass'], mirror: ['mirror'], envelope: ['letter', 'messenger'], eye: ['eye'], hand: ['hand', 'hands'],
  cat: ['cat'], tree: ['tree', 'forest'], snail: ['snail', 'shell'],
};
for (const ws of Object.values(MOTIF_WORDS)) for (const w of ws) for (const kind of ['engraving', 'woodcut', 'illustration']) QUERIES.push(`${w} ${kind}`);

const PD = /(public domain|^pd\b|pd-|cc0|cc-zero|no known copyright|no restrictions|^pdm)/i;
const BAD = /(cc[- ]by|cc[- ]sa|attribution|gfdl|fair use|copyrighted|gnu free)/i;

interface Cand {
  title: string; page: string; thumb: string; w: number; h: number; mime: string;
  license: string; author: string; date: string; name: string; query: string;
}
const strip = (s: unknown) => String(s ?? '').replace(/<[^>]*>/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#039;/g, "'").replace(/\s+/g, ' ').trim();

async function search(): Promise<void> {
  const out: Record<string, Cand> = existsSync(join(work, 'candidates.json')) ? JSON.parse(readFileSync(join(work, 'candidates.json'), 'utf8')) : {};
  const doneFile = join(work, 'done.json');
  const done = new Set<string>(existsSync(doneFile) ? JSON.parse(readFileSync(doneFile, 'utf8')) : []);
  for (const q of QUERIES) {
    if (done.has(q)) continue;
    let offset = 0;
    for (let page = 0; page < (/ (engraving|woodcut|illustration)$/.test(q) ? 1 : 3); page++) {
      const p = new URLSearchParams({
        action: 'query', format: 'json', generator: 'search', gsrsearch: `${q} filetype:bitmap`, gsrnamespace: '6', gsrlimit: '50', gsroffset: String(offset),
        prop: 'imageinfo', iiprop: 'url|extmetadata|size|mime', iiurlwidth: '640',
        iiextmetadatafilter: 'LicenseShortName|License|Artist|ObjectName|DateTimeOriginal|DateTime|Restrictions',
      });
      let r: Response;
      try { r = await get(`${API}?${p}`); } catch (e) { console.error('!', q, String(e).slice(0, 80)); break; }
      if (!r.ok) { console.error('!', q, r.status); break; }
      const j = (await r.json()) as { query?: { pages?: Record<string, any> }; continue?: { gsroffset?: number } };
      let kept = 0;
      for (const pg of Object.values(j.query?.pages ?? {})) {
        const ii = pg.imageinfo?.[0];
        if (!ii) continue;
        const x = ii.extmetadata ?? {};
        const lic = strip(x.LicenseShortName?.value); const lic2 = strip(x.License?.value);
        const both = `${lic} ${lic2}`;
        if (BAD.test(both) || !(PD.test(lic) || PD.test(lic2))) continue;
        if (!/^image\/(jpeg|png)$/.test(ii.mime) || !ii.thumburl || ii.width < 400 || ii.height < 400) continue;
        if (String(x.Restrictions?.value ?? '').trim()) continue;
        out[pg.title] = {
          title: pg.title, page: ii.descriptionurl, thumb: ii.thumburl, w: ii.width, h: ii.height, mime: ii.mime,
          license: lic || lic2, author: strip(x.Artist?.value), date: strip(x.DateTimeOriginal?.value ?? x.DateTime?.value), name: strip(x.ObjectName?.value), query: q,
        };
        kept++;
      }
      console.log(`${q} [p${page}] -> +${kept}, ${Object.keys(out).length} total`);
      if (!j.continue?.gsroffset) break;
      offset = j.continue.gsroffset;
    }
    done.add(q);
    writeFileSync(join(work, 'candidates.json'), JSON.stringify(out, null, 1));
    writeFileSync(doneFile, JSON.stringify([...done]));
  }
}

// ---- 2. a shortlist to look at ----
/** upload.wikimedia.org is the file host; a standard 500 px thumbnail is enough for a 480 px card. */
function thumbUrl(x: Cand): string {
  const u = x.thumb.replace('thumb.wikimedia.org', 'upload.wikimedia.org').replace(/\?.*$/, '');
  if (x.w < 500) return u;                                                 // small originals are fetched as they are
  const m = u.match(/^(https:\/\/upload\.wikimedia\.org\/wikipedia\/commons)\/(?:thumb\/)?(\w\/\w\w)\/([^/]+)/);
  if (!m) return u;
  return `${m[1]}/thumb/${m[2]}/${m[3]}/500px-${m[3]}`;                    // the standard 500 px step: served from the thumbnail cache
}
const srcPath = (title: string): string => join(work, 'src', createHash('sha1').update(title).digest('hex').slice(0, 12) + '.src');
const SKIP_TITLE = /(nude|naked|nackt|akt\b|erotic|bathing|odalisque|corpse|execution|torture|massacre|title ?page|titelblatt|cover|binding|frontispiece|manuscript|portrait of|self-portrait|selbstbildnis|\bmap\b|coat of arms|signature|\bindex\b|table of contents|catalogue|advertis|poster|stamp|banknote|photograph)/i;

function shortlist(): void {
  const c: Record<string, Cand> = JSON.parse(readFileSync(join(work, 'candidates.json'), 'utf8'));
  const perQuery = new Map<string, number>();
  const out: Cand[] = [];
  const seenName = new Set<string>();
  for (const x of Object.values(c)) {
    const ratio = x.w / x.h;
    if (ratio < 0.5 || ratio > 1.3 || SKIP_TITLE.test(x.title) || SKIP_TITLE.test(x.name)) continue;
    const key = x.title.toLowerCase().replace(/\d+|\.\w+$|[^a-z]/g, '').slice(0, 40);   // near-duplicates: the same name with another number
    const n = perQuery.get(x.query) ?? 0;
    // the artists of the brief get a longer look; the motif queries and the other artists a shorter one
    const cap = / (engraving|woodcut|illustration)$/.test(x.query) ? 3 : /Redon|Grandville|Doré|Blake|Clarke|Haeckel|Kunstformen|Atalanta|Emblem/.test(x.query) ? 12 : 6;
    if (n >= cap) continue;
    if (seenName.has(key + x.author)) { if ((perQuery.get('dup:' + key) ?? 0) >= 2) continue; perQuery.set('dup:' + key, (perQuery.get('dup:' + key) ?? 0) + 1); }
    seenName.add(key + x.author);
    perQuery.set(x.query, n + 1);
    out.push(x);
  }
  // the artists of the brief first, the motif queries after them: `fetch` follows this order
  const motifQ = (x: Cand) => / (engraving|woodcut|illustration)$/.test(x.query);
  out.sort((a, b) => Number(motifQ(a)) - Number(motifQ(b)));
  writeFileSync(join(work, 'shortlist.json'), JSON.stringify(out, null, 1));
  console.log(`${out.length} of ${Object.keys(c).length} candidates shortlisted`);
}

async function fetchThumbs(): Promise<void> {
  const list: Cand[] = JSON.parse(readFileSync(join(work, 'shortlist.json'), 'utf8'));
  mkdirSync(join(work, 'src'), { recursive: true });
  // <workdir>/order.json (optional): indices into the shortlist, to fetch the most wanted first
  const order: number[] = existsSync(join(work, 'order.json')) ? JSON.parse(readFileSync(join(work, 'order.json'), 'utf8')) : list.map((_, i) => i);
  for (const x of order.map((i) => list[i])) {
    const f = srcPath(x.title);
    if (existsSync(f)) continue;
    try {
      const r = await get(thumbUrl(x));
      if (!r.ok) { console.error('!', x.title, r.status); continue; }
      writeFileSync(f, Buffer.from(await r.arrayBuffer()));
    } catch (e) { console.error('!', x.title, String(e).slice(0, 80)); }
  }
}

// ---- 3. the deck ----
/** `skip` keeps the slot (ids are positional) but leaves the file out of the deck, with the reason. */
interface Pick { title: string; motifs: string[]; manner: string; mood: string; focus?: string; skip?: string }
/** Commons' `date` field carries Wikidata markup (`1883 date QS:P571,+1883-00-00T00:00:00Z/9`) or the upload timestamp; keep the human part. */
export function cleanDate(d: string): string {
  const t = d.replace(/\s*date QS:.*$/, '').replace(/^(between) (\d{3,4}) and (\d{3,4})$/, '$2-$3').replace(/^from (\d{3,4}) until (\d{3,4})$/, '$1-$2').trim();
  return !t || /^\d{4}-\d\d-\d\d[ T]/.test(t) || /^not given/i.test(t) ? 'n.d.' : t;
}
export function cleanAuthor(a: string): string {
  const o = a.match(/^Original: ([^.]+)\./);
  return (o ? o[1] : a).replace(/\s*\(\d[\s\S]*$/, '').replace(/\s+/g, ' ').replace(/\.;/g, ';').trim() || 'unknown';
}
export const cleanTitle = (t: string): string => t.replace(/\s+(title|label) QS:.*$/, '').replace(/\s+/g, ' ').trim();
const cropArgs = (focus?: string) => ['-gravity', focus ?? 'center', '-resize', '480x672^', '-extent', '480x672'];

interface CardOut { id: string; title: string; author: string; date: string; page: string; license: string; motifs: string[]; manner: string; mood: string }

/** docs/CREDITS.md: the same list as the credits screen. */
function writeCredits(cards: CardOut[]): void {
  const cell = (s: string) => s.replace(/\|/g, '/').replace(/\s+/g, ' ').trim();
  const authors = new Map<string, number>();
  for (const c of cards) authors.set(c.author, (authors.get(c.author) ?? 0) + 1);
  const md = ['# Credits of the «Гравюри» deck', '',
    `${cards.length} images from [Wikimedia Commons](https://commons.wikimedia.org/), each of them marked there as public domain or CC0 (the licence text is copied from the file's \`extmetadata\` as it was when the deck was built). `
    + 'No CC-BY, CC-BY-SA or otherwise restricted file is used. The images are cropped to 5:7 and shrunk to 480 x 672 WebP; nothing else is changed in the file (the in-game tint is applied by the browser).', '',
    'The same list in machine-readable form, with the tags the game uses, is `src/content/engravings.json`; `scripts/curate.ts` rebuilds both.', '',
    '| # | Title | Author | Date | Licence | Commons page |', '|---|---|---|---|---|---|',
    ...cards.map((c) => `| ${c.id} | ${cell(c.title)} | ${cell(c.author)} | ${cell(c.date)} | ${cell(c.license)} | <${c.page}> |`), ''];
  writeFileSync(join(root, 'docs', 'CREDITS.md'), md.join('\n'));
}

async function build(): Promise<void> {
  const cands: Record<string, Cand> = JSON.parse(readFileSync(join(work, 'candidates.json'), 'utf8'));
  const picks: Pick[] = JSON.parse(readFileSync(join(root, 'scripts', 'picks.json'), 'utf8'));
  mkdirSync(join(root, 'public', 'deck'), { recursive: true });
  mkdirSync(join(work, 'src'), { recursive: true });
  const cards: unknown[] = []; const tags: unknown[] = [];
  let total = 0;
  for (const [i, p] of picks.entries()) {
    const c = cands[p.title];
    if (!c) { console.error('not a candidate:', p.title); continue; }
    const id = `e${String(i + 1).padStart(3, '0')}`;
    if (p.skip) { console.log('skip', id, p.title, '-', p.skip); continue; }
    const src = srcPath(p.title);
    if (!existsSync(src)) {
      const r = await get(thumbUrl(c));
      if (!r.ok) { console.error('!', p.title, r.status); continue; }
      writeFileSync(src, Buffer.from(await r.arrayBuffer()));
    }
    const dst = join(root, 'public', 'deck', `${id}.webp`);
    // quality is lowered until the file is small enough
    // ImageMagick's WebP delegate ignores -quality here, so it only crops (to PNG) and Pillow does the encoding
    const crop = join(work, 'crop.png');
    execFileSync('convert', [`${src}[0]`, '-auto-orient', '-colorspace', 'sRGB', ...cropArgs(p.focus), '-strip', crop], { stdio: 'pipe' });
    for (const q of [82, 74, 66, 58, 50, 42, 34, 26, 18]) {
      execFileSync('python3', ['-I', '-c', "import sys\nfrom PIL import Image\nImage.open(sys.argv[1]).convert('RGB').save(sys.argv[2], 'WEBP', quality=int(sys.argv[3]), method=6)", crop, dst, String(q)], { stdio: 'pipe' });
      if (statSync(dst).size <= 90 * 1024) break;
    }
    total += statSync(dst).size;
    const clean = (s: string) => s.replace(/^File:/, '');
    cards.push({
      id, file: `deck/${id}.webp`, title: cleanTitle(c.name || '') || clean(c.title).replace(/\.\w+$/, '').replace(/_/g, ' '),
      author: /Tales_of_Mystery_and_Imagination/.test(c.title) ? 'Harry Clarke (illustrations), Edgar Allan Poe (text)' : cleanAuthor(c.author || ''), date: cleanDate(c.date || ''), page: c.page, license: c.license,
      motifs: p.motifs, manner: p.manner, mood: p.mood,
    });
    tags.push({ id, motifs: p.motifs, manner: p.manner });
  }
  writeFileSync(join(root, 'src', 'content', 'engravings.json'), JSON.stringify(cards, null, 1) + '\n');
  writeFileSync(join(root, 'src', 'content', 'engravingTags.json'), JSON.stringify(tags) + '\n');
  writeCredits(cards as CardOut[]);
  console.log(`${cards.length} cards, ${(total / 1048576).toFixed(2)} MB`);
}

if (cmd === 'search') await search();
else if (cmd === 'shortlist') shortlist();
else if (cmd === 'fetch') await fetchThumbs();
else if (cmd === 'build') await build();
else console.error('usage: curate.ts search|shortlist|fetch|build [workdir]');
