export const HUB_PORT = 5301;
export const NAME_MAX = 16;
export const HOME_CODE = '1111';
export const STORAGE = {
  name: 'museum.name', session: 'museum.session', local: 'museum.local', campaign: 'museum.campaign',
  hints: 'museum.hints',                                  // { off: boolean, seen: TipId[] }
} as const;
