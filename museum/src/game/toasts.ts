// The toasts about the game (docs/PLAN.md 8.4). WS-B fills this in, as a hook on the snapshots (game/sessionHost.ts
// `snapshotHooks`). Step 0 only toasts refused intents (sessionHost.ts), so nobody else should.
export function installToasts(): void {}
