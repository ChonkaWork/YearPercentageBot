# WS9 request: live progress for the spectate panel

Owner of the change: WS5 (net) with WS10 (integration). Not blocking; WS9 works around it.

PLAN 1.9 says a guest who joins while a race is running "sees a waiting screen with the live progress
strip". `SessionView.room` (3.6) carries no race progress, so the `spectate-panel` in the room screen
shows only a "Race in progress" notice with three pulsing lights.

Suggested addition (optional, backwards compatible):

```ts
room: { ...; live?: { progress: number[]; kinds: number[] } | null }   // FIELD_SIZE values 0..1, kinds 0 ai / 1 host / 2 other human
```

If it appears, `ui/screens/Room.tsx` renders it as the same dot strip the HUD uses (one small component).

# Notes for WS10 (no change required)

- `Stage` should set `--safe-l/-r/-t/-b` (px) and `--stage-w/--stage-h` (px). The UI falls back to
  `env(safe-area-inset-*)` and `100vw/100vh` when they are missing.
- `render/previews`: the preview canvases are sized `w * min(dpr, 2)`; the draw functions may use
  `canvas.width/height`. WS9 does not clear the canvas first, so transparent previews are fine.
