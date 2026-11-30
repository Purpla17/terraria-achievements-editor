/** Individual-account SteamID64s are `STEAMID64_BASE + accountId`. */
export const STEAMID64_BASE = 0x0110000100000000n;
/** Constant upper 32 bits of every individual-account SteamID64. */
export const STEAMID64_HIGH_WORD = 0x01100001;
export const MAX_UINT64 = (1n << 64n) - 1n;
/** Exclusive upper bound of the 32-bit accountId space. */
export const ACCOUNT_ID_LIMIT = 2 ** 32;

/** The only SteamID64 candidates recovery checks (inclusive): accountId 0 to 2^32 - 1. */
export const RECOVERY_FIRST_STEAM_ID = 76561197960265728n;
export const RECOVERY_LAST_STEAM_ID = 76561202255233023n;
export const RECOVERY_START_ACCOUNT_ID = Number(RECOVERY_FIRST_STEAM_ID - STEAMID64_BASE);
/** Exclusive. */
export const RECOVERY_END_ACCOUNT_ID = Number(RECOVERY_LAST_STEAM_ID - STEAMID64_BASE) + 1;

export type SteamIdCheck =
  | { ok: true; value: bigint; warning?: string }
  | { ok: false; error: string };

export function checkSteamId(input: string): SteamIdCheck {
  const text = input.trim();
  if (text === '') return { ok: false, error: 'Enter a SteamID64.' };
  if (!/^\d+$/.test(text)) {
    return { ok: false, error: 'A SteamID64 contains digits only (not a profile name, URL or STEAM_0:… ID).' };
  }
  const value = BigInt(text);
  if (value > MAX_UINT64) {
    return { ok: false, error: 'Too large: a SteamID64 must fit in an unsigned 64-bit integer.' };
  }
  if (value >> 32n !== BigInt(STEAMID64_HIGH_WORD)) {
    return {
      ok: true,
      value,
      warning: 'Unusual value: personal accounts are 17 digits and normally start with 7656119.',
    };
  }
  return { ok: true, value };
}

export function parseSteamId(input: string | bigint): bigint {
  if (typeof input === 'bigint') {
    if (input < 0n || input > MAX_UINT64) throw new RangeError('SteamID64 is outside the unsigned 64-bit range.');
    return input;
  }
  const check = checkSteamId(input);
  if (!check.ok) throw new RangeError(check.error);
  return check.value;
}

export function steamIdFromAccountId(accountId: number): bigint {
  if (!Number.isInteger(accountId) || accountId < 0 || accountId >= ACCOUNT_ID_LIMIT) {
    throw new RangeError('accountId must be an unsigned 32-bit integer.');
  }
  return STEAMID64_BASE + BigInt(accountId);
}
