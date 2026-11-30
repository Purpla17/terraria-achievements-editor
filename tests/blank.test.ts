import { describe, expect, it } from 'vitest';
import { countUnlocked, listAchievements } from '../src/lib/achievements.ts';
import { BLANK_FILE_STEAM_ID, blankFileBytes } from '../src/lib/blank.ts';
import { CATALOG } from '../src/lib/catalog.ts';
import { decryptSave, encryptBytes } from '../src/lib/crypto.ts';
import { serializePayload } from '../src/lib/payload.ts';
import { TEST_STEAM_ID } from './fixtures.ts';

const load = () => decryptSave(blankFileBytes(), BLANK_FILE_STEAM_ID);

describe('bundled blank save', () => {
  it('decrypts with the all-zero SteamID64 and lists every achievement', async () => {
    const { payload } = await load();
    expect(payload.format).toBe('bson');
    expect(Object.keys(payload.data)).toEqual(CATALOG.map((a) => a.key));
    expect(listAchievements(payload.data).every((a) => a.inFile)).toBe(true);
    expect(countUnlocked(payload.data)).toEqual({ unlocked: 0, total: CATALOG.length });
  });

  // This file is published with the site, so it must never carry anyone's progress.
  it('contains no progress at all', async () => {
    const { payload } = await load();
    for (const achievement of listAchievements(payload.data)) {
      for (const { name, fields } of achievement.conditions) {
        for (const [field, value] of Object.entries(fields)) {
          expect([false, 0], `${achievement.key}/${name}.${field}`).toContain(value);
        }
      }
    }
  });

  it('can be re-encrypted for a real account', async () => {
    const { plain, payload } = await load();
    const exported = await encryptBytes(serializePayload(payload), TEST_STEAM_ID);
    const reread = await decryptSave(exported, TEST_STEAM_ID);
    expect(Buffer.from(reread.plain).equals(Buffer.from(plain))).toBe(true);
  });
});
