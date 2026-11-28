export interface Flags {
  debug: boolean;
  net: 'auto' | 'lan' | 'room' | 'local' | 'off';
  lag: number;
  jitter: number;
  drop: number;
  slot: string; // '' or [a-z0-9]{1,8}
  harness: '' | 'render';
  track: string; // harness track id, '' = default
  seed: number | null;
}

const NET_MODES = ['auto', 'lan', 'room', 'local', 'off'] as const;

function num(v: string | null, lo: number, hi: number): number {
  if (v === null) return 0;
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : 0;
}

/** Pure parser for the URL query string (2.9). Never throws. */
export function parseFlags(search: string): Flags {
  const q = new URLSearchParams(search);
  const net = q.get('net');
  const slot = q.get('slot') ?? '';
  const seedRaw = q.get('seed');
  const seedNum = seedRaw === null || seedRaw === '' ? NaN : Number(seedRaw);
  const track = q.get('track') ?? '';
  return {
    debug: q.has('debug'),
    net: (NET_MODES as readonly string[]).includes(net ?? '') ? (net as Flags['net']) : 'auto',
    lag: num(q.get('lag'), 0, 5000),
    jitter: num(q.get('jitter'), 0, 5000),
    drop: num(q.get('drop'), 0, 1),
    slot: /^[a-z0-9]{1,8}$/.test(slot) ? slot : '',
    harness: q.get('harness') === 'render' ? 'render' : '',
    track: /^[a-z]{1,12}-[1-3]$/.test(track) ? track : '',
    seed: Number.isFinite(seedNum) ? seedNum >>> 0 : null,
  };
}

export const flags: Flags = parseFlags(typeof location === 'undefined' ? '' : location.search);
