# «Мовчун з горища» — balance and the hint checker

`npm run sim` runs `scripts/balance.ts`: the hint checker (parts 1 and 2) and whole games played by bots (part 3). `npm run sim -- --write` stores the full output in `docs/balance-report.md` (the numbers below are from that file: 20 000 deals, 3 000 games per cell). `npm run sheet` writes `docs/sheet.html`, a contact sheet for the eye; `docs/art/` holds three renders of it.

Nothing here is shown to players. The numbers exist to answer three questions: can a memory be hinted at at all, does the ghost usually hold a fair hint, and is the hint ever free.

## 1. How closeness is measured

A dream is three fragments (thing, colour, manner). A memory has five features (big thing, small thing, colour, accent colour, manner). `src/engine/match.ts`:

- things: the same = 1; else by shared tags (1 → 0.3, 2 → 0.55, 3 → 0.7). Tags are what a person sees: where it lives, what it does, its shape (PLAN 8.2).
- colours: the same = 1; neighbours on the ring = 0.45; the same warmth = 0.15.
- manners: the same = 1; else by shared tags (1 → 0.25, 2 → 0.5).
- `score` = thing (the small thing counts 0.7) + 0.9 x colour (the accent counts 0.5) + 0.6 x manner; 0..2.5.
- `margin` of a dream = its score for the target minus its best score for any other face-up card. Positive: it points at the target. Around 0: it points at two cards. Negative: it points elsewhere.

## 2. Can every memory be hinted at?

3 000 dealt memory cards, each checked against all 1 536 possible dreams:

| a dream that... | fewest per card | mean per card |
|---|---|---|
| shares two clearly visible features with the card (likeness ≥ 0.45 in two of thing / colour / manner) | 88 | 325 |
| is a strong hint for it (score ≥ 1.5 of 2.5) | 49 | 85 |

So every card has dozens of strong dreams and hundreds of related ones. The space is rich enough; the question is what the ghost happens to hold.

## 3. What the ghost holds: plain luck against the dealer

A hand is 4 things + 3 colours + 3 manners = 36 possible dreams. A dream is **good** at margin ≥ 0.3. A hand is **trivial** when its best dream has margin > 0.7 (in practice: it holds the exact colour and manner, or the exact thing and colour, and no other card shares them).

| | plain random hand | the dealer (up to 24 samples) |
|---|---|---|
| hands with at least one good dream | 50.3% | **100.0%** |
| hands with at least two good dreams | 40.7% | **99.6%** |
| good dreams per hand, mean | 1.92 | 3.41 |
| hopeless hands (best margin < 0.3) | 49.7% | 0.0% |
| hands whose best dream points at another card | 18.9% | 0.0% |
| trivial hands (best margin > 0.7) | 14.1% | **0.0%** |
| hands holding the exact thing + colour + manner | 2.4% | 0.2% |

| best margin of the hand | < 0 | 0-0.25 | 0.25-0.5 | 0.5-0.75 | 0.75-1 | 1-1.25 | > 1.25 |
|---|---|---|---|---|---|---|---|
| plain random | 14.3% | 29.1% | 28.1% | 17.2% | 7.8% | 2.8% | 0.5% |
| the dealer | 0% | 0% | 49.2% | 50.8% | 0% | 0% | 0% |

A plain random hand is hopeless half of the time and a give-away one time in seven: both are bad evenings. The dealer (`dealHand`) samples hands until the best dream lands in the band 0.3..0.7 and at least two dreams are good, so the ghost always has a real hint and a choice, and never a free one. The spread does its part: six cards from 3 colours x 3 manners, every colour and every manner on exactly two cards, big things reused as other cards' small things (`dealSpread`), so one matching fragment never settles a round.

The same check runs as a unit test (`engine.test.ts`: at least 97% of 600 deals inside the band).

## 4. Whole games

The ghost is the solo bot: `kind` sends the clearest dream it holds, `sly` one of its three clearest (closer to a person who sees a different association than the numbers do). The medium is a model of a person: it adds up the likeness of every dream to every card, notices a likeness that is not an exact match only with probability `notice`, and adds gaussian noise to every card.

| ghost | medium | wins | ★★★ | ★★ | ★ | lost | found with the first dream | dreams per game |
|---|---|---|---|---|---|---|---|---|
| kind | sharp (notice 0.9, noise 0.15) | 100.0% | 95.6% | 4.4% | 0.1% | 0.0% | 92.9% | 5.4 |
| kind | usual (0.5, 0.45) | 97.2% | 28.1% | 50.4% | 18.7% | 2.8% | 59.5% | 7.4 |
| sly | usual | 94.8% | 21.5% | 49.7% | 23.6% | 5.2% | 55.1% | 7.7 |
| kind | dreamy (0.3, 0.6) | 89.2% | 13.7% | 44.3% | 31.2% | 10.8% | 49.8% | 8.1 |
| sly | dreamy | 84.8% | 11.7% | 37.7% | 35.4% | 15.2% | 46.4% | 8.4 |
| kind | blind (picks at random) | 3.5% | 0.0% | 0.7% | 2.8% | 96.5% | 11.3% | 10.0 |

