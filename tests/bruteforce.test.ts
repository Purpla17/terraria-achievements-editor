import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { Aes128BlockDecryptor } from '../src/lib/aes.ts';
import { makeStage1Target, searchRange, Stage1Scanner } from '../src/lib/bruteforce.ts';
import { deriveKeyIv } from '../src/lib/crypto.ts';
import { RecoveryPool, type PoolSnapshot, type PoolWorker } from '../src/lib/pool.ts';
import {
  RECOVERY_END_ACCOUNT_ID,
  RECOVERY_START_ACCOUNT_ID,
  steamIdFromAccountId,
} from '../src/lib/steamid.ts';
import type { ToWorker } from '../src/workers/protocol.ts';
import { TEST_ACCOUNT_ID, testSaveFile } from './fixtures.ts';

const words = (bytes: Uint8Array): [number, number, number, number] => {
  const view = new DataView(bytes.buffer, bytes.byteOffset);
  return [view.getUint32(0), view.getUint32(4), view.getUint32(8), view.getUint32(12)];
};

const wordsToHex = (out: Uint32Array) => [...out].map((w) => w.toString(16).padStart(8, '0')).join('');

function decryptWithTTables(aes: Aes128BlockDecryptor, key: Uint8Array, block: Uint8Array): string {
  const out = new Uint32Array(4);
  aes.setKey(...words(key));
  aes.decryptBlock(...words(block), out);
  return wordsToHex(out);
}

describe('T-table AES-128 block decryptor', () => {
  it('matches the FIPS-197 appendix C.1 vector', () => {
    const key = Buffer.from('000102030405060708090a0b0c0d0e0f', 'hex');
    const block = Buffer.from('69c4e0d86a7b0430d8cdb78070b4c55a', 'hex');
    expect(decryptWithTTables(new Aes128BlockDecryptor(), key, block)).toBe('00112233445566778899aabbccddeeff');
  });

  it('has parity with crypto.subtle on random keys and blocks, reusing one instance', async () => {
    const aes = new Aes128BlockDecryptor();
    for (let i = 0; i < 300; i++) {
      const rawKey = new Uint8Array(randomBytes(16));
      const plain = new Uint8Array(randomBytes(16));
      const key = await crypto.subtle.importKey('raw', rawKey, 'AES-CBC', false, ['encrypt']);
      // With a zero IV, the first CBC output block is the raw AES encryption.
      const encrypted = await crypto.subtle.encrypt({ name: 'AES-CBC', iv: new Uint8Array(16) }, key, plain);
      const block = new Uint8Array(encrypted, 0, 16);
      expect(decryptWithTTables(aes, rawKey, block)).toBe(Buffer.from(plain).toString('hex'));
    }
  });

  it('agrees with a reference implementation on many more inputs', () => {
    const aes = new Aes128BlockDecryptor();
    for (let i = 0; i < 5000; i++) {
      const key = randomBytes(16);
      const block = randomBytes(16);
      const reference = createDecipheriv('aes-128-ecb', key, null).setAutoPadding(false);
      expect(decryptWithTTables(aes, key, block)).toBe(reference.update(block).toString('hex'));
    }
  });
});

describe('brute-force recovery', () => {
  it.each(['bson', 'json'] as const)('recovers a known accountId from a %s save', async (format) => {
    const file = await testSaveFile(format);
    const scanner = new Stage1Scanner(makeStage1Target(file));
    expect(await searchRange(scanner, file, 0, 300_000)).toBe(TEST_ACCOUNT_ID);
  });

  it('treats the end of a range as exclusive', async () => {
    const file = await testSaveFile('bson');
    const scanner = new Stage1Scanner(makeStage1Target(file));
    expect(await searchRange(scanner, file, TEST_ACCOUNT_ID - 500, TEST_ACCOUNT_ID)).toBe(-1);
    expect(await searchRange(scanner, file, TEST_ACCOUNT_ID, TEST_ACCOUNT_ID + 1)).toBe(TEST_ACCOUNT_ID);
  });

  it.each([2 ** 31 - 1, 2 ** 31, 4_000_000_123, 2 ** 32 - 1])('handles high accountId %i', async (accountId) => {
    const keyIv = deriveKeyIv(steamIdFromAccountId(accountId));
    const cipher = createCipheriv('aes-128-cbc', keyIv, keyIv);
    const text = new TextEncoder().encode('{"HIGH_ID": {"Conditions": {}}}');
    const file = new Uint8Array(Buffer.concat([cipher.update(text), cipher.final()]));
    const scanner = new Stage1Scanner(makeStage1Target(file));
    const end = Math.min(accountId + 1000, 2 ** 32);
    expect(await searchRange(scanner, file, accountId - 1000, end)).toBe(accountId);
  });

  it('searches exactly the requested SteamID64 range', () => {
    expect(steamIdFromAccountId(RECOVERY_START_ACCOUNT_ID)).toBe(76561197960265728n);
    expect(steamIdFromAccountId(RECOVERY_END_ACCOUNT_ID - 1)).toBe(76561202255233023n);
  });
});

