/**
 * achievements-steam.dat is AES-128-CBC with PKCS#7 padding. The key and the IV
 * are the same 16 bytes: the SteamID64 as a little-endian u64, written twice.
 */
import { parsePayload, type Payload } from './payload.ts';
import { parseSteamId } from './steamid.ts';

export const AES_BLOCK_BYTES = 16;
/** Real saves are around 11 KB; anything this large is not one. */
export const MAX_FILE_BYTES = 4 * 1024 * 1024;

export class DecryptError extends Error {
  readonly reason: 'invalid-file' | 'wrong-key';

  constructor(reason: 'invalid-file' | 'wrong-key', message: string) {
    super(message);
    this.name = 'DecryptError';
    this.reason = reason;
  }
}

export function deriveKeyIv(steamId: string | bigint): Uint8Array<ArrayBuffer> {
  const bytes = new Uint8Array(16);
  const view = new DataView(bytes.buffer);
  view.setBigUint64(0, parseSteamId(steamId), true);
  bytes.copyWithin(8, 0, 8);
  return bytes;
}

function subtle(): SubtleCrypto {
  if (!globalThis.crypto?.subtle) {
    throw new Error('Web Crypto is unavailable. Open this page over HTTPS (or on localhost).');
  }
  return globalThis.crypto.subtle;
}

async function importAesKey(raw: Uint8Array<ArrayBuffer>, usage: 'encrypt' | 'decrypt'): Promise<CryptoKey> {
  return subtle().importKey('raw', raw, { name: 'AES-CBC' }, false, [usage]);
}

export function assertPlausibleFile(data: Uint8Array): void {
  if (data.byteLength === 0) throw new DecryptError('invalid-file', 'The file is empty.');
  if (data.byteLength > MAX_FILE_BYTES) {
    throw new DecryptError('invalid-file', 'The file is far too large to be an achievements-steam.dat.');
  }
  if (data.byteLength % AES_BLOCK_BYTES !== 0) {
    throw new DecryptError(
      'invalid-file',
      `Not an encrypted achievements file: its size (${data.byteLength} bytes) is not a multiple of 16. It may be truncated or already decrypted.`,
    );
  }
}

export async function encryptBytes(plain: Uint8Array, steamId: string | bigint): Promise<Uint8Array<ArrayBuffer>> {
  const keyIv = deriveKeyIv(steamId);
  const key = await importAesKey(keyIv, 'encrypt');
  const out = await subtle().encrypt({ name: 'AES-CBC', iv: keyIv }, key, new Uint8Array(plain));
  return new Uint8Array(out);
}

export async function decryptBytes(data: Uint8Array, steamId: string | bigint): Promise<Uint8Array<ArrayBuffer>> {
  assertPlausibleFile(data);
  const keyIv = deriveKeyIv(steamId);
  const key = await importAesKey(keyIv, 'decrypt');
  try {
    const out = await subtle().decrypt({ name: 'AES-CBC', iv: keyIv }, key, new Uint8Array(data));
    return new Uint8Array(out);
  } catch {
    throw new DecryptError('wrong-key', wrongKeyMessage);
  }
}

const wrongKeyMessage =
  'Decryption failed. Either this SteamID64 is not the one that created the file, or the file is not a valid achievements-steam.dat.';

export interface DecryptedSave {
  plain: Uint8Array<ArrayBuffer>;
  payload: Payload;
}

/** Decrypts and parses. A wrong key can pass the padding check by chance (~1/256), so parsing is the real proof. */
export async function decryptSave(data: Uint8Array, steamId: string | bigint): Promise<DecryptedSave> {
  const plain = await decryptBytes(data, steamId);
  try {
    return { plain, payload: parsePayload(plain) };
  } catch {
    throw new DecryptError('wrong-key', wrongKeyMessage);
  }
}

export interface TransferResult extends DecryptedSave {
  output: Uint8Array<ArrayBuffer>;
}

/** Re-signs a save for another account. The decrypted bytes are carried over untouched. */
export async function transferSave(
  data: Uint8Array,
  sourceSteamId: string | bigint,
  targetSteamId: string | bigint,
): Promise<TransferResult> {
  const decrypted = await decryptSave(data, sourceSteamId);
  const output = await encryptBytes(decrypted.plain, targetSteamId);
  return { ...decrypted, output };
}
