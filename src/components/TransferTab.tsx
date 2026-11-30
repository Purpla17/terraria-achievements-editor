import { useEffect, useRef, useState } from 'react';
import { countUnlocked, looksLikeAchievements } from '../lib/achievements.ts';
import { transferSave } from '../lib/crypto.ts';
import { downloadSaveFile, errorMessage, SAVE_FILE_NAME, type LoadedFile } from '../lib/files.ts';
import { checkSteamId } from '../lib/steamid.ts';
import type { Handoff } from './types.ts';
import { Button, FileDrop, Notice, Panel, SafetyReminder, SteamIdInput } from './ui.tsx';

interface Summary {
  output: Uint8Array<ArrayBuffer>;
  unlocked: number;
  total: number;
  source: string;
  target: string;
}

export function TransferTab({ incoming }: { incoming?: Handoff }) {
  const [file, setFile] = useState<LoadedFile | null>(null);
  const [source, setSource] = useState('');
  const [target, setTarget] = useState('');
  const [summary, setSummary] = useState<Summary | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const latestRequest = useRef(0);

  /** Any input change makes an earlier result stale. */
  function invalidate() {
    latestRequest.current++;
    setSummary(null);
    setError('');
    setBusy(false);
  }

  useEffect(() => {
    if (!incoming) return;
    invalidate();
    setFile(incoming.file);
    setSource(incoming.steamId);
  }, [incoming?.id]);

  const sourceCheck = checkSteamId(source);
  const targetCheck = checkSteamId(target);
  const sameId = sourceCheck.ok && targetCheck.ok && sourceCheck.value === targetCheck.value;
  const ready = file !== null && sourceCheck.ok && targetCheck.ok && !sameId && !busy;

  async function transfer() {
    if (!file) return;
    invalidate();
    const request = latestRequest.current;
    setBusy(true);
    try {
      const { output, payload } = await transferSave(file.bytes, source, target);
      if (request !== latestRequest.current) return;
      if (!looksLikeAchievements(payload.data)) {
        throw new Error('The file decrypted, but it does not contain any achievement data.');
      }
      setSummary({
        output,
        ...countUnlocked(payload.data),
        source: source.trim(),
        target: target.trim(),
      });
    } catch (e) {
      if (request === latestRequest.current) setError(errorMessage(e));
    } finally {
      if (request === latestRequest.current) setBusy(false);
    }
  }

  return (
    <Panel title="Transfer achievements to another Steam account" className="mx-auto max-w-2xl">
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (ready) void transfer();
        }}
      >
        <FileDrop
          file={file}
          onFile={(f) => {
            invalidate();
            setFile(f);
          }}
        />
        <SteamIdInput
          label="Source SteamID64 (account that created the file)"
          value={source}
          onChange={(v) => {
            invalidate();
            setSource(v);
          }}
        />
        <SteamIdInput
          label="Target SteamID64 (destination account)"
          value={target}
          onChange={(v) => {
            invalidate();
            setTarget(v);
          }}
        />
        {sameId && <Notice tone="warning">Source and target are the same account, so there is nothing to transfer.</Notice>}
        {error && <Notice tone="error">{error}</Notice>}
        <Button type="submit" variant="primary" disabled={!ready}>
          {busy ? 'Re-signing…' : 'Transfer'}
        </Button>
      </form>

      {summary && (
        <div className="mt-5 space-y-3 border-t border-edge pt-4">
          <Notice tone="success">Transfer successful.</Notice>
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
            <dt className="text-muted">Unlocked achievements</dt>
            <dd className="font-mono text-grass">
              {summary.unlocked} of {summary.total} in the file
            </dd>
            <dt className="text-muted">From</dt>
            <dd className="font-mono break-all">{summary.source}</dd>
            <dt className="text-muted">To</dt>
            <dd className="font-mono break-all text-sky">{summary.target}</dd>
          </dl>
          <Button variant="primary" onClick={() => downloadSaveFile(summary.output)}>
            Download Transferred {SAVE_FILE_NAME}
          </Button>
          <SafetyReminder />
        </div>
      )}
    </Panel>
  );
}
