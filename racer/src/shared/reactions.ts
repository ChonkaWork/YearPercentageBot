// The 5 fixed co-op reactions (kind 0 = horn, 1..4 = reactions). The only emoji in the UI: the player asked for them.
export const REACTION_EMOJI = ['\u{1F4EF}', '\u{1F602}', '\u{1F525}', '\u{1F44D}', '\u{1F60E}'] as const;
export const REACTION_LABELS = ['Horn', 'Laughing', 'Fire', 'Thumbs up', 'Cool'] as const;
export const REACTION_COUNT = REACTION_EMOJI.length;
/** How long a bubble or banner stays up. */
export const REACTION_SHOW_MS = 2000;

export function reactionEmoji(kind: number): string {
  return REACTION_EMOJI[kind] ?? '';
}
