# Afterglow Rally

An original pseudo-3D arcade racer for phones and desktop. You get a campaign of 6 regions and 18 tracks, 10 cars and 10 paints. Fill the glow meter by grabbing orbs, drafting and making clean passes, then burn it for boost. Two people can play the campaign together over home Wi-Fi.

## Play together on two phones (home Wi-Fi)

You need a laptop on the same Wi-Fi with [Node.js](https://nodejs.org) 20 or newer (tested on 22) and git. The laptop serves the game and relays the race between the phones. You play on the phones; the laptop just stays on.

```bash
git clone https://github.com/ChonkaWork/YearPercentageBot.git
cd YearPercentageBot
git checkout claude/ashen-veil-deckbuilder-bplziz
cd racer
npm ci
npm run lan
```

The terminal prints an address like `http://192.168.1.23:5180/` and a QR code.

1. Open that address on both phones, or scan the QR code. Both phones must be on the same Wi-Fi as the laptop.
2. Each player sets a nickname (Settings, or the chip on the title screen).
3. One phone: **Play Together**, then **Create game**. The 4-letter room code appears.
4. Other phone: **Play Together**, then tap the game in the list, or **Join with a code**.
5. The guest taps **Ready**, the host picks a track and taps **Start race**.

Fullscreen:

- **Android (Chrome):** tap the fullscreen button, or just start a race; the game goes fullscreen and locks to landscape.
- **iPhone:** in Safari tap Share, then **Add to Home Screen**, and start the game from the new icon. It then opens without the Safari bars.
- **Rotation locked:** if the phone's rotation lock is on, use **Play sideways** on the rotate screen.

Co-op rules in short:

- Team place is the better of your two places.
- If both of you finish in the top 4, you get a bonus star (Tandem).
- Drafting behind your partner fills the meter twice as fast.
- When your partner boosts close to you, you get a bit of glow too (Glow Link).
- A friendly duel score counts who beat whom.
- The Daydream van unlocks after finishing 2 different tracks together.

### If it does not connect

- Make sure all three devices are on the same network: not a guest Wi-Fi, and not mobile data.
- **Windows:** the first time, a firewall prompt appears. Allow Node on private networks. macOS may ask too.
- Some routers isolate wireless clients ("AP isolation" / "client isolation"). Turn that off, or make a hotspot on one phone and connect the laptop and the other phone to it.
- Port 5180 is taken: `npm run lan -- --port 5181`.
- Keep the laptop awake and the terminal open. If its address changes, restart `npm run lan` and use the new address.
- A short Wi-Fi blip is fine: the race keeps going and reconnects. If a partner is gone for more than 5 s, each player finishes the race solo.

## Solo

Everything works solo, with no hub needed. `npm run lan` is the simplest way to open it on a phone. On a computer you can also use `npm run dev` and open the printed URL.

## Development

```bash
npm ci
npm run dev          # Vite dev server (port 5183); run `npm run hub` alongside for co-op
npm run typecheck
npm test             # unit tests, balance and co-op simulations
npm run build
npx playwright test --trace off   # e2e: solo, co-op over the real hub, phone layouts
npm run build:artifact            # claude.ai artifact build (dist/artifact.html)
```

URL flags:

- `?debug` exposes `window.__agr` (state, startRace, autopilot, timeScale, network simulation).
- `?net=auto|lan|room|local|off` picks the network transport.
- `?slot=a` gives a separate save profile, for two tabs in one browser.
- `?harness=render&track=<id>` opens the renderer playground.

Docs:

- `docs/PLAN.md` is the design.
- `docs/INTEGRATION-NOTES.md` and `docs/DEVIATIONS.md` cover what changed during the build, the balance tuning, and the music setup.

## Credits

- **Code and art:** all graphics are drawn in code. Cars, regions, tracks and names are original.
- **Font:** Chakra Petch (SIL Open Font License), via `@fontsource`.
- **Music:** CC0 tracks from OpenGameArt.org by Never Sleep, Fupi, MintoDog, oglsdl, vitalezzz, G_P and Pro Sensory. Details are in `public/music/CREDITS.md`. If a track fails to load, the game falls back to its own synthesized music.
