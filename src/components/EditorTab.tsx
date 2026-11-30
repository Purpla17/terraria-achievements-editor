import { useEffect, useMemo, useRef, useState } from 'react';
import {
  catalogNumberType,
  listAchievements,
  looksLikeAchievements,
  setConditionField,
  type Status,
} from '../lib/achievements.ts';
import { BLANK_FILE_STEAM_ID, blankFileBytes } from '../lib/blank.ts';
import type { JsonObject } from '../lib/bson.ts';
import { conditionLabel } from '../lib/condition-labels.ts';
import { decryptSave, encryptBytes } from '../lib/crypto.ts';
import { downloadSaveFile, errorMessage, SAVE_FILE_NAME, type LoadedFile } from '../lib/files.ts';
import { serializePayload, type Payload } from '../lib/payload.ts';
import { checkSteamId } from '../lib/steamid.ts';
import { AchievementCard, STATUS_LABELS, type CardActions } from './AchievementCard.tsx';
import type { Handoff } from './types.ts';
import { Button, ConfirmDialog, CopyButton, FileDrop, Notice, Panel, SafetyReminder, SteamIdInput } from './ui.tsx';

interface Session {
  fileName: string;
  steamId: string;
  payload: Payload;
  data: JsonObject;
  /** The document as loaded or as last exported, for the unsaved-changes check. */
  savedData: JsonObject;
}

type Filter = 'all' | Status;
const FILTERS: Filter[] = ['all', 'completed', 'in-progress', 'locked'];

type Confirm = { kind: 'close' } | { kind: 'replace'; file: LoadedFile; steamId: string };

export function EditorTab({ incoming }: { incoming?: Handoff }) {
  const [file, setFile] = useState<LoadedFile | null>(null);
  const [steamId, setSteamId] = useState('');
  const [session, setSession] = useState<Session | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState<Confirm | null>(null);
  const latestRequest = useRef(0);

  const dirty = session !== null && session.data !== session.savedData;
  const dirtyRef = useRef(dirty);
  dirtyRef.current = dirty;

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    addEventListener('beforeunload', warn);
    return () => removeEventListener('beforeunload', warn);
  }, [dirty]);

  /**
   * @param nextSteamId the account the file is exported for
   * @param decryptId the account the file is currently encrypted for, if different
   */
  async function open(nextFile: LoadedFile, nextSteamId: string, decryptId = nextSteamId) {
    const request = ++latestRequest.current;
    setFile(nextFile);
    setSteamId(nextSteamId);
    setSession(null);
    setError('');
    setBusy(true);
    try {
      const { payload } = await decryptSave(nextFile.bytes, decryptId);
      if (request !== latestRequest.current) return;
      if (!looksLikeAchievements(payload.data)) {
        throw new Error('The file decrypted, but it does not contain any achievement data.');
      }
      setSession({
        fileName: nextFile.name,
        steamId: nextSteamId.trim(),
        payload,
        data: payload.data,
        savedData: payload.data,
      });
    } catch (e) {
      if (request === latestRequest.current) setError(errorMessage(e));
    } finally {
      if (request === latestRequest.current) setBusy(false);
    }
  }

  useEffect(() => {
    if (!incoming) return;
    if (dirtyRef.current) setConfirm({ kind: 'replace', file: incoming.file, steamId: incoming.steamId });
    else void open(incoming.file, incoming.steamId);
    // Only a new handoff should trigger this.
  }, [incoming?.id]);

  function close() {
    latestRequest.current++;
    setSession(null);
    setFile(null);
    setError('');
    setBusy(false);
  }

  if (!session) {
    const idCheck = checkSteamId(steamId);
    const validId = idCheck.ok;
    // A blank save is exported for the typed ID, so the placeholder zero ID will not do.
    const canStartBlank = idCheck.ok && idCheck.value !== 0n && !busy;
    return (
      <Panel title="Open a save file" className="mx-auto max-w-2xl">
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (file && validId && !busy) void open(file, steamId);
          }}
        >
          <FileDrop
            file={file}
            onFile={(f) => {
              setFile(f);
              setError('');
            }}
          />
          <SteamIdInput label="Your SteamID64" value={steamId} onChange={setSteamId} />
          {error && <Notice tone="error">{error}</Notice>}
          <Button type="submit" variant="primary" disabled={!file || !validId || busy}>
            {busy ? 'Decrypting…' : 'Decrypt & edit'}
          </Button>

          <div className="space-y-2 border-t border-edge pt-4">
            <p className="text-sm text-muted">
              No save file? Start from a blank one with every achievement locked. Enter your SteamID64 above first; the
              exported file will be encrypted for it.
            </p>
            <Button
              disabled={!canStartBlank}
              onClick={() =>
                void open({ name: 'Blank file', bytes: blankFileBytes() }, steamId, BLANK_FILE_STEAM_ID)
              }
            >
              Load Blank File
            </Button>
          </div>
        </form>
      </Panel>
    );
  }

  return (
    <>
      <Editor
        session={session}
        dirty={dirty}
        setSession={setSession}
        onClose={() => (dirty ? setConfirm({ kind: 'close' }) : close())}
      />
      {confirm && (
        <ConfirmDialog
          title="Discard unsaved changes?"
          confirmLabel="Discard changes"
          onCancel={() => setConfirm(null)}
          onConfirm={() => {
            setConfirm(null);
            if (confirm.kind === 'replace') void open(confirm.file, confirm.steamId);
            else close();
          }}
        >
          You have edits that have not been exported.
        </ConfirmDialog>
      )}
    </>
  );
}

