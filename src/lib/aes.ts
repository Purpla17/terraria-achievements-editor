/**
 * Synchronous T-table AES-128 single-block *decryption* (FIPS-197 equivalent
 * inverse cipher), used only to filter brute-force candidates. Words are
 * big-endian. All state lives in pre-allocated arrays so the hot loop allocates
 * nothing. Not constant-time: do not use it where timing side channels matter.
 */
const SBOX = new Uint8Array(256);
const INV_SBOX = new Uint8Array(256);
const TD0 = new Uint32Array(256);
const TD1 = new Uint32Array(256);
const TD2 = new Uint32Array(256);
const TD3 = new Uint32Array(256);
/** InvMixColumns tables indexed by a raw key byte, for the decryption key schedule. */
const U0 = new Uint32Array(256);
const U1 = new Uint32Array(256);
const U2 = new Uint32Array(256);
const U3 = new Uint32Array(256);
const RCON = new Uint32Array(10);

const xtime = (a: number) => ((a << 1) ^ (a & 0x80 ? 0x1b : 0)) & 0xff;

function gmul(a: number, b: number): number {
  let product = 0;
  while (b) {
    if (b & 1) product ^= a;
    a = xtime(a);
    b >>= 1;
  }
  return product;
}

const ror8 = (w: number) => ((w >>> 8) | (w << 24)) >>> 0;

(function buildTables() {
  // p walks the powers of 3 while q walks the matching inverses.
  let p = 1;
  let q = 1;
  do {
    p = p ^ xtime(p);
    q ^= q << 1;
    q ^= q << 2;
    q ^= q << 4;
    q &= 0xff;
    if (q & 0x80) q ^= 0x09;
    const rot = (x: number, n: number) => ((x << n) | (x >> (8 - n))) & 0xff;
    SBOX[p] = q ^ rot(q, 1) ^ rot(q, 2) ^ rot(q, 3) ^ rot(q, 4) ^ 0x63;
  } while (p !== 1);
  SBOX[0] = 0x63;
  for (let i = 0; i < 256; i++) INV_SBOX[SBOX[i]] = i;

  for (let i = 0; i < 256; i++) {
    const s = INV_SBOX[i];
    const td = ((gmul(s, 14) << 24) | (gmul(s, 9) << 16) | (gmul(s, 13) << 8) | gmul(s, 11)) >>> 0;
    TD0[i] = td;
    TD1[i] = ror8(td);
    TD2[i] = ror8(TD1[i]);
    TD3[i] = ror8(TD2[i]);
    const u = ((gmul(i, 14) << 24) | (gmul(i, 9) << 16) | (gmul(i, 13) << 8) | gmul(i, 11)) >>> 0;
    U0[i] = u;
    U1[i] = ror8(u);
    U2[i] = ror8(U1[i]);
    U3[i] = ror8(U2[i]);
  }

  for (let i = 0, r = 1; i < 10; i++, r = xtime(r)) RCON[i] = (r << 24) >>> 0;
})();

const subRotWord = (w: number) =>
  (SBOX[(w >>> 16) & 0xff] << 24) |
  (SBOX[(w >>> 8) & 0xff] << 16) |
  (SBOX[w & 0xff] << 8) |
  SBOX[w >>> 24];

export class Aes128BlockDecryptor {
  /** Encryption round keys, then converted in place to decryption round keys. */
  private readonly rk = new Uint32Array(44);
  private readonly state = new Uint32Array(4);

  /** Expands a key given as four big-endian words. */
  setKey(k0: number, k1: number, k2: number, k3: number): void {
    const rk = this.rk;
    rk[0] = k0;
    rk[1] = k1;
    rk[2] = k2;
    rk[3] = k3;
    for (let i = 4, round = 0; i < 44; i += 4, round++) {
      rk[i] = rk[i - 4] ^ subRotWord(rk[i - 1]) ^ RCON[round];
      rk[i + 1] = rk[i - 3] ^ rk[i];
      rk[i + 2] = rk[i - 2] ^ rk[i + 1];
      rk[i + 3] = rk[i - 1] ^ rk[i + 2];
    }
    // InvMixColumns on rounds 1..9.
    for (let i = 4; i < 40; i++) {
      const w = rk[i];
      rk[i] = U0[w >>> 24] ^ U1[(w >>> 16) & 0xff] ^ U2[(w >>> 8) & 0xff] ^ U3[w & 0xff];
    }
  }

  /** Runs the initial whitening and the nine full rounds, leaving the result in `state`. */
  private mainRounds(c0: number, c1: number, c2: number, c3: number): void {
    const rk = this.rk;
    let s0 = c0 ^ rk[40];
    let s1 = c1 ^ rk[41];
    let s2 = c2 ^ rk[42];
    let s3 = c3 ^ rk[43];
    for (let k = 36; k > 0; k -= 4) {
      const t0 = TD0[s0 >>> 24] ^ TD1[(s3 >>> 16) & 0xff] ^ TD2[(s2 >>> 8) & 0xff] ^ TD3[s1 & 0xff] ^ rk[k];
      const t1 = TD0[s1 >>> 24] ^ TD1[(s0 >>> 16) & 0xff] ^ TD2[(s3 >>> 8) & 0xff] ^ TD3[s2 & 0xff] ^ rk[k + 1];
      const t2 = TD0[s2 >>> 24] ^ TD1[(s1 >>> 16) & 0xff] ^ TD2[(s0 >>> 8) & 0xff] ^ TD3[s3 & 0xff] ^ rk[k + 2];
      const t3 = TD0[s3 >>> 24] ^ TD1[(s2 >>> 16) & 0xff] ^ TD2[(s1 >>> 8) & 0xff] ^ TD3[s0 & 0xff] ^ rk[k + 3];
      s0 = t0;
      s1 = t1;
      s2 = t2;
      s3 = t3;
    }
    const state = this.state;
    state[0] = s0;
    state[1] = s1;
    state[2] = s2;
    state[3] = s3;
  }

  /** Final round for one output column. */
  private finalWord(a: number, b: number, c: number, d: number, keyIndex: number): number {
    return (
      (((INV_SBOX[a >>> 24] << 24) |
        (INV_SBOX[(b >>> 16) & 0xff] << 16) |
        (INV_SBOX[(c >>> 8) & 0xff] << 8) |
        INV_SBOX[d & 0xff]) ^
        this.rk[keyIndex]) >>>
      0
    );
  }

  /**
   * Starts decrypting a block and returns only its first output word, so that
   * most wrong keys can be rejected without finishing the final round.
   */
  decryptFirstWord(c0: number, c1: number, c2: number, c3: number): number {
    this.mainRounds(c0, c1, c2, c3);
    const s = this.state;
    return this.finalWord(s[0], s[3], s[2], s[1], 0);
  }

  /** Output word 1, 2 or 3 of the block last passed to `decryptFirstWord`. */
  remainingWord(index: 1 | 2 | 3): number {
    const s = this.state;
    return this.finalWord(s[index], s[(index + 3) & 3], s[(index + 2) & 3], s[(index + 1) & 3], index);
  }

  /** Raw ECB-style decryption of one block into `out` (four big-endian words). */
  decryptBlock(c0: number, c1: number, c2: number, c3: number, out: Uint32Array): void {
    out[0] = this.decryptFirstWord(c0, c1, c2, c3);
    out[1] = this.remainingWord(1);
    out[2] = this.remainingWord(2);
    out[3] = this.remainingWord(3);
  }
}
