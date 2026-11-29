// Experiment overrides from the environment, applied identically in the main thread and in the workers.
//   CHUH2_WEIGHTS='{"specialHold":1.5}'                     default bot weights (src/ai2/weights.ts)
import { DEFAULT_WEIGHTS2 } from '../../src/ai2';
import { setClock } from '../../src/sim2/runner';

export function applyEnv2(): void {
  const e = process.env;
  if (e.CHUH2_TIME) setClock(() => performance.now());
  if (e.CHUH2_WEIGHTS) Object.assign(DEFAULT_WEIGHTS2, JSON.parse(e.CHUH2_WEIGHTS));
}
