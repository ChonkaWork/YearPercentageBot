// Experiment overrides from the environment, applied identically in the main thread and in the workers.
//   CHUH_TUNING='{"DELIVERY":2,"TRACK_WEIGHTS":{"halt":1}}'   engine constants (src/engine/tuning.ts)
//   CHUH_MAPGEN='{"lakeCells":4}'                              generator parameters
//   CHUH_REMOVE_ORDERS='longLine,square'                       orders taken out of the pool
//   CHUH_WEIGHTS='{"loose":[...]}'                             default bot weights
import { ORDER_IDS } from '../../src/engine/orders';
import { applyTuning } from '../../src/engine/tuning';
import { MAPGEN_PARAMS } from '../../src/content/mapgen';
import { setClock } from '../../src/sim/runner';
import { DEFAULT_WEIGHTS } from '../../src/ai/weights';

export function applyEnv(): void {
  const e = process.env;
  if (e.CHUH_TIME) setClock(() => performance.now());   // bot time per turn (size8 experiment)
  if (e.CHUH_TUNING) applyTuning(JSON.parse(e.CHUH_TUNING));
  if (e.CHUH_MAPGEN) Object.assign(MAPGEN_PARAMS, JSON.parse(e.CHUH_MAPGEN));
  if (e.CHUH_REMOVE_ORDERS) {
    for (const id of e.CHUH_REMOVE_ORDERS.split(',')) {
      const i = ORDER_IDS.indexOf(id as typeof ORDER_IDS[number]);
      if (i >= 0) ORDER_IDS.splice(i, 1);
    }
  }
  if (e.CHUH_WEIGHTS) Object.assign(DEFAULT_WEIGHTS, JSON.parse(e.CHUH_WEIGHTS));
}
