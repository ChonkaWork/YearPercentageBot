import { parentPort } from 'node:worker_threads';
import { applyEnv } from './env';
import { runJob } from './jobs';
import type { Job } from './jobs';

applyEnv();
parentPort!.on('message', (m: { id: number; job: Job }) => {
  parentPort!.postMessage({ id: m.id, result: runJob(m.job) });
});
