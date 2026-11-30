import { useEffect, useRef, useState } from 'react';
import { EditorTab } from './components/EditorTab.tsx';
import { RecoveryTab } from './components/RecoveryTab.tsx';
import { SteamSyncNotice } from './components/SteamSyncNotice.tsx';
import { TransferTab } from './components/TransferTab.tsx';
import type { Handoff } from './components/types.ts';
import type { LoadedFile } from './lib/files.ts';

const TABS = [
  { id: 'editor', label: 'Achievement Editor' },
  { id: 'transfer', label: 'Transfer Achievements' },
  { id: 'recovery', label: 'SteamID Recovery', badge: 'Experimental' },
] as const;

type TabId = (typeof TABS)[number]['id'];

export function App() {
  const [tab, setTab] = useState<TabId>('editor');
  const [toEditor, setToEditor] = useState<Handoff>();
  const [toTransfer, setToTransfer] = useState<Handoff>();
  const handoffCount = useRef(0);

  // A file dropped outside a drop zone must not navigate away and lose edits.
  useEffect(() => {
    const block = (event: DragEvent) => event.preventDefault();
    addEventListener('dragover', block);
    addEventListener('drop', block);
    return () => {
      removeEventListener('dragover', block);
      removeEventListener('drop', block);
    };
  }, []);

  const handoff = (to: 'editor' | 'transfer') => (file: LoadedFile, steamId: string) => {
    const next = { id: ++handoffCount.current, file, steamId };
    if (to === 'editor') setToEditor(next);
    else setToTransfer(next);
    setTab(to);
    window.scrollTo({ top: 0 });
  };

  return (
    <div className="flex min-h-screen flex-col">
      {/* Outside the centered column, so it sits in the window's top right corner. */}
      <p className="px-3 pt-2 text-right text-xs text-muted">
        Made for Terraria 1.4.5.8, the latest version as of October 1, 2026.
      </p>
      <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-4">
        <div className="mt-3">
          <SteamSyncNotice />
        </div>
        <header className="pt-4 pb-6">
          <h1 className="text-2xl font-extrabold tracking-wide text-gold sm:text-3xl">Terraria Achievement Manager</h1>
          <p className="mt-1 text-sm text-muted">
            Edit, transfer and recover <span className="font-mono">achievements-steam.dat</span>.{' '}
            <span className="text-grass">Everything runs in your browser; nothing is uploaded.</span>
          </p>
          <nav className="mt-4 flex flex-wrap gap-1 border-b-2 border-edge" role="tablist" aria-label="Tools">
            {TABS.map((t) => (
              <button
                key={t.id}
                id={`tab-${t.id}`}
                type="button"
                role="tab"
                aria-selected={tab === t.id}
                aria-controls={`panel-${t.id}`}
                onClick={() => setTab(t.id)}
                className={`-mb-0.5 rounded-t-lg border-2 border-b-0 px-4 py-2 text-sm font-bold ${
                  tab === t.id ? 'border-edge bg-panel text-gold' : 'border-transparent text-muted hover:text-ink'
                }`}
              >
                {t.label}
                {'badge' in t && (
                  <span className="ml-2 rounded border border-lava/60 px-1 text-[10px] text-lava uppercase">{t.badge}</span>
                )}
              </button>
            ))}
          </nav>
        </header>

        {/* All panels stay mounted, so switching tabs keeps edits and running searches. */}
        <main className="flex-1">
          <div id="panel-editor" role="tabpanel" aria-labelledby="tab-editor" hidden={tab !== 'editor'}>
            <EditorTab incoming={toEditor} />
          </div>
          <div id="panel-transfer" role="tabpanel" aria-labelledby="tab-transfer" hidden={tab !== 'transfer'}>
            <TransferTab incoming={toTransfer} />
          </div>
          <div id="panel-recovery" role="tabpanel" aria-labelledby="tab-recovery" hidden={tab !== 'recovery'}>
            <RecoveryTab onOpenInEditor={handoff('editor')} onSendToTransfer={handoff('transfer')} />
          </div>
        </main>

        <footer className="py-8 text-center text-xs text-muted">
          <p>Unofficial fan-made tool, not affiliated with Re-Logic or Valve. Use it only on your own files.</p>
          <p className="mt-1">
            Achievement names, descriptions and icons via the{' '}
            <a
              href="https://terraria.wiki.gg/wiki/Achievements"
              target="_blank"
              rel="noreferrer"
              className="text-sky underline"
            >
              Official Terraria Wiki
            </a>{' '}
            (wiki text:{' '}
            <a
              href="https://creativecommons.org/licenses/by-nc-sa/4.0/"
              target="_blank"
              rel="noreferrer"
              className="text-sky underline"
            >
              CC BY-NC-SA 4.0
            </a>
            ). Terraria game text and art © Re-Logic.
          </p>
        </footer>
      </div>
    </div>
  );
}
