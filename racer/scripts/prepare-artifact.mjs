// Turns dist/index.html into dist/artifact.html: the same page without the
// <html>/<head>/<body> wrapper, for hosts that supply their own document skeleton
// (e.g. publishing as a claude.ai Artifact). Also writes dist/artifact-files.json,
// the list of supporting files the page needs (assets, favicon, manifest, icon).
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const dist = new URL('../dist/', import.meta.url).pathname;
const html = readFileSync(join(dist, 'index.html'), 'utf8');
const head = html.match(/<head>([\s\S]*?)<\/head>/i)?.[1] ?? '';
const body = html.match(/<body>([\s\S]*?)<\/body>/i)?.[1] ?? '';
const keep = head
  .split('\n')
  .map((l) => l.trim())
  .filter((l) => l && !/^<meta charset|^<meta name="viewport"/i.test(l));
const title = keep.find((l) => l.startsWith('<title>'));
const rest = keep.filter((l) => l !== title);
writeFileSync(join(dist, 'artifact.html'), [title, ...rest, body.trim()].join('\n') + '\n');

const files = [
  'favicon.svg',
  'manifest.webmanifest',
  'icon.svg',
  ...readdirSync(join(dist, 'assets')).map((f) => `assets/${f}`),
  ...readdirSync(join(dist, 'music'))
    .filter((f) => f.endsWith('.mp3') || f === 'CREDITS.md')
    .map((f) => `music/${f}`),
];
writeFileSync(join(dist, 'artifact-files.json'), JSON.stringify(files, null, 2));
console.log(`artifact.html written, ${files.length} supporting files`);
