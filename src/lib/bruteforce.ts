/**
 * Stage 1 of SteamID64 recovery: decrypt only the first ciphertext block with
 * the synchronous AES core and test whether it looks like the start of a save.
 * Stage 2 (`verifyCandidate`) decrypts and parses the whole file.
 */
import { Aes128BlockDecryptor } from './aes.ts';
import { decryptSave } from './crypto.ts';
import { STEAMID64_HIGH_WORD, steamIdFromAccountId } from './steamid.ts';

const byteSwap = (w: number) =>
  (((w & 0xff) << 24) | ((w & 0xff00) << 8) | ((w >>> 8) & 0xff00) | (w >>> 24)) >>> 0;

const HIGH_KEY_WORD = byteSwap(STEAMID64_HIGH_WORD);

const isTextByte = (b: number) => (b >= 0x20 && b <= 0x7e) || b === 0x09 || b === 0x0a || b === 0x0d;

const isTextWord = (w: number) =>
  isTextByte(w >>> 24) && isTextByte((w >>> 16) & 0xff) && isTextByte((w >>> 8) & 0xff) && isTextByte(w & 0xff);

export interface Stage1Target {
  /** First ciphertext block as big-endian words. */
  block: readonly [number, number, number, number];
  /** Whole-file length, which bounds the plaintext length after PKCS#7 removal. */
  cipherLength: number;
}

export function makeStage1Target(file: Uint8Array): Stage1Target {
  const view = new DataView(file.buffer, file.byteOffset, file.byteLength);
  return {
    block: [view.getUint32(0), view.getUint32(4), view.getUint32(8), view.getUint32(12)],
    cipherLength: file.byteLength,
  };
}

export class Stage1Scanner {
  private readonly aes = new Aes128BlockDecryptor();
  private readonly target: Stage1Target;

  constructor(target: Stage1Target) {
    this.target = target;
  }

  /**
   * Returns the first accountId in [start, end) whose first plaintext block is
   * plausible, or -1. Plaintext = AES-decrypt(block) XOR IV, where IV === key.
   */
  findNext(start: number, end: number): number {
    const aes = this.aes;
    const [c0, c1, c2, c3] = this.target.block;
    const minLength = this.target.cipherLength - 16;
    const maxLength = this.target.cipherLength - 1;

    for (let accountId = start; accountId < end; accountId++) {
      // accountId little-endian, then the fixed high word; repeated twice.
      const low = byteSwap(accountId);
      aes.setKey(low, HIGH_KEY_WORD, low, HIGH_KEY_WORD);
      const p0 = (aes.decryptFirstWord(c0, c1, c2, c3) ^ low) >>> 0;

      // JSON text starts with "{" followed by printable ASCII or whitespace.
      if (p0 >>> 24 === 0x7b) {
        if (
          isTextWord(p0) &&
          isTextWord((aes.remainingWord(1) ^ HIGH_KEY_WORD) >>> 0) &&
          isTextWord((aes.remainingWord(2) ^ low) >>> 0) &&
          isTextWord((aes.remainingWord(3) ^ HIGH_KEY_WORD) >>> 0)
        ) {
          return accountId;
        }
      }

      // BSON starts with its own total length (little-endian int32)...
      const documentLength = byteSwap(p0);
      if (documentLength >= minLength && documentLength <= maxLength) {
        // ...followed by an embedded-document element (0x03) with a printable name.
        const p1 = (aes.remainingWord(1) ^ HIGH_KEY_WORD) >>> 0;
        const type = p1 >>> 24;
        const firstNameByte = (p1 >>> 16) & 0xff;
        if (type === 0x03 && firstNameByte >= 0x20 && firstNameByte <= 0x7e) return accountId;
      }
    }
    return -1;
  }
}

/** Stage 2: full AES-CBC decrypt with PKCS#7 check plus a strict parse of the whole payload. */
export async function verifyCandidate(file: Uint8Array, accountId: number): Promise<boolean> {
  try {
    await decryptSave(file, steamIdFromAccountId(accountId));
    return true;
  } catch {
    return false;
  }
}

/** Searches [start, end) with both stages. Returns the confirmed accountId or -1. */
export async function searchRange(
  scanner: Stage1Scanner,
  file: Uint8Array,
  start: number,
  end: number,
): Promise<number> {
  let from = start;
  while (from < end) {
    const candidate = scanner.findNext(from, end);
    if (candidate < 0) break;
    if (await verifyCandidate(file, candidate)) return candidate;
    from = candidate + 1;
  }
  return -1;
}
