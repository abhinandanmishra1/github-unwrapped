import { randomUUID } from 'node:crypto';

export type JobStatus = {
  state: 'queued' | 'rendering' | 'done' | 'error';
  /** 0 to 1 */
  progress: number;
  /** While queued: jobs to finish before this one starts. */
  ahead?: number;
  file?: string;
  error?: string;
};

/** Resolves to the path of the file it made. */
export type Job = (onProgress: (progress: number) => void) => Promise<string>;

/**
 * An in-memory job queue. A key that is queued or rendering maps to one job; once that job
 * finishes the key is free again. Only the last `keepFinished` finished statuses are kept.
 */
export function createQueue(concurrency = 1, keepFinished = 200) {
  const statuses = new Map<string, JobStatus>();
  const activeIds = new Map<string, string>();
  const waiting: { id: string; start: () => void }[] = [];
  const finished: string[] = [];
  let running = 0;

  function startNext() {
    while (running < concurrency && waiting.length > 0) waiting.shift()!.start();
  }

  async function run(key: string, id: string, job: Job) {
    running += 1;
    const status: JobStatus = { state: 'rendering', progress: 0 };
    statuses.set(id, status);
    try {
      const file = await job((progress) => {
        status.progress = progress;
      });
      statuses.set(id, { state: 'done', progress: 1, file });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      statuses.set(id, { state: 'error', progress: status.progress, error: message });
    }
    running -= 1;
    activeIds.delete(key);
    finished.push(id);
    if (finished.length > keepFinished) statuses.delete(finished.shift()!);
    startNext();
  }

  return {
    enqueue(key: string, job: Job): { id: string } {
      const active = activeIds.get(key);
      if (active) return { id: active };
      const id = randomUUID();
      activeIds.set(key, id);
      statuses.set(id, { state: 'queued', progress: 0 });
      waiting.push({ id, start: () => void run(key, id, job) });
      startNext();
      return { id };
    },
    /** Undefined for an id that never existed or has been forgotten. */
    status(id: string): JobStatus | undefined {
      const status = statuses.get(id);
      if (status?.state !== 'queued') return status && { ...status };
      return { ...status, ahead: running + waiting.findIndex((entry) => entry.id === id) };
    },
    /** Whether a job with this key is queued or running. */
    has(key: string): boolean {
      return activeIds.has(key);
    },
    waiting(): number {
      return waiting.length;
    },
  };
}
