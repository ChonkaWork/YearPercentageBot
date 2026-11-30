export const HUB_PORT = 5241;
export const NAME_MAX = 16;
export const STORAGE = {
  name: 'towers.name', session: 'towers.session', local: 'towers.local', seenHowTo: 'towers.howto',
  charms: 'towers.charms',      // the «З чарами» switch on the title: '1' | '0'
  view: 'towers.view',          // 'top' | 'orbit': the last camera mode
} as const;
