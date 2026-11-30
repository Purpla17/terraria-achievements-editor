import { Panel } from './ui.tsx';

/** Shown instead of the app on phones and tablets. */
export function DesktopOnly() {
  return (
    <main className="flex min-h-screen items-center justify-center p-4">
      <Panel className="max-w-md text-center">
        <h1 className="text-2xl font-extrabold tracking-wide text-gold">Terraria Achievement Manager</h1>
        <p role="alert" className="mt-4 text-lg font-bold">
          Please open this site on a desktop computer.
        </p>
        <p className="mt-2 text-sm text-muted">It does not work on phones or tablets.</p>
      </Panel>
    </main>
  );
}
