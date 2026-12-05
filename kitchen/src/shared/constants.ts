export const HUB_PORT = 5251;
export const NAME_MAX = 16;
export const STORAGE = { name: 'kitchen.name', session: 'kitchen.session', local: 'kitchen.local', seenHowTo: 'kitchen.howto' } as const;

/** Bot "thinking" pauses before each of its steps, ms. The pause before buying covers the payout animation. */
export const BOT_DELAY = { roll: 800, decide: 1400, buy: 2600 } as const;
