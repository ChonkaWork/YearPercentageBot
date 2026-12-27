// What the museum does, one step at a time (docs/PLAN.md 6). WS-A fills this in.
import type { Step } from '../../engine/replay.ts';
export function DangerStage({ step }: { step: Step }): null {
  void [step];
  return null;
}
