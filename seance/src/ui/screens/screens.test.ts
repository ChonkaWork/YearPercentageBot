import { describe, expect, it } from 'vitest';
import { parseMemory, parseVision } from '../../engine/ids.ts';
import { memorySvg, visionSvg } from '../../art/render.ts';
import { HOWTO_DREAM, HOWTO_MEMORY, HOWTO_SPREAD } from './HowToSheet.tsx';
import { sampleDream } from './GalleryScreen.tsx';

describe('how-to pictures', () => {
  it('the fixed ids are real cards (plan 3.10) and the spread has six different photographs', () => {
    expect(HOWTO_MEMORY).toBe('m-clock-key-ink-honey-ring-1');
    expect(HOWTO_DREAM).toBe('v-moon-sea-ring-1');
    expect(parseVision(HOWTO_DREAM)).not.toBeNull();
    for (const id of HOWTO_SPREAD) { expect(parseMemory(id), id).not.toBeNull(); expect(memorySvg(id)).toContain('<svg'); }
    expect(new Set(HOWTO_SPREAD).size).toBe(6);
    expect(visionSvg(HOWTO_DREAM)).toContain('<svg');
  });
});

describe('gallery', () => {
  it('sample dreams are always valid cards and differ from one press to the next', () => {
    const seen = new Set<string>();
    for (let n = 0; n < 40; n++) { const d = sampleDream(n, 12345); expect(parseVision(d.id)).not.toBeNull(); expect(d.caption.split(' · ')).toHaveLength(3); seen.add(d.id); }
    expect(seen.size).toBe(40);
  });
});
