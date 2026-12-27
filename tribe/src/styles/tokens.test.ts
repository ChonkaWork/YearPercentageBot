import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { LURE_LOOK, PALETTE, ROLE_LOOK } from '../content/theme/look.ts';

const css = readFileSync(new URL('./tokens.css', import.meta.url), 'utf8');
const token = (name: string): string | undefined => new RegExp(`--${name}:\\s*(#[0-9A-Fa-f]{6})`).exec(css)?.[1];
const kebab = (k: string): string => k.replace(/([a-z])([A-Z0-9])/g, '$1-$2').toLowerCase();

describe('tokens.css', () => {
  it('says what look.ts says', () => {
    for (const [key, value] of Object.entries(PALETTE)) {
      if (typeof value === 'string') expect(token(kebab(key)), key).toBe(value);
    }
    for (const [role, look] of Object.entries(ROLE_LOOK)) {
      expect([token(role), token(`${role}-dark`), token(`${role}-on`)], role).toEqual([look.color, look.dark, look.on]);
    }
    expect([token('lure'), token('lure-dark')]).toEqual([LURE_LOOK.color, LURE_LOOK.dark]);
  });
});
