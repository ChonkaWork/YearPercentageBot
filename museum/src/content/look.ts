// The colours of the game (docs/PLAN.md 9.1). tokens.css repeats them as custom properties; the drawings take them from here.
import type { Hall, Keeper } from '../shared/types.ts';

export const PALETTE = {
  night: '#1B120D',        // behind everything, and the shade of a sheet's backdrop
  parquet: '#2A1C14',      // the floor of every screen (theme colour)
  parquetHi: '#3A281C',    // lighter planks, panels on the floor
  wood: '#5B3A29',         // frames, doors, furniture
  woodHi: '#7A5138',       // their lit edge
  brass: '#C8963E',        // name plates
  gold: '#F2C14E',         // the main button, a star, a coin
  brassLo: '#8A6224',      // engraving, the lower edge of a button
  lamp: '#FFE3A3',         // lamplight, glow of what can be tapped
  cream: '#FBF0D9',        // cards, sheets
  creamLo: '#EAD9B5',      // ruled lines, the back of a card
  ink: '#2B1D14',          // text on cream, brass and gold
  inkLo: '#6B5443',        // second text on cream
  text: '#FBEFD8',         // text on the floor
  textLo: '#CDB798',       // second text on the floor
  str: '#A8391F',          // strength on cream (the rubber glove)
  strHi: '#E2703A',        // strength on the floor, the fill of an exhibit's bar
  coin: '#7A5200',         // coins on cream
  mess: '#6A3F86',         // disorder on cream (the dust cloud)
  messHi: '#A878C8',       // disorder in a meter
  risk: '#B3261E',         // danger on cream
  riskHi: '#FF6B57',       // danger on the floor: the last places of a meter, a warning
  good: '#5E8C4A',
} as const;

export const HALL_LOOK: Record<Hall, { base: string; deep: string; light: string }> = {
  nature: { base: '#5E8C4A', deep: '#2F4A2A', light: '#A9C98A' },
  antiq: { base: '#B5623C', deep: '#5E2E1C', light: '#E5A67F' },
  home: { base: '#3F7F8C', deep: '#1E444D', light: '#93C6CE' },
};
/** The coat of each caretaker: badge, portrait background, ring around the cards they have played. */
export const KEEPER_LOOK: Record<Keeper, { coat: string; deep: string }> = {
  stefa: { coat: '#4F86C6', deep: '#23405F' },
  hnat: { coat: '#6E7F4E', deep: '#343D24' },
  maryana: { coat: '#C75B7A', deep: '#5F2838' },
  tymko: { coat: '#E09A3E', deep: '#6B4517' },
};
