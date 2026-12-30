import { describe, expect, it, vi } from 'vitest';
import { createQueue } from './queue';

function deferred() {
  let resolve!: (file: string) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<string>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { job: vi.fn((_onProgress: (p: number) => void) => promise), resolve, reject };
}

const settled = () => new Promise((resolve) => setImmediate(resolve));

describe('createQueue', () => {
  it('gives the same id for a key that is queued or running', () => {
    const queue = createQueue();
    const running = deferred();
    const waiting = deferred();
    const a = queue.enqueue('a', running.job);
    const b = queue.enqueue('b', waiting.job);

    expect(queue.enqueue('a', deferred().job)).toEqual(a);
    expect(queue.enqueue('b', deferred().job)).toEqual(b);
    expect(b.id).not.toBe(a.id);
    expect(running.job).toHaveBeenCalledTimes(1);
  });

  it('keeps a second job queued until the first resolves', async () => {
    const queue = createQueue(1);
    const first = deferred();
    const second = deferred();
    const a = queue.enqueue('a', first.job);
    const b = queue.enqueue('b', second.job);

    expect(queue.status(a.id)).toEqual({ state: 'rendering', progress: 0 });
    expect(queue.status(b.id)).toEqual({ state: 'queued', progress: 0, ahead: 1 });
    expect(second.job).not.toHaveBeenCalled();

    first.resolve('/a.mp4');
    await settled();

    expect(queue.status(a.id)).toEqual({ state: 'done', progress: 1, file: '/a.mp4' });
    expect(queue.status(b.id)?.state).toBe('rendering');
    expect(second.job).toHaveBeenCalledTimes(1);
  });

  it('runs as many jobs at once as its concurrency allows', () => {
    const queue = createQueue(2);
    const ids = ['a', 'b', 'c'].map((key) => queue.enqueue(key, deferred().job).id);

    expect(ids.map((id) => queue.status(id)?.state)).toEqual(['rendering', 'rendering', 'queued']);
  });

  it('reports the progress of a running job', () => {
    const queue = createQueue();
    const { job } = deferred();
    const { id } = queue.enqueue('a', job);

    job.mock.calls[0][0](0.4);

    expect(queue.status(id)).toEqual({ state: 'rendering', progress: 0.4 });
  });

  it('records the message of a failing job and moves on', async () => {
    const queue = createQueue();
    const failing = deferred();
    const next = deferred();
    const a = queue.enqueue('a', failing.job);
    queue.enqueue('b', next.job);

    failing.reject(new Error('no browser'));
    await settled();

    expect(queue.status(a.id)).toEqual({ state: 'error', progress: 0, error: 'no browser' });
    expect(next.job).toHaveBeenCalledTimes(1);
  });

  it('treats a job that throws straight away as a failed one', async () => {
    const queue = createQueue();
    const { id } = queue.enqueue('a', () => {
      throw new Error('bad input');
    });
    await settled();

    expect(queue.status(id)).toMatchObject({ state: 'error', error: 'bad input' });
  });

  it('lets a failed key be enqueued again', async () => {
    const queue = createQueue();
    const failing = deferred();
    const a = queue.enqueue('a', failing.job);
    failing.reject(new Error('boom'));
    await settled();

    const retry = deferred();
    const b = queue.enqueue('a', retry.job);

    expect(b.id).not.toBe(a.id);
    expect(retry.job).toHaveBeenCalledTimes(1);
  });

  it('forgets the oldest finished statuses beyond its limit', async () => {
    const queue = createQueue(1, 2);
    const ids = ['a', 'b', 'c'].map((key) => queue.enqueue(key, async () => `/${key}.mp4`).id);
    await settled();

    expect(queue.status(ids[0])).toBeUndefined();
    expect(queue.status(ids[1])?.state).toBe('done');
    expect(queue.status(ids[2])?.state).toBe('done');
  });

  it('counts the jobs ahead of a queued one', () => {
    const queue = createQueue(1);
    const ids = ['a', 'b', 'c'].map((key) => queue.enqueue(key, deferred().job).id);

    expect(ids.map((id) => queue.status(id)?.ahead)).toEqual([undefined, 1, 2]);
    expect(queue.waiting()).toBe(2);
    expect(queue.has('c')).toBe(true);
    expect(queue.has('d')).toBe(false);
  });

  it('knows nothing about an unknown id', () => {
    expect(createQueue().status('nope')).toBeUndefined();
  });
});
