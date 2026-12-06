// The twelve signs of the magister's dial (docs/PLAN.md 5.4): one SVG path per id in a 24 x 24 box, filled with the default (nonzero) rule;
// holes are wound the other way. Used by the canvas (`new Path2D(d)`) and by the document `signs` block (<path d=... />).
// No text, no colour: the ink comes from the caller.
import type { SignId } from '../shared/types.ts';

export const SIGN_PATHS: Record<SignId, string> = {
  // a key upright, round bow on top, two teeth
  key: 'M12 1.5A4.5 4.5 0 1 1 12 10.5A4.5 4.5 0 1 1 12 1.5ZM12 4A2 2 0 1 0 12 8A2 2 0 1 0 12 4ZM11 10h2v12.5h-2zM13 16.5h3.5v2H13zM13 20.5h2.5v2H13z',
  // a thin crescent open to the right
  moon: 'M15 2.5A10.2 10.2 0 1 0 15 21.5A9.5 9.5 0 0 1 15 2.5Z',
  // a fish facing left with a forked tail
  fish: 'M1.5 12C4.5 6.5 11 5.5 16 9L22.5 5L20.5 12L22.5 19L16 15C11 18.5 4.5 17.5 1.5 12ZM6.4 9.9A1.1 1.1 0 1 0 6.4 12.1A1.1 1.1 0 1 0 6.4 9.9Z',
  // a five-pointed star
  star: 'M12 1.6 L14.7 9.08 L22.65 9.34 L16.37 14.22 L18.58 21.86 L12 17.4 L5.42 21.86 L7.63 14.22 L1.35 9.34 L9.3 9.08Z',
  // a bell with a clapper
  bell: 'M12 2C12.9 2 13.5 2.6 13.5 3.4C17.2 4.3 18.7 7.6 18.7 11.6C18.7 15.2 19.6 16.9 21.5 18.6V19.8H2.5V18.6C4.4 16.9 5.3 15.2 5.3 11.6C5.3 7.6 6.8 4.3 10.5 3.4C10.5 2.6 11.1 2 12 2ZM12 19A2 2 0 1 1 12 23A2 2 0 1 1 12 19Z',
  // a goblet on a stem
  cup: 'M5 2.5H19C19 8.5 16.5 12.2 13 13V18.3H17.5V21.5H6.5V18.3H11V13C7.5 12.2 5 8.5 5 2.5Z',
  // a raven in profile facing left, standing
  bird: 'M1.5 9L6 7.3C6.3 5 8.2 3.4 10.5 3.6C12.8 3.8 14 5.4 14.6 7.2C18 8 20.8 10.4 22.6 15.6L21.7 16.4L17.9 15.2C16.9 17.4 15.2 18.6 13.2 18.9L13.4 21.8L15.6 22.4V23H12.1L11.6 19C9 18.6 7.4 17 7 14.6C6.8 12.2 7.4 10.8 6.1 9.6L1.5 9ZM9.4 5.7A0.9 0.9 0 1 0 9.4 7.5A0.9 0.9 0 1 0 9.4 5.7Z',
  // an almond eye with a round pupil
  eye: 'M1 12C5 5.5 19 5.5 23 12C19 18.5 5 18.5 1 12ZM4.2 12C7.5 16 16.5 16 19.8 12C16.5 8 7.5 8 4.2 12ZM12 8.7A3.3 3.3 0 1 1 12 15.3A3.3 3.3 0 1 1 12 8.7Z',
  // a disc with eight short rays
  sun: 'M12 6.8A5.2 5.2 0 1 1 12 17.2A5.2 5.2 0 1 1 12 6.8ZM19.3 13.5 L23.3 12 L19.3 10.5ZM16.1 18.22 L19.99 19.99 L18.22 16.1ZM10.5 19.3 L12 23.3 L13.5 19.3ZM5.78 16.1 L4.01 19.99 L7.9 18.22ZM4.7 10.5 L0.7 12 L4.7 13.5ZM7.9 5.78 L4.01 4.01 L5.78 7.9ZM13.5 4.7 L12 0.7 L10.5 4.7ZM18.22 7.9 L19.99 4.01 L16.1 5.78Z',
  // one plain pointed leaf with a midrib, tip up
  leaf: 'M12 1.5C19.5 7 19.5 15 12 21C4.5 15 4.5 7 12 1.5ZM11.4 6V19H12.6V6ZM11.2 20.5h1.6v2.5h-1.6z',
  // a plain cross with equal arms
  cross: 'M9.8 2h4.4v7.8H22v4.4h-7.8V22H9.8v-7.8H2V9.8h7.8z',
  // an S-shaped snake, head up
  snake: 'M12.93 2.95 L13.89 3.42 L14.85 3.9 L15.78 4.39 L16.65 4.9 L17.47 5.44 L18.21 6.02 L18.87 6.67 L19.43 7.45 L19.82 8.4 L19.91 9.48 L19.66 10.5 L19.17 11.33 L18.56 12 L17.87 12.56 L17.12 13.05 L16.31 13.51 L15.44 13.95 L14.54 14.37 L13.62 14.79 L12.7 15.19 L11.8 15.59 L10.95 15.98 L10.16 16.36 L9.45 16.73 L8.85 17.08 L8.37 17.4 L8.04 17.67 L7.83 17.87 L7.73 17.99 L7.67 18.06 L7.65 18.18 L7.71 18.41 L7.91 18.74 L8.24 19.14 L8.71 19.58 L9.29 20.05 L9.95 20.54 L10.68 21.04 L11.43 21.57 L12.16 22.19 L11.84 22.81 L10.91 22.55 L10.04 22.21 L9.2 21.84 L8.41 21.45 L7.67 21.04 L7 20.61 L6.41 20.13 L5.91 19.59 L5.53 18.94 L5.32 18.19 L5.36 17.38 L5.61 16.63 L6.03 15.95 L6.57 15.35 L7.2 14.8 L7.92 14.27 L8.7 13.77 L9.54 13.27 L10.41 12.79 L11.3 12.31 L12.18 11.84 L13.03 11.38 L13.83 10.93 L14.55 10.49 L15.16 10.07 L15.63 9.69 L15.95 9.38 L16.09 9.17 L16.08 9.12 L16.02 9.27 L16.01 9.48 L16.01 9.55 L15.89 9.46 L15.6 9.23 L15.14 8.94 L14.52 8.6 L13.79 8.23 L12.95 7.85 L12.04 7.46 L11.07 7.05ZM12 0.8C15.2 0.8 15.4 5.6 13.2 6.5L10.8 6.5C8.6 5.6 8.8 0.8 12 0.8ZM10.85 2.6A0.6 0.6 0 1 0 10.85 3.8A0.6 0.6 0 1 0 10.85 2.6ZM13.15 2.6A0.6 0.6 0 1 0 13.15 3.8A0.6 0.6 0 1 0 13.15 2.6Z',
};

export const SIGN_IDS = Object.keys(SIGN_PATHS) as SignId[];
