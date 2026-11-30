import { useEffect, useRef, useState } from 'react';
import { assertPlausibleFile } from '../lib/crypto.ts';
import { errorMessage, type LoadedFile } from '../lib/files.ts';
import { RecoveryPool, type PoolSnapshot, type PoolWorker } from '../lib/pool.ts';
import { RECOVERY_END_ACCOUNT_ID, RECOVERY_START_ACCOUNT_ID, steamIdFromAccountId } from '../lib/steamid.ts';
import { Button, CopyButton, FileDrop, Notice, Panel } from './ui.tsx';

const createWorker = () =>
  new Worker(new URL('../workers/bruteforce.worker.ts', import.meta.url), {
    type: 'module',
  }) as unknown as PoolWorker;

const TOTAL = RECOVERY_END_ACCOUNT_ID - RECOVERY_START_ACCOUNT_ID;

function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds)) return '—';
  const s = Math.round(seconds);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return h ? `${h}h ${m}m` : m ? `${m}m ${s % 60}s` : `${s}s`;
}

const STATE_LABELS: Record<PoolSnapshot['state'], string> = {
  running: 'Searching',
  paused: 'Paused',
  found: 'Found',
  exhausted: 'Not found',
  cancelled: 'Cancelled',
  error: 'Error',
};

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md border border-edge bg-night p-2">
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="font-mono text-sm break-all">{value}</dd>
    </div>
  );
}

export function RecoveryTab({
  onOpenInEditor,
  onSendToTransfer,
}: {
  onOpenInEditor: (file: LoadedFile, steamId: string) => void;
  onSendToTransfer: (file: LoadedFile, steamId: string) => void;
}) {
  const [file, setFile] = useState<LoadedFile | null>(null);
  const [snapshot, setSnapshot] = useState<PoolSnapshot | null>(null);
  const [error, setError] = useState('');
  const poolRef = useRef<RecoveryPool | null>(null);

  function discardPool() {
    const pool = poolRef.current;
    poolRef.current = null; // Detach first so its final update is ignored.
    pool?.cancel();
  }

  useEffect(() => discardPool, []);

  function chooseFile(next: LoadedFile) {
    discardPool();
    setSnapshot(null);
    setError('');
    try {
      assertPlausibleFile(next.bytes);
      setFile(next);
    } catch (e) {
      setFile(null);
      setError(errorMessage(e));
    }
  }

  function start() {
    if (!file) return;
    discardPool();
    setError('');
    const pool: RecoveryPool = new RecoveryPool({
      file: file.bytes,
      start: RECOVERY_START_ACCOUNT_ID,
      end: RECOVERY_END_ACCOUNT_ID,
      createWorker,
      onUpdate: (next) => {
        if (poolRef.current === pool) setSnapshot(next);
      },
    });
    poolRef.current = pool;
    pool.start();
  }

  const state = snapshot?.state;
  const active = state === 'running' || state === 'paused';
  const rate = snapshot?.keysPerSecond ?? 0;
  const foundId =
    snapshot?.foundAccountId !== undefined ? steamIdFromAccountId(snapshot.foundAccountId).toString() : null;

  return (
    <Panel title="Recover a forgotten SteamID64" className="mx-auto max-w-3xl">
      <div className="space-y-4">
        <Notice tone="info">Runs on your CPU. Keep this tab open and expect high CPU usage.</Notice>

        <FileDrop file={file} onFile={chooseFile} />

        {!window.isSecureContext && (
          <Notice tone="error">Web Crypto needs a secure context. Open this page over HTTPS or on localhost.</Notice>
        )}
        {error && <Notice tone="error">{error}</Notice>}

        <div className="flex flex-wrap gap-2">
          <Button variant="primary" onClick={start} disabled={!file || active}>
            Start
          </Button>
          {state === 'paused' ? (
            <Button onClick={() => poolRef.current?.resume()}>Resume</Button>
          ) : (
            <Button onClick={() => poolRef.current?.pause()} disabled={state !== 'running'}>
              Pause
            </Button>
          )}
          <Button variant="danger" onClick={() => poolRef.current?.cancel()} disabled={!active}>
            Cancel
          </Button>
        </div>

        {snapshot && (
          <div className="space-y-3">
            <p role="status" className="text-sm font-bold text-gold">
              {STATE_LABELS[snapshot.state]}
            </p>
            <dl className="grid gap-2 sm:grid-cols-2">
              <Stat label="Time running" value={formatDuration(snapshot.activeMs / 1000)} />
              <Stat
                label="Time left, worst case"
                value={rate ? formatDuration((TOTAL - snapshot.scanned) / rate) : '—'}
              />
            </dl>
          </div>
        )}

        {state === 'error' && <Notice tone="error">{snapshot?.error}</Notice>}
        {state === 'exhausted' && (
          <Notice tone="warning">
            No SteamID64 decrypts this file. It is probably damaged, or not an achievements-steam.dat.
          </Notice>
        )}

        {foundId && file && (
          <Notice tone="success">
            <p className="font-bold">SteamID64 recovered and verified against the whole file:</p>
            <p className="my-2 font-mono text-2xl break-all text-grass select-all">{foundId}</p>
            <div className="flex flex-wrap gap-2">
              <CopyButton text={foundId} />
              <Button variant="primary" onClick={() => onOpenInEditor(file, foundId)}>
                Open in Achievement Editor
              </Button>
              <Button onClick={() => onSendToTransfer(file, foundId)}>Send to Transfer Tool</Button>
            </div>
          </Notice>
        )}
      </div>
    </Panel>
  );
}
