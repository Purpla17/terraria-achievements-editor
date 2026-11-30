/**
 * Splits an accountId range into chunks and feeds them to a pool of workers.
 * Pausing stops handing out chunks; chunks already running finish first.
 */
import type { FromWorker, ToWorker } from '../workers/protocol.ts';

/** About a tenth of a second per worker, so progress and pause feel immediate. */
export const CHUNK_SIZE = 200_000;
const RATE_WINDOW_MS = 4_000;

export type PoolState = 'running' | 'paused' | 'found' | 'exhausted' | 'cancelled' | 'error';

export interface PoolSnapshot {
  state: PoolState;
  start: number;
  /** Exclusive. */
  end: number;
  scanned: number;
  /** Every accountId below this has been checked. */
  frontier: number;
  keysPerSecond: number;
  /** Time spent running, excluding pauses. */
  activeMs: number;
  workers: number;
  foundAccountId?: number;
  error?: string;
}

export interface PoolWorker {
  postMessage(message: ToWorker): void;
  terminate(): void;
  onmessage: ((event: { data: FromWorker }) => void) | null;
  onerror: ((event: { message?: string }) => void) | null;
}

export interface PoolOptions {
  file: Uint8Array;
  start: number;
  end: number;
  createWorker: () => PoolWorker;
  size?: number;
  chunkSize?: number;
  onUpdate: (snapshot: PoolSnapshot) => void;
  now?: () => number;
}

export const defaultPoolSize = () => Math.min(globalThis.navigator?.hardwareConcurrency || 4, 8);

export class RecoveryPool {
  private readonly options: PoolOptions;
  private readonly chunkSize: number;
  private readonly now: () => number;
  private readonly workers: PoolWorker[] = [];
  private readonly idle = new Set<PoolWorker>();
  /** Chunk start per busy worker, used to compute the frontier. */
  private readonly inFlight = new Map<PoolWorker, number>();
  private state: PoolState = 'paused';
  private nextStart: number;
  private scanned = 0;
  private activeMs = 0;
  private resumedAt = 0;
  private samples: { time: number; scanned: number }[] = [];
  private foundAccountId?: number;
  private error?: string;

  constructor(options: PoolOptions) {
    if (!(options.start >= 0 && options.end <= 2 ** 32 && options.start < options.end)) {
      throw new RangeError('Search range must satisfy 0 ≤ start < end ≤ 2^32.');
    }
    this.options = options;
    this.chunkSize = options.chunkSize ?? CHUNK_SIZE;
    this.now = options.now ?? (() => performance.now());
    this.nextStart = options.start;
  }

  start(): void {
    if (this.workers.length) return;
    const size = Math.max(1, this.options.size ?? defaultPoolSize());
    try {
      for (let i = 0; i < size; i++) {
        const worker = this.options.createWorker();
        worker.onmessage = (event) => this.handle(worker, event.data);
        worker.onerror = (event) => this.fail(event.message || 'A worker failed to load.');
        worker.postMessage({ type: 'init', file: this.options.file });
        this.workers.push(worker);
        this.idle.add(worker);
      }
    } catch (error) {
      this.fail(error instanceof Error ? error.message : String(error));
      return;
    }
    this.resume();
  }

  pause(): void {
    if (this.state !== 'running') return;
    this.stopClock();
    this.state = 'paused';
    this.emit();
  }

  resume(): void {
    if (this.state !== 'paused') return;
    this.state = 'running';
    this.resumedAt = this.now();
    this.samples = [{ time: this.resumedAt, scanned: this.scanned }];
    for (const worker of [...this.idle]) this.dispatch(worker);
    this.emit();
  }

  cancel(): void {
    if (this.state !== 'running' && this.state !== 'paused') return;
    this.finish('cancelled');
  }

  snapshot(): PoolSnapshot {
    const running = this.state === 'running';
    const first = this.samples[0];
    const last = this.samples[this.samples.length - 1];
    const span = first && last ? last.time - first.time : 0;
    return {
      state: this.state,
      start: this.options.start,
      end: this.options.end,
      scanned: this.scanned,
      frontier: Math.min(this.nextStart, ...this.inFlight.values()),
      keysPerSecond: running && span > 0 ? ((last.scanned - first.scanned) / span) * 1000 : 0,
      activeMs: this.activeMs + (running ? this.now() - this.resumedAt : 0),
      workers: this.workers.length,
      foundAccountId: this.foundAccountId,
      error: this.error,
    };
  }

  private dispatch(worker: PoolWorker): void {
    if (this.state !== 'running' || this.nextStart >= this.options.end) return;
    const start = this.nextStart;
    const end = Math.min(start + this.chunkSize, this.options.end);
    this.nextStart = end;
    this.idle.delete(worker);
    this.inFlight.set(worker, start);
    worker.postMessage({ type: 'scan', start, end });
  }

  private handle(worker: PoolWorker, message: FromWorker): void {
    if (this.state !== 'running' && this.state !== 'paused') return;
    if (message.type === 'error') return this.fail(message.message);
    if (message.type === 'found') {
      this.foundAccountId = message.accountId;
      return this.finish('found');
    }

    this.scanned += message.end - message.start;
    this.inFlight.delete(worker);
    this.idle.add(worker);

    const time = this.now();
    this.samples.push({ time, scanned: this.scanned });
    while (this.samples.length > 2 && time - this.samples[0].time > RATE_WINDOW_MS) this.samples.shift();

    if (this.nextStart >= this.options.end && this.inFlight.size === 0) return this.finish('exhausted');
    this.dispatch(worker);
    this.emit();
  }

  private stopClock(): void {
    if (this.state === 'running') this.activeMs += this.now() - this.resumedAt;
  }

  private fail(message: string): void {
    this.error = message;
    this.finish('error');
  }

  private finish(state: PoolState): void {
    this.stopClock();
    this.state = state;
    for (const worker of this.workers) worker.terminate();
    this.idle.clear();
    this.emit();
  }

  private emit(): void {
    this.options.onUpdate(this.snapshot());
  }
}
