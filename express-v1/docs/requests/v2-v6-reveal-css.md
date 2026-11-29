# V6 request: import reveal.css in the shell

`src/styles/reveal.css` (V6) holds every class of the sealed overlay (`.rv-sealed*`, `.rv-env*`), the reveal (`.rv-*`) and Results 2.
`imports.test.ts` forbids component files from importing styles, so it must be imported where v1's CSS is: add
`import './styles/reveal.css';` after `import './styles/night.css';` in `src/main.tsx` (V2/V7 own that edit).

# V6 request: the reveal debug hook (for V5/V7)

`window.__chuh.v2.reveal()` and `revealSkip()` are implemented as `revealDebug` in `src/game2/revealFlow.ts` and registered from
`src/game2/revealDebug.ts` (`registerReveal()`, called by `Results2Screen`). When V5's `registerRevealDebug` exists, make the body of
`registerReveal()`:

```ts
import { registerRevealDebug } from './debugApi2';
export function registerReveal(): void { registerRevealDebug(revealDebug); }
```

`revealDebug.reveal()` returns `{ step, total, done, cat, running }` (`step === total` when done, `cat` is the category on stage) and works only
while the results screen is mounted (before that: `{ step: 0, total: 0, done: false, cat: null, running: [0, 0] }`).
`useUi.fast` (the `fast(on)` debug switch) makes the reveal finish in one tick.

# V6 note for V5: mounting the overlay

Mount `<SealedSlot />` (from `src/ui2/reveal`) once inside the Game 2 screen, unconditionally: it renders nothing unless `phase === 'sealed'`.
Test ids: `sealed-overlay`, `btn-ready`, `ready-opp` (text only when the opponent has tapped), `ready-wait` (after my tap), `envelope-own`,
`envelope-opp` (`data-ready`). The overlay is `position: fixed` with a translucent backdrop, so both boards stay visible behind it.
