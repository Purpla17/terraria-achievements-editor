import { Notice } from './ui.tsx';

const SAM_URL = 'https://github.com/gibbed/SteamAchievementManager';

/** The first thing on the main page: editing the file alone does not update Steam. */
export function SteamSyncNotice() {
  return (
    <Notice tone="warning">
      <h2 className="text-base font-bold text-gold">Important:</h2>
      <p className="mt-1">
        Steam checks your <span className="font-mono">achievements-steam.dat</span> against the achievements on your Steam
        account. Achievements appear unlocked everywhere only when the two match.
      </p>
      <p className="mt-2">
        To fully transfer your achievements, you must also manually unlock every achievement from your .dat file on Steam
        using{' '}
        <a href={SAM_URL} target="_blank" rel="noreferrer" className="font-semibold text-sky underline">
          Steam Achievement Manager (SAM)
        </a>
        . Steam must be running and signed in.
      </p>
      <p className="mt-2 text-xs text-muted">This site is not affiliated with SAM or its developer.</p>
    </Notice>
  );
}
