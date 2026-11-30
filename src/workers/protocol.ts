export type ToWorker =
  | { type: 'init'; file: Uint8Array }
  | { type: 'scan'; start: number; end: number };

export type FromWorker =
  | { type: 'chunk-done'; start: number; end: number }
  | { type: 'found'; accountId: number }
  | { type: 'error'; message: string };
