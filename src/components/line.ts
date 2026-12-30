// The order in which videos are made: one at a time, what somebody waits for before what is only
// being got ready. Free of React and of the renderer, so that it can be tested.

export type Progress = { /** 0 to 1. */ progress: number; /** Seconds to go, null while unknown. */ left: number | null };

/** What the maker of a video listens to. */
export class Control {
  private readonly aborting = new AbortController();
  private listener: () => void = () => {};
  paused = false;

  get signal(): AbortSignal {
    return this.aborting.signal;
  }

  abort(): void {
    this.aborting.abort();
  }

  pause(paused: boolean): void {
    if (this.paused === paused) return;
    this.paused = paused;
    this.listener();
  }

  onPause(listener: () => void): void {
    this.listener = listener;
    listener();
  }
}

/** `eager` work is waited for; the rest steps aside for the preview and for anything eager. */
export type Status = { state: 'queued'; eager: boolean } | ({ state: 'rendering'; eager: boolean; paused: boolean } & Progress);

type Work<T> = (control: Control, onProgress: (progress: Progress) => void) => Promise<T>;
type Job<T> = { key: string; eager: boolean; work: Work<T>; control: Control; at: Progress; promise: Promise<T | null>; settle: (result: T | null) => void; fail: (error: unknown) => void };

export class Line<T> {
  private waiting: Job<T>[] = [];
  private current: Job<T> | null = null;
  private held = false;

  constructor(private readonly tell: (key: string, status: Status) => void) {}

  /** Whether somebody is waiting for a video. */
  get busy(): boolean {
    return Boolean(this.current?.eager) || this.waiting.some(({ eager }) => eager);
  }

  /** Resolves to what the work makes, or to null when it was dropped. The same key is only ever made once at a time. */
  add(key: string, eager: boolean, work: Work<T>): Promise<T | null> {
    const known = [this.current, ...this.waiting].find((job) => job?.key === key);
    if (known) {
      known.eager ||= eager;
      this.settle();
      return known.promise;
    }
    let settle!: Job<T>['settle'];
    let fail!: Job<T>['fail'];
    const promise = new Promise<T | null>((resolve, reject) => {
      settle = resolve;
      fail = reject;
    });
    this.waiting.push({ key, eager, work, control: new Control(), at: { progress: 0, left: null }, promise, settle, fail });
    this.settle();
    return promise;
  }

  /** Holds back whatever nobody waits for, while the preview needs the processor. */
  hold(held: boolean): void {
    this.held = held;
    this.settle();
  }

  /** Forgets what nobody waits for, or everything. */
  drop({ eager = false }: { eager?: boolean } = {}): void {
    const going = this.waiting.filter((job) => eager || !job.eager);
    this.waiting = this.waiting.filter((job) => !going.includes(job));
    for (const job of going) job.settle(null);
    if (this.current && (eager || !this.current.eager)) this.current.control.abort();
  }

  /** Brings everything into line after a change. */
  private settle(): void {
    this.waiting.sort((a, b) => Number(b.eager) - Number(a.eager));
    if (this.current && !this.current.eager && this.waiting[0]?.eager) this.current.control.abort();
    if (!this.current) {
      this.current = this.waiting.shift() ?? null;
      if (this.current) void this.run(this.current);
    }
    this.current?.control.pause(this.held && !this.current.eager);
    if (this.current) this.report(this.current);
    for (const { key, eager } of this.waiting) this.tell(key, { state: 'queued', eager });
  }

  private report({ key, eager, control, at }: Job<T>): void {
    if (!control.signal.aborted) this.tell(key, { state: 'rendering', eager, paused: control.paused, ...at });
  }

  private async run(job: Job<T>): Promise<void> {
    try {
      const made = await job.work(job.control, (at) => {
        job.at = at;
        this.report(job);
      });
      job.settle(job.control.signal.aborted ? null : made);
    } catch (error) {
      // Being dropped is no failure.
      if (job.control.signal.aborted) job.settle(null);
      else job.fail(error);
    } finally {
      this.current = null;
      this.settle();
    }
  }
}
