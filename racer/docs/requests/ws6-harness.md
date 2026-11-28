# WS6 request: input harness hook (non-blocking)

The stub app never renders `TouchControls`, and `src/shared/flags.ts` only knows `harness=render`.
WS6 verified the controls on an emulated Pixel 7 (915x412, touch) with a temporary Vite entry that mounts
`Stage` + `TouchControls`. If WS10 wants a permanent `?harness=input`, add `'input'` to `Flags.harness`
and mount `<Stage><TouchControls .../></Stage>` from `main.tsx`.
No change is required for WS6 itself.
