// Experiment overrides from the environment, applied identically in the main thread and in the workers.
//   CHUH2_TUNING='{"RIBBON":4,"NET_SCALE":[0,0,2,5,...]}'   engine constants (src/engine2/tuning.ts)
//   CHUH2_WEIGHTS='{"specialHold":1.5}'                     default bot weights (src/ai2/weights.ts)
//   CHUH2_NOISE=0.6                                         evaluation noise of the sim matches (informational; the runner reads SIM_NOISE)
import { DEFAULT_WEIGHTS2 } from '../../src/ai2';
import { applyTuning2 } from '../../src/engine2';
import { setClock } from '../../src/sim2/runner';

export function applyEnv2(): void {
  const e = process.env;
  if (e.CHUH2_TIME) setClock(() => performance.now());
  if (e.CHUH2_TUNING) applyTuning2(JSON.parse(e.CHUH2_TUNING));
  if (e.CHUH2_WEIGHTS) Object.assign(DEFAULT_WEIGHTS2, JSON.parse(e.CHUH2_WEIGHTS));
}