function Editor({
  session,
  dirty,
  setSession,
  onClose,
}: {
  session: Session;
  dirty: boolean;
  setSession: React.Dispatch<React.SetStateAction<Session | null>>;
  onClose: () => void;
}) {
  const [view, setView] = useState<'list' | 'raw'>('list');
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [exporting, setExporting] = useState(false);
  const [exported, setExported] = useState(false);
  const [error, setError] = useState('');

  const achievements = useMemo(() => listAchievements(session.data), [session.data]);
  const counts = useMemo(() => {
    const result: Record<Filter, number> = { all: achievements.length, completed: 0, 'in-progress': 0, locked: 0 };
    for (const a of achievements) result[a.status]++;
    return result;
  }, [achievements]);

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return achievements.filter(
      (a) =>
        (filter === 'all' || a.status === filter) &&
        (needle === '' ||
          [a.title, a.key, a.description, ...a.conditions.flatMap((c) => [c.name, conditionLabel(a.key, c.name)])].some(
            (text) => text.toLowerCase().includes(needle),
          )),
    );
  }, [achievements, query, filter]);

  const actions = useMemo<CardActions>(
    () => ({
      setField: (key, condition, field, value) =>
        setSession((s) => s && { ...s, data: setConditionField(s.data, key, condition, field, value) }),
    }),
    [setSession],
  );

  useEffect(() => {
    if (dirty) setExported(false);
  }, [dirty, session.data]);

  async function exportFile() {
    setExporting(true);
    setError('');
    try {
      const { payload, data, steamId } = session;
      const bytes = await encryptBytes(serializePayload(payload, data, catalogNumberType), steamId);
      downloadSaveFile(bytes);
      setSession((s) => s && { ...s, savedData: data });
      setExported(true);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setExporting(false);
    }
  }

  const raw = useMemo(() => (view === 'raw' ? JSON.stringify(session.data, null, 2) : ''), [view, session.data]);

  return (
    <div className="space-y-4">
      <Panel>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-2xl font-bold">
              <span className="text-grass">{counts.completed}</span> / {counts.all}{' '}
              <span className="text-base font-semibold text-muted">Unlocked</span>
            </p>
            <p className="font-mono text-xs break-all text-muted">
              {session.fileName} · SteamID64 <span className="text-sky">{session.steamId}</span> ·{' '}
              {session.payload.format.toUpperCase()}
              {dirty && <span className="text-gold"> · unsaved changes</span>}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button onClick={onClose}>Close file</Button>
            <Button variant="primary" onClick={() => void exportFile()} disabled={exporting}>
              {exporting ? 'Encrypting…' : `Export ${SAVE_FILE_NAME}`}
            </Button>
          </div>
        </div>
        <div className="mt-3 space-y-2">
          {exported && <Notice tone="success">Exported. Check your downloads folder.</Notice>}
          {error && <Notice tone="error">{error}</Notice>}
          <SafetyReminder />
        </div>
      </Panel>

      <div className="flex gap-1" role="group" aria-label="View">
        {(
          [
            ['list', 'Achievements'],
            ['raw', 'Raw JSON View'],
          ] as const
        ).map(([id, label]) => (
          <Button key={id} aria-pressed={view === id} className={view === id ? 'border-gold! text-gold' : ''} onClick={() => setView(id)}>
            {label}
          </Button>
        ))}
      </div>

      {view === 'raw' ? (
        <Panel>
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-muted">
              Read-only view of the current document
              {session.payload.format === 'bson' && ' (stored in the file as BSON, shown here as JSON)'}.
            </p>
            <CopyButton text={raw} label="Copy JSON" />
          </div>
          <pre
            tabIndex={0}
            className="max-h-[65vh] overflow-auto rounded-md border border-edge bg-night p-3 font-mono text-xs"
          >
            {raw}
          </pre>
        </Panel>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-3">
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search title, key or condition…"
              aria-label="Search achievements"
              className="min-w-0 flex-1 basis-64 rounded-md border-2 border-edge bg-night px-3 py-2"
            />
            <div className="flex flex-wrap gap-1" role="group" aria-label="Filter by status">
              {FILTERS.map((id) => (
                <button
                  key={id}
                  type="button"
                  aria-pressed={filter === id}
                  onClick={() => setFilter(id)}
                  className={`rounded-full border-2 px-3 py-1 text-sm font-semibold ${
                    filter === id ? 'border-gold bg-gold/15 text-gold' : 'border-edge text-muted hover:text-ink'
                  }`}
                >
                  {id === 'all' ? 'All' : STATUS_LABELS[id]} <span className="font-mono text-xs">{counts[id]}</span>
                </button>
              ))}
            </div>
          </div>
          {visible.length === 0 ? (
            <p className="py-10 text-center text-muted">No achievements match.</p>
          ) : (
            <ul className="grid items-start gap-3 sm:grid-cols-2">
              {visible.map((achievement) => (
                <AchievementCard
                  key={achievement.key}
                  achievement={achievement}
                  numberTypes={session.payload.numberTypes}
                  actions={actions}
                />
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
}