Reading it:
- **It is not trivial.** Even with the best dream on the table, a medium who reads it the way people do finds the memory with the first dream a bit more than half of the time. A perfect tag-reader (sharp) gets 93%: the information is there, seeing it is the game.
- **It is not luck.** Picking at random wins 3.5% of the games.
- **Stars are earned.** A usual pair wins nearly always but gets three stars in a quarter of the games; a dreamy pair loses one game in six or seven.
- **Length.** 7-8.5 dreams a game. At about a minute for the ghost and half a minute for the medium per dream, plus reveals: 15-20 minutes.

What the dealer is worth (ghost `kind`, plain random hands instead of tuned ones):

| medium | wins | lost | found with the first dream |
|---|---|---|---|
| sharp | 94.0% | 6.0% | 70.3% |
| usual | 65.5% | 34.5% | 43.3% |
| dreamy | 48.8% | 51.2% | 36.5% |

Without the dealer a usual pair loses a third of its games to hands that had nothing to say.

## 5. The candle

| candle | wins, kind + usual | ★★★ | wins, sly + dreamy | wins, random picks |
|---|---|---|---|---|
| 8 | 78.9% | 0.0% | 49.8% | 0.8% |
| 9 | 91.9% | 7.9% | 70.3% | 2.2% |
| **10 (shipped)** | **97.2%** | **28.1%** | **84.8%** | 3.5% |
| 11 | 99.1% | 56.6% | 92.8% | 5.8% |
| 12 | 99.8% | 78.5% | 97.3% | 10.2% |

10 gives a co-operative game that a pair usually wins and rarely aces. 9 is the "hard" setting if the owner wants one later; the star thresholds (4 and 2 notches left) would then move to 3 and 1.

## 6. What the models do not know

- Real people see associations the tags do not have (a snail and a clock are both slow; a key and an eye both "open") and miss some the tags do have. That adds noise on both sides, which the `sly` ghost and the `notice` parameter stand in for. The honest range for a real couple is between the `usual` and the `dreamy` rows, moving towards `usual` as they learn each other.
- Couples will develop private conventions. That is the genre working, not a leak.
- The two drafts are not used by the bots, so real games have a little more slack than the tables show.
- If play shows the game to be too easy or too hard, turn one knob at a time: first `candle` (section 5), then the band (`goodMargin`, `trivialMargin`), and re-run `npm run sim`.

## 7. The art deck («Гравюри»)

Same `score`, same band (`goodMargin` 0.3, `trivialMargin` 0.7), same bots and readers; an engraving counts with the best of its tagged motifs, its manner and the tint the ghost puts on it. The ghost holds 7 engravings, so a hand offers 7 x 3 palettes = 21 dreams (a procedural hand offers 36). The dealer (`dealArtHand`) builds up to 80 candidate hands, most of them around one engraving that has something to say about the target, and keeps the first one in the band: at least two good dreams, none above `trivialMargin`. Engravings already sent never return. Full tables: `docs/balance-report.md`, section 4 "The art deck" (`npm run sim -- --write`).

| 500 deals | plain random hand | the dealer |
|---|---|---|
| hands with at least one good dream | 53.4% | 99.1% |
| hands with at least two good dreams | 34.4% | 97.0% |
| hopeless hands (best margin < 0.3) | 46.6% | 0.9% |
| trivial hands (best margin > 0.7) | 12.7% | 0.0% |

Whole games (100 per row, art deck, tuned hands):

| ghost + medium | wins | 3 stars |
|---|---|---|
| kind + sharp | 100.0% | 96.1% |
| kind + usual | 98.6% | 32.3% |
| kind + dreamy | 91.0% | 17.3% |
| sly + usual | 92.4% | 19.8% |
| sly + dreamy | 82.8% | 10.2% |
| kind + usual, random hand | 75.6% | 10.1% |

Reading: with the dealer the art deck plays like the procedural one (section 4, kind + usual about 97%). The 0.9% hopeless hands are targets whose motif no engraving of the deck carries (moth, key, lighthouse and a few others are missing from the current 62 engravings, see DEVIATIONS); raising the number of tries does not help there, adding engravings does. The dealer never produced a trivial hand and never pointed at the wrong memory.