/** Runs the real search in-process behind the Worker message interface. */
function inlineWorker(): PoolWorker {
  let file: Uint8Array;
  let scanner: Stage1Scanner;
  let alive = true;
  const worker: PoolWorker = {
    onmessage: null,
    onerror: null,
    terminate: () => void (alive = false),
    postMessage(message: ToWorker) {
      if (message.type === 'init') {
        file = message.file;
        scanner = new Stage1Scanner(makeStage1Target(file));
        return;
      }
      const { start, end } = message;
      setImmediate(async () => {
        const accountId = await searchRange(scanner, file, start, end);
        if (!alive) return;
        worker.onmessage?.({
          data: accountId >= 0 ? { type: 'found', accountId } : { type: 'chunk-done', start, end },
        });
      });
    },
  };
  return worker;
}

function runPool(file: Uint8Array, end: number, onSnapshot?: (s: PoolSnapshot, pool: RecoveryPool) => void) {
  return new Promise<{ pool: RecoveryPool; last: PoolSnapshot }>((resolve) => {
    const pool: RecoveryPool = new RecoveryPool({
      file,
      start: 0,
      end,
      size: 4,
      chunkSize: 10_000,
      createWorker: inlineWorker,
      onUpdate: (snapshot) => {
        onSnapshot?.(snapshot, pool);
        if (!['running', 'paused'].includes(snapshot.state)) resolve({ pool, last: snapshot });
      },
    });
    pool.start();
  });
}

describe('worker pool', () => {
  it('finds the account across chunks', async () => {
    const { last } = await runPool(await testSaveFile('bson'), 1_000_000);
    expect(last).toMatchObject({ state: 'found', foundAccountId: TEST_ACCOUNT_ID });
  });

  it('reports exhaustion after covering the whole range exactly once', async () => {
    const { last } = await runPool(await testSaveFile('bson'), 95_001);
    expect(last).toMatchObject({ state: 'exhausted', scanned: 95_001, frontier: 95_001 });
  });

  it('stops dispatching while paused and resumes without skipping', async () => {
    let paused = false;
    const states: string[] = [];
    const { last } = await runPool(await testSaveFile('bson'), 120_000, (snapshot, pool) => {
      states.push(snapshot.state);
      if (!paused && snapshot.scanned >= 40_000) {
        paused = true;
        pool.pause();
        const atPause = pool.snapshot().scanned;
        setTimeout(() => {
          const drained = pool.snapshot().scanned;
          // At most the four chunks already in flight may still finish...
          expect(drained).toBeLessThanOrEqual(atPause + 4 * 10_000);
          setTimeout(() => {
            // ...and after that nothing moves until resume.
            expect(pool.snapshot()).toMatchObject({ state: 'paused', scanned: drained });
            pool.resume();
          }, 200);
        }, 500);
      }
    });
    expect(states).toContain('paused');
    expect(last).toMatchObject({ state: 'exhausted', scanned: 120_000 });
  });

  it('can be cancelled', async () => {
    const { last } = await runPool(await testSaveFile('bson'), 200_000, (snapshot, pool) => {
      if (snapshot.state === 'running' && snapshot.scanned > 0) pool.cancel();
    });
    expect(last.state).toBe('cancelled');
  });
});
