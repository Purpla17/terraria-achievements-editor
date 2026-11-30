import { createCipheriv } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { decryptBytes, decryptSave, DecryptError, deriveKeyIv, encryptBytes, transferSave } from '../src/lib/crypto.ts';
import { checkSteamId } from '../src/lib/steamid.ts';
import { OTHER_STEAM_ID, TEST_STEAM_ID, testDocument, testPlaintext, testSaveFile } from './fixtures.ts';

const hex = (bytes: Uint8Array) => Buffer.from(bytes).toString('hex');

describe('key/IV derivation', () => {
  it('writes the SteamID64 as little-endian u64, twice', () => {
    expect(hex(deriveKeyIv(0x0123456789abcdefn))).toBe('efcdab8967452301efcdab8967452301');
  });

  it('places accountId first and the fixed high word second', () => {
    // 76561197960265729 = 0x0110000100000001
    expect(hex(deriveKeyIv('76561197960265729'))).toBe('01000000010010010100000001001001');
  });

  it('accepts the whole unsigned 64-bit range and nothing else', () => {
    expect(hex(deriveKeyIv('18446744073709551615'))).toBe('f'.repeat(32));
    expect(() => deriveKeyIv('18446744073709551616')).toThrow(RangeError);
    for (const bad of ['', '-1', '1.5', '0x10', 'STEAM_0:1:1', '7656 1197']) {
      expect(checkSteamId(bad).ok, bad).toBe(false);
    }
  });

  it('warns about IDs that are not individual accounts', () => {
    expect(checkSteamId('12345')).toMatchObject({ ok: true, warning: expect.any(String) });
    expect(checkSteamId(` ${TEST_STEAM_ID} `)).not.toHaveProperty('warning');
  });
});

describe('AES-128-CBC', () => {
  it.each(['bson', 'json'] as const)('round-trips a %s save', async (format) => {
    const plain = testPlaintext(format);
    const encrypted = await encryptBytes(plain, TEST_STEAM_ID);
    expect(encrypted.length % 16).toBe(0);
    expect(hex(await decryptBytes(encrypted, TEST_STEAM_ID))).toBe(hex(plain));

    const { payload } = await decryptSave(encrypted, TEST_STEAM_ID);
    expect(payload.format).toBe(format);
    expect(payload.data).toEqual(testDocument());
  });

  it('matches an independent AES-128-CBC/PKCS#7 implementation', async () => {
    const plain = testPlaintext('bson');
    const keyIv = deriveKeyIv(TEST_STEAM_ID);
    const cipher = createCipheriv('aes-128-cbc', keyIv, keyIv);
    const expected = Buffer.concat([cipher.update(plain), cipher.final()]);
    expect(hex(await encryptBytes(plain, TEST_STEAM_ID))).toBe(expected.toString('hex'));
  });

  it('rejects the wrong SteamID64', async () => {
    const encrypted = await testSaveFile('bson');
    await expect(decryptSave(encrypted, OTHER_STEAM_ID)).rejects.toMatchObject({ reason: 'wrong-key' });
  });

  it('rejects files that cannot be ciphertext', async () => {
    for (const size of [0, 15, 33]) {
      await expect(decryptSave(new Uint8Array(size), TEST_STEAM_ID)).rejects.toBeInstanceOf(DecryptError);
    }
  });

  it('rejects data that decrypts but is not a save', async () => {
    const encrypted = await encryptBytes(new TextEncoder().encode('hello, not json'), TEST_STEAM_ID);
    await expect(decryptSave(encrypted, TEST_STEAM_ID)).rejects.toMatchObject({ reason: 'wrong-key' });
  });
});

describe('transfer', () => {
  it.each(['bson', 'json'] as const)('re-signs a %s save without changing its contents', async (format) => {
    const original = await testSaveFile(format);
    const { output } = await transferSave(original, TEST_STEAM_ID, OTHER_STEAM_ID);

    expect(hex(await decryptBytes(output, OTHER_STEAM_ID))).toBe(hex(testPlaintext(format)));
    await expect(decryptSave(output, TEST_STEAM_ID)).rejects.toBeInstanceOf(DecryptError);

    const back = await transferSave(output, OTHER_STEAM_ID, TEST_STEAM_ID);
    expect(hex(back.output)).toBe(hex(original));
  });

  it('refuses a wrong source ID', async () => {
    const original = await testSaveFile('bson');
    await expect(transferSave(original, OTHER_STEAM_ID, TEST_STEAM_ID)).rejects.toBeInstanceOf(DecryptError);
  });
});
