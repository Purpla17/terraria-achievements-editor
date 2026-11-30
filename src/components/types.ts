import type { LoadedFile } from '../lib/files.ts';

/** A recovered file + SteamID64 sent from the recovery tab to another tool. */
export interface Handoff {
  id: number;
  file: LoadedFile;
  steamId: string;
}
