import type { EventDef } from '../engine/types';

const EVENTS: EventDef[] = [
  {
    id: 'weeping_merchant',
    title: 'The Weeping Merchant',
    art: { motif: 'mask', secondary: 'coin', palette: 'gold', scene: 'ruins' },
    text:
      'A cart sits crooked in the ash. Its owner weeps softly beneath a hood heavy with dust. "Everything must go," she whispers, not looking up. "Everything. Even you."',
    choices: [
      {
        label: 'Buy the sealed box',
        detail: 'Lose 10 Max HP. Gain a random Rare relic.',
        requires: { maxHpAbove: 20 },
        effects: [
          { kind: 'maxHp', amount: -10 },
          { kind: 'relic', rarity: 'rare' },
        ],
        result: 'She takes payment from somewhere beneath your ribs. The box is warm, and something inside it is grateful.',
      },
      {
        label: 'Sell her a memory',
        detail: 'Gain 120 Gold. Become cursed with Doubt.',
        effects: [
          { kind: 'gold', amount: 120 },
          { kind: 'addCurse', card: 'c_doubt' },
        ],
        result: 'You cannot remember your mother’s face anymore. The gold is very heavy.',
      },
      { label: 'Walk away', detail: 'Leave her to her grief.', effects: [], result: 'Her weeping follows you a long way down the road.' },
    ],
  },
  {
    id: 'shrine_last_flame',
    title: 'Shrine of the Last Flame',
    art: { motif: 'candle', secondary: 'rune_circle', palette: 'ember', scene: 'shrine' },
    text:
      'In a roofless shrine a single flame still burns on a cracked altar. It should have gone out years ago. It seems to be waiting for someone.',
    choices: [
      {
        label: 'Pray',
        detail: 'Lose 6 HP. Upgrade 2 random cards.',
        requires: { hpAbove: 6 },
        effects: [
          { kind: 'loseHp', amount: 6 },
          { kind: 'upgradeRandom', count: 2 },
        ],
        result: 'The flame leans toward you and bites. Your hands remember things they never learned.',
      },
      {
        label: 'Feed it gold',
        detail: 'Lose 50 Gold. Heal to full HP.',
        requires: { gold: 50 },
        effects: [
          { kind: 'gold', amount: -50 },
          { kind: 'healPercent', percent: 100 },
        ],
        result: 'The coins melt like wax. Warmth floods back into you.',
      },
      {
        label: 'Take the flame',
        detail: 'Gain a random Uncommon relic. Become cursed with Shame.',
        effects: [
          { kind: 'relic', rarity: 'uncommon' },
          { kind: 'addCurse', card: 'c_shame' },
        ],
        result: 'You pocket the light. The shrine goes dark, and you feel it watching you leave.',
      },
    ],
  },
  {
    id: 'wounded_stranger',
    title: 'The Wounded Stranger',
    art: { motif: 'hand', secondary: 'blood_drop', palette: 'blood', scene: 'mountains' },
    text:
      'A figure slumps against a milestone, cloak soaked dark. "Please," they rasp, "I am not dead yet. I can still be of use to someone."',
    choices: [
      {
        label: 'Bind their wounds',
        detail: "Lose 8 HP. Gain Stranger's Ring.",
        requires: { hpAbove: 8 },
        effects: [
          { kind: 'loseHp', amount: 8 },
          { kind: 'relic', relic: 'stranger_ring' },
        ],
        result: 'Your blood on their bandages, their ring on your finger. They limp away into the fog, humming.',
      },
      {
        label: 'Share your gold',
        detail: "Lose 40 Gold. Gain the card Stranger's Gift and a random vial.",
        requires: { gold: 40 },
        effects: [
          { kind: 'gold', amount: -40 },
          { kind: 'addCard', card: 'n_strangers_gift' },
          { kind: 'vial' },
        ],
        result: '"Take this, then," they say, pressing something into your hand, and a small cold bottle beside it. "It is all I have."',
      },
      {
        label: 'Rob them',
        detail: 'Gain 65 Gold. Become cursed with Guilt.',
        effects: [
          { kind: 'gold', amount: 65 },
          { kind: 'addCurse', card: 'c_guilt' },
        ],
        result: 'They do not resist. That is the worst part.',
      },
    ],
  },
  {
    id: 'corrupted_chest',
    title: 'The Corrupted Chest',
    art: { motif: 'chest', secondary: 'veil_eye', palette: 'void', scene: 'cavern' },
    text:
      'An iron-bound chest sits in a hollow of grey roots. Veins of corruption crawl across the lid. Very slowly, it breathes.',
    choices: [
      {
        label: 'Force it open',
        detail: 'Equal chance: a random relic, or the curse Ashen Rot and 25 Gold.',
        effects: [
          {
            kind: 'chance',
            percent: 50,
            success: [{ kind: 'relic', rarity: 'common' }],
            failure: [
              { kind: 'addCurse', card: 'c_ashen_rot' },
              { kind: 'gold', amount: 25 },
            ],
            successText: 'The lid gives with a wet sigh. Inside, nestled in grey fibres, something gleams.',
            failureText: 'Spores burst into your face. Beneath them, a few miserable coins.',
          },
        ],
        result: 'You brace your boot against the lid and heave.',
      },
      {
        label: 'Pry it carefully',
        detail: 'Lose 7 HP. Gain 45 Gold.',
        requires: { hpAbove: 7 },
        effects: [
          { kind: 'loseHp', amount: 7 },
          { kind: 'gold', amount: 45 },
        ],
        result: 'The roots fight you for every coin. You win, mostly.',
      },
      { label: 'Leave it breathing', detail: 'Nothing happens.', effects: [], result: 'Some things are better left closed.' },
    ],
  },
  {
    id: 'forgotten_altar',
    title: 'The Forgotten Altar',
    art: { motif: 'rune_circle', secondary: 'hand', palette: 'veil', scene: 'shrine' },
    text: 'Runes older than the kingdom circle a stone altar. Whatever is placed upon it comes back... different.',
    choices: [
      {
        label: 'Offer a card',
        detail: 'Transform a card in your deck into a random card.',
        requires: { hasRemovable: true },
        effects: [{ kind: 'deckAction', action: 'transform', count: 1 }],
        result: 'The runes flare. What you laid down is not what you pick up.',
      },
      {
        label: 'Offer your blood',
        detail: 'Lose 5 Max HP. Remove a card from your deck.',
        requires: { hasRemovable: true, maxHpAbove: 15 },
        effects: [
          { kind: 'maxHp', amount: -5 },
          { kind: 'deckAction', action: 'remove', count: 1 },
        ],
        result: 'The altar drinks. Something you carried is simply gone.',
      },
      { label: 'Leave', detail: 'Nothing happens.', effects: [], result: 'The runes dim as you turn away.' },
    ],
  },
  {
    id: 'ashen_pilgrims',
    title: 'The Ashen Pilgrims',
    art: { motif: 'lantern', secondary: 'banner', palette: 'bone', scene: 'mountains' },
    text:
      'A line of pilgrims shuffles past, faces painted with ash, singing a hymn to a god who stopped listening long ago. One offers you a place in the procession.',
    choices: [
      {
        label: 'Walk with them',
        detail: 'Lose 30 Gold. Heal 20 HP. Gain a random vial.',
        requires: { gold: 30 },
        effects: [
          { kind: 'gold', amount: -30 },
          { kind: 'heal', amount: 20 },
          { kind: 'vial' },
        ],
        result: 'For a few miles you are not alone. It helps more than you expected. At the last crossroads a pilgrim presses a stoppered phial into your hand.',
      },
      {
        label: 'Join their hymn',
        detail: 'Lose 4 Max HP. Remove all curses from your deck.',
        requires: { hasCurse: true, maxHpAbove: 10 },
        effects: [
          { kind: 'maxHp', amount: -4 },
          { kind: 'removeCurses' },
        ],
        result: 'The hymn scours you hollow. What remains is clean.',
      },
      {
        label: 'Pass them by',
        detail: 'Gain the card Flash of Insight from a pilgrim who notices you leaving.',
        effects: [{ kind: 'addCard', card: 'n_flash_of_insight' }],
        result: '"For the road," says the last pilgrim, and presses a folded prayer into your hand.',
      },
    ],
  },
  {
    id: 'mirror_pool',
    title: 'The Mirror Pool',
    art: { motif: 'mirror', secondary: 'moon', palette: 'veil', scene: 'forest' },
    text: 'Black water, perfectly still. Your reflection moves a moment after you do, and smiles a moment before.',
    choices: [
      {
        label: 'Reach into the water',
        detail: 'Duplicate a card in your deck.',
        requires: { hasRemovable: true },
        effects: [{ kind: 'deckAction', action: 'duplicate', count: 1 }],
        result: 'Your reflection hands you something. You are holding two of it now.',
      },
      {
        label: 'Gaze deeper',
        detail: 'Lose 6 Max HP. Choose 1 of 3 Rare cards.',
        requires: { maxHpAbove: 16 },
        effects: [
          { kind: 'maxHp', amount: -6 },
          { kind: 'cardChoice', rarity: 'rare', count: 3 },
        ],
        result: 'You look until something looks back. It offers you a choice.',
      },
      { label: 'Shatter the surface', detail: 'Nothing happens.', effects: [], result: 'The ripples take a long time to fade.' },
    ],
  },
  {
    id: 'unburied_duelist',
    title: 'The Unburied Duelist',
    art: { motif: 'sword', secondary: 'helm', palette: 'gold', scene: 'graveyard' },
    act: 1,
    text:
      'A knight in tarnished gold stands before a broken gate that guards nothing. "None pass," says Ser Morrow, as he has said ten thousand times. "Unless they best me."',
    choices: [
      {
        label: 'Accept the duel',
        detail: "Fight an Elite. Victory grants Duelist's Favor and Elite rewards.",
        effects: [{ kind: 'combat', encounter: 'duelist', relic: 'duelist_favor' }],
        result: 'He raises his sword in salute. You raise yours.',
      },
      {
        label: 'Salute and pass',
        detail: "Gain the card Duelist's Salute.",
        effects: [{ kind: 'addCard', card: 'n_duelists_salute' }],
        result: 'He returns the salute, and for a moment you see the man he was.',
      },
      { label: 'Turn back', detail: 'Nothing happens.', effects: [], result: '"Another time," he says. He has all the time in the world.' },
    ],
  },
  {
    id: 'ember_well',
    title: 'The Ember Well',
    art: { motif: 'flame', secondary: 'chalice', palette: 'ember', scene: 'ruins' },
    text: 'A well filled not with water but with slow-turning embers. Warmth rises from it like breath from a sleeping beast.',
    choices: [
      {
        label: 'Drink',
        detail: 'Heal 30% of your Max HP.',
        effects: [{ kind: 'healPercent', percent: 30 }],
        result: 'It tastes of smoke and summer. Your wounds knit with a sound like crackling wood.',
      },
      {
        label: 'Temper a blade',
        detail: 'Upgrade a card in your deck.',
        requires: { hasUpgradable: true },
        effects: [{ kind: 'deckAction', action: 'upgrade', count: 1 }],
        result: 'You plunge it into the embers until it sings.',
      },
      {
        label: 'Throw in a coin',
        detail: 'Lose 15 Gold. Gain 4 Max HP.',
        requires: { gold: 15 },
        effects: [
          { kind: 'gold', amount: -15 },
          { kind: 'maxHp', amount: 4 },
        ],
        result: 'You make a wish you will not tell anyone about. Something deep inside you grows sturdier.',
      },
    ],
  },
  {
    id: 'bone_gambler',
    title: 'The Bone Gambler',
    art: { motif: 'dice', secondary: 'skull', palette: 'bone', scene: 'graveyard' },
    text: 'A skeleton in a merchant’s hat rattles a cup of yellowed dice. "One throw," it clacks. "Double or nothing. The dead always pay their debts."',
    choices: [
      {
        label: 'Wager 40 Gold',
        detail: 'Lose 40 Gold. Equal chance to win 100 Gold.',
        requires: { gold: 40 },
        effects: [
          { kind: 'gold', amount: -40 },
          {
            kind: 'chance',
            percent: 50,
            success: [{ kind: 'gold', amount: 100 }],
            failure: [],
            successText: 'Sixes. The skeleton laughs, and pays.',
            failureText: 'Ones. The skeleton laughs harder.',
          },
        ],
        result: 'The dice clatter across a tombstone.',
      },
      {
        label: 'Wager your blood',
        detail: 'Lose 8 HP. Equal chance to win a random Uncommon relic.',
        requires: { hpAbove: 8 },
        effects: [
          { kind: 'loseHp', amount: 8 },
          {
            kind: 'chance',
            percent: 50,
            success: [{ kind: 'relic', rarity: 'uncommon' }],
            failure: [],
            successText: 'The skeleton grudgingly slides something across the stone.',
            failureText: 'The skeleton licks your blood from the dice. It has no tongue. It manages.',
          },
        ],
        result: 'You cut your palm and roll.',
      },
      { label: 'Decline', detail: 'Nothing happens.', effects: [], result: '"Coward," it clacks, not unkindly.' },
    ],
  },
  {
    id: 'silent_library',
    title: 'The Silent Library',
    art: { motif: 'tome', secondary: 'candle', palette: 'veil', scene: 'cathedral' },
    text:
      'Shelves of burned books lean against each other like tired soldiers. On a lectern, a single tome remains, its pages turning on their own.',
    choices: [
      {
        label: 'Read',
        detail: 'Choose 1 of 3 cards to add to your deck.',
        effects: [{ kind: 'cardChoice', rarity: 'any', count: 3 }],
        result: 'The pages settle. Three passages glow, waiting to be chosen.',
      },
      {
        label: 'Copy the forbidden page',
        detail: 'Gain the card Forbidden Edge. Become cursed with Doubt.',
        effects: [
          { kind: 'addCard', card: 'n_forbidden_edge' },
          { kind: 'addCurse', card: 'c_doubt' },
        ],
        result: 'The ink is still wet. It will never dry.',
      },
      { label: 'Leave quietly', detail: 'Nothing happens.', effects: [], result: 'The pages keep turning behind you.' },
    ],
  },
  {
    id: 'veil_rift',
    title: 'A Tear in the Veil',
    art: { motif: 'veil_eye', secondary: 'starburst', palette: 'void', scene: 'void' },
    act: 2,
    text:
      'The air splits like old cloth. Beyond it lies a country of grey light, and something waiting very patiently on the other side.',
    choices: [
      {
        label: 'Step through',
        detail: 'Lose 12 HP. Gain a random Rare card and a random relic.',
        requires: { hpAbove: 12 },
        effects: [
          { kind: 'loseHp', amount: 12 },
          { kind: 'addRandomCard', rarity: 'rare', pool: 'hero' },
          { kind: 'relic', rarity: 'uncommon' },
        ],
        result: 'You come back with your arms full and your shadow a little thinner.',
      },
      {
        label: 'Stitch it closed',
        detail: 'Lose 30 Gold. Gain 5 Max HP.',
        requires: { gold: 30 },
        effects: [
          { kind: 'gold', amount: -30 },
          { kind: 'maxHp', amount: 5 },
        ],
        result: 'Gold thread, steady hands. The world holds together a little better.',
      },
      { label: 'Back away', detail: 'Nothing happens.', effects: [], result: 'Whatever was waiting will keep waiting.' },
    ],
  },
  {
    id: 'alchemists_cart',
    title: "The Alchemist's Cart",
    art: { motif: 'chalice', secondary: 'coin', palette: 'rot', scene: 'forest' },
    text:
      'A handcart rests beneath a dead tree, its shelves clinking with bottles in every colour ash allows. A bell on the awning rings by itself. Somewhere in the fog, a voice offers a fair price.',
    choices: [
      {
        label: 'Pay for the rare bottle',
        detail: 'Lose 40 Gold. Gain a random Rare vial.',
        requires: { gold: 40, beltSpace: true },
        effects: [
          { kind: 'gold', amount: -40 },
          { kind: 'vial', rarity: 'rare' },
        ],
        result: 'The coins vanish into the fog. A bottle sits where they were, still warm from the hand that left it.',
      },
      {
        label: 'Trade a little blood',
        detail: 'Lose 6 HP. Gain a random Uncommon vial.',
        requires: { hpAbove: 6, beltSpace: true },
        effects: [
          { kind: 'loseHp', amount: 6 },
          { kind: 'vial', rarity: 'uncommon' },
        ],
        result: 'A cold needle, a quick tally. "Sufficient," says the fog, and a bottle rolls across the planks to you.',
      },
      { label: 'Leave it be', detail: 'Nothing happens.', effects: [], result: 'The bell rings once behind you, as if in disappointment.' },
    ],
  },
];

export const ALL_EVENTS = EVENTS;
export const EVENT_DEFS: Record<string, EventDef> = Object.fromEntries(EVENTS.map((e) => [e.id, e]));

export function getEventDef(id: string): EventDef {
  const def = EVENT_DEFS[id];
  if (!def) throw new Error(`Unknown event ${id}`);
  return def;
}
