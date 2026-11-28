import { availableParallelism } from 'node:os';
import { Worker } from 'node:worker_threads';
import type { Job2, JobResult2 } from './jobs2';

/** Runs jobs on worker threads (tsx loader); results come back in job order. */
export async function runPool2(jobs: Job2[], onDone?: (done: number, total: number) => void): Promise<JobResult2[]> {
  const n = Math.max(1, Math.min(jobs.length, Number(process.env.SIM_WORKERS) || availableParallelism()));
  const results: JobResult2[] = new Array(jobs.length);
  let next = 0, done = 0;
  const url = new URL('./worker2.ts', import.meta.url);
  await Promise.all(Array.from({ length: n }, () => new Promise<void>((resolve, reject) => {
    const w = new Worker(url, { execArgv: ['--import', 'tsx'] });
    const feed = (): void => {
      if (next >= jobs.length) { void w.terminate().then(() => resolve()); return; }
      const id = next++;
      w.postMessage({ id, job: jobs[id] });
    };
    w.on('message', (m: { id: number; result: JobResult2 }) => {
      results[m.id] = m.result;
      done++;
      onDone?.(done, jobs.length);
      feed();
    });
    w.on('error', reject);
    feed();
  })));
  return results;
}

export function chunks2(total: number, size: number): [number, number][] {
  const out: [number, number][] = [];
  for (let i = 0; i < total; i += size) out.push([i, Math.min(total, i + size)]);
  return out;
}
