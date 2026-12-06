// The finale of docs/PLAN.md 11 as a pure script: `finaleScript(view)` lists the timed steps, `frameAt(script, t)` says what is on screen at `t` ms.
// `Finale.tsx` only draws frames. Under reduced motion the script is the last step alone.
import { UK } from '../content/uk';
import type { GameView } from '../shared/types';

export const CANDLE_STEP_MS = 150;     // each notch left lights up
export const PHOTOS_AT_MS = 1400;      // the photographs begin to fly in
export const PHOTO_STEP_MS = 350;
export const PHOTO_SETTLE_MS = 400;
export const FLIP_MS = 500;            // an unfound memory turns over
export const STAR_STEP_MS = 300;
export const WORDS_GAP_MS = 800;       // between the stars (or the lost line) and the ghost's title
export const LETTER_MS = 35;
export const RESULT_GAP_MS = 1200;     // after the last letter
const MAX_LETTERS_MS = 2000;

export type FinaleStepKind = 'dim' | 'photos' | 'stars' | 'words' | 'result';
export interface FinaleStep { kind: FinaleStepKind; at: number; ms: number }

export interface FinaleScript {
  won: boolean;
  stars: number;
  candleLeft: number;
  candleMax: number;
  /** One entry per photograph, in the order they fly in: found ones in play order, a memory never found comes last. */
  photos: { round: number; found: boolean; visions: number }[];
  /** The line of 3.9 / 11.4 and the time one letter takes. */
  line: string;
  letterMs: number;
  steps: FinaleStep[];
  starsAt: number;
  wordsAt: number;
  resultAt: number;
  totalMs: number;
  reduced: boolean;
}

export function lastWordsLine(v: GameView): string {
  const r = v.result;
  if (!r) return '';
  const lines = UK.lastWords[r.stars] ?? UK.lastWords[0];
  return lines[Math.max(0, Math.min(lines.length - 1, r.words))] ?? lines[0];
}

/** The script for a finished game. `reduced`: only the result step, at once. */
export function finaleScript(v: GameView, reduced = false): FinaleScript {
  const r = v.result;
  if (!r) throw new Error('finaleScript needs a finished game');
  const won = r.outcome === 'won';
  const stars = r.stars;
  const line = lastWordsLine(v);
  const letterMs = Math.max(8, Math.min(LETTER_MS, Math.floor(MAX_LETTERS_MS / Math.max(1, line.length))));

  // the photographs of the night: the rounds that were found, then (a lost game only) the one that never was
  const rounds = v.rounds.map((rd, i) => ({ round: i, found: rd.found, visions: rd.visions.length })).filter((p) => p.found || p.visions > 0 || !won);
  const photos = [...rounds.filter((p) => p.found), ...rounds.filter((p) => !p.found)];
  const hasUnfound = photos.some((p) => !p.found);

  const dimMs = won ? Math.max(1, r.candleLeft) * CANDLE_STEP_MS : 600;
  const photosEnd = PHOTOS_AT_MS + photos.length * PHOTO_STEP_MS + PHOTO_SETTLE_MS + (hasUnfound ? FLIP_MS : 0);
  const starsAt = photosEnd;
  const starsEnd = starsAt + (won ? Math.max(1, stars) * STAR_STEP_MS + STAR_STEP_MS : STAR_STEP_MS);
  const wordsAt = starsEnd + WORDS_GAP_MS;
  const wordsEnd = wordsAt + line.length * letterMs;
  const resultAt = wordsEnd + RESULT_GAP_MS;

  if (reduced) {
    return { won, stars, candleLeft: r.candleLeft, candleMax: v.candleMax, photos, line, letterMs, steps: [{ kind: 'result', at: 0, ms: 0 }], starsAt: 0, wordsAt: 0, resultAt: 0, totalMs: 0, reduced: true };
  }
  return {
    won, stars, candleLeft: r.candleLeft, candleMax: v.candleMax, photos, line, letterMs,
    steps: [
      { kind: 'dim', at: 0, ms: dimMs },
      { kind: 'photos', at: PHOTOS_AT_MS, ms: photosEnd - PHOTOS_AT_MS },
      { kind: 'stars', at: starsAt, ms: starsEnd - starsAt },
      { kind: 'words', at: wordsAt, ms: wordsEnd - wordsAt },
      { kind: 'result', at: resultAt, ms: 0 },
    ],
    starsAt, wordsAt, resultAt, totalMs: resultAt, reduced: false,
  };
}

export interface FinaleFrame {
  step: FinaleStepKind;
  /** notches lit so far (won) */
  lit: number;
  /** the flame is shrinking and a wisp rises (lost) */
  smoke: boolean;
  /** how many photographs have flown in (the last may still be landing) */
  photos: number;
  /** the never-found memory has turned face up */
  turned: boolean;
  /** stars popped so far, and whether the verdict (stars title or `resultLost`) is on screen */
  stars: number;
  verdict: boolean;
  /** the ghost's title and the letters of the line shown */
  wordsTitle: boolean;
  letters: number;
  done: boolean;
}

export function frameAt(s: FinaleScript, t: number): FinaleFrame {
  if (s.reduced || t >= s.resultAt) {
    return { step: 'result', lit: s.won ? s.candleLeft : 0, smoke: !s.won, photos: s.photos.length, turned: true, stars: s.won ? s.stars : 0, verdict: true, wordsTitle: true, letters: s.line.length, done: true };
  }
  const photosDone = PHOTOS_AT_MS + s.photos.length * PHOTO_STEP_MS;
  const photos = t < PHOTOS_AT_MS ? 0 : Math.min(s.photos.length, Math.floor((t - PHOTOS_AT_MS) / PHOTO_STEP_MS) + 1);
  const hasUnfound = s.photos.some((p) => !p.found);
  const stars = s.won && t >= s.starsAt ? Math.min(s.stars, Math.floor((t - s.starsAt) / STAR_STEP_MS) + 1) : 0;
  const wordsTitle = t >= s.wordsAt;
  const letters = wordsTitle ? Math.min(s.line.length, Math.floor((t - s.wordsAt) / s.letterMs)) : 0;
  const step: FinaleStepKind = t >= s.wordsAt ? 'words' : t >= s.starsAt ? 'stars' : t >= PHOTOS_AT_MS ? 'photos' : 'dim';
  return {
    step,
    lit: s.won ? Math.min(s.candleLeft, Math.floor(t / CANDLE_STEP_MS) + 1) : 0,
    smoke: !s.won && t > 0,
    photos,
    turned: !hasUnfound || t >= photosDone + PHOTO_SETTLE_MS + FLIP_MS / 2,
    stars,
    verdict: t >= s.starsAt,
    wordsTitle,
    letters,
    done: false,
  };
}

/** The finale plays once per game and device; a reload shows the result directly (`sessionStorage`, as the role card does). */
export const finaleKey = (code: string | null, game: number): string => `seance.finale.${code ?? 'local'}.${game}`;

export function finaleDue(code: string | null, game: number, reduced: boolean, storage?: Pick<Storage, 'getItem' | 'setItem'> | null): boolean {
  if (reduced) return false;
  let st: Pick<Storage, 'getItem' | 'setItem'> | null = null;
  try { st = storage === undefined ? sessionStorage : storage; } catch { st = null; }
  if (!st) return true;
  try {
    if (st.getItem(finaleKey(code, game))) return false;
    st.setItem(finaleKey(code, game), '1');
    return true;
  } catch { return true; }
}
