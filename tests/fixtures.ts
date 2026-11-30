/** Synthetic test data only. Never put a real save or a real SteamID in this folder. */
import type { JsonObject } from '../src/lib/bson.ts';
import { encryptBytes } from '../src/lib/crypto.ts';
import { serializePayload, type PayloadFormat } from '../src/lib/payload.ts';
import { steamIdFromAccountId } from '../src/lib/steamid.ts';

export const TEST_ACCOUNT_ID = 237_911;
export const TEST_STEAM_ID = steamIdFromAccountId(TEST_ACCOUNT_ID).toString();
export const OTHER_STEAM_ID = steamIdFromAccountId(4_000_000_123).toString();

export const testDocument = (): JsonObject => ({
  TEST_DONE: { Conditions: { FLAG: { Completed: true } } },
  TEST_PARTIAL: { Conditions: { PART_A: { Completed: true }, PART_B: { Completed: false } } },
  TEST_INT: { Conditions: { COUNT: { Value: 3, Completed: false } } },
  TEST_FLOAT: { Conditions: { AMOUNT: { Value: 0, Completed: false } } },
});

export function testPlaintext(format: PayloadFormat): Uint8Array<ArrayBuffer> {
  const numberTypes = new Map([['TEST_FLOAT\0Conditions\0AMOUNT\0Value', 'double' as const]]);
  return serializePayload({ format, data: testDocument(), numberTypes });
}

export const testSaveFile = (format: PayloadFormat, steamId = TEST_STEAM_ID) =>
  encryptBytes(testPlaintext(format), steamId);
