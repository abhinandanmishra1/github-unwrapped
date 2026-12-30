import { describe, expect, it, vi } from 'vitest';
import { Line, type Control, type Progress, type Status } from './line';

type Started = { control: Control; onProgress: (progress: Progress) => void; finish: (result: string) => void; fail: (error: Error) => void };

function setUp() {
  const statuses: Record<string, Status> = {};
  const started: Record<string, Started> = {};
  const line = new Line<string>((key, status) => (statuses[key] = status));
  const add = (key: string, eager: boolean) =>
    line.add(key, eager, (control, onProgress) => {
      return new Promise((finish, fail) => {
        started[key] = { control, onProgress, finish, fail };
        control.signal.addEventListener('abort', () => fail(new Error('aborted')));
      });
    });
  return { line, statuses, started, add };
}

describe('Line', () => {
  it('makes one at a time, what somebody waits for first', async () => {
    const { started, statuses, add } = setUp();
    const first = add('first', true);
    void add('spare', false);
    void add('second', true);
    expect(Object.keys(started)).toEqual(['first']);
    expect(statuses.second).toEqual({ state: 'queued', eager: true });
    started.first.finish('video');
    expect(await first).toBe('video');
    await vi.waitFor(() => expect(Object.keys(started)).toEqual(['first', 'second']));
  });

  it('gives up on spare work when somebody asks for another video', async () => {
    const { started, add } = setUp();
    const spare = add('spare', false);
    void add('wanted', true);
    expect(started.spare.control.signal.aborted).toBe(true);
    expect(await spare).toBeNull();
    await vi.waitFor(() => expect(started).toHaveProperty('wanted'));
  });

  it('goes on with the same video when it is asked for halfway', async () => {
    const { started, statuses, add } = setUp();
    const spare = add('story', false);
    started.story.onProgress({ progress: 0.5, left: 20 });
    expect(add('story', true)).toBe(spare);
    expect(statuses.story).toEqual({ state: 'rendering', eager: true, paused: false, progress: 0.5, left: 20 });
    started.story.finish('video');
    expect(await spare).toBe('video');
  });

  it('holds spare work while the preview plays, and nothing else', () => {
    const { line, started, statuses, add } = setUp();
    const listener = vi.fn();
    void add('story', false);
    started.story.control.onPause(listener);
    line.hold(true);
    expect(started.story.control.paused).toBe(true);
    expect(statuses.story).toMatchObject({ paused: true });
    void add('story', true);
    expect(started.story.control.paused).toBe(false);
    expect(listener).toHaveBeenCalledTimes(3);
  });

  it('drops spare work, or all of it', async () => {
    const { line, add } = setUp();
    const wanted = add('wanted', true);
    const spare = add('spare', false);
    line.drop();
    expect(await spare).toBeNull();
    expect(line.busy).toBe(true);
    line.drop({ eager: true });
    expect(await wanted).toBeNull();
    expect(line.busy).toBe(false);
  });

  it('passes a failure on and carries on with the next', async () => {
    const { started, add } = setUp();
    const first = add('first', true);
    void add('second', true);
    started.first.fail(new Error('out of memory'));
    await expect(first).rejects.toThrow('out of memory');
    await vi.waitFor(() => expect(started).toHaveProperty('second'));
  });
});
