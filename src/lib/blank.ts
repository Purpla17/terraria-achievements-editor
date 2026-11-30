/**
 * The blank save offered in the editor: every achievement locked, every counter 0,
 * encrypted with the all-zero SteamID64.
 *
 * The file is embedded in the JavaScript bundle, so loading it needs no network
 * request. It is published with the site: only ever put a blank file there.
 * tests/blank.test.ts fails (and so does the deploy) if it holds any progress.
 */
import dataUrl from '../assets/blank-achievements.dat?inline';

export const BLANK_FILE_STEAM_ID = '00000000000000000';

export function blankFileBytes(): Uint8Array<ArrayBuffer> {
  const binary = atob(dataUrl.slice(dataUrl.indexOf(',') + 1));
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}
