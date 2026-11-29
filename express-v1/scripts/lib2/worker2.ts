import { parentPort } from 'node:worker_threads';
import { applyEnv2 } from './env2';
import { runJob2 } from './jobs2';
import type { Job2 } from './jobs2';

applyEnv2();
parentPort!.on('message', (m: { id: number; job: Job2 }) => {
  parentPort!.postMessage({ id: m.id, result: runJob2(m.job) });
});
