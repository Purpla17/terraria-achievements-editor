import { describe, expect, it } from 'vitest';
import { isMobileDevice, type DeviceInfo } from '../src/lib/device.ts';

const WEBKIT = 'AppleWebKit/537.36 (KHTML, like Gecko)';

describe('phone and tablet detection', () => {
  it.each<[string, DeviceInfo]>([
    ['iPhone', { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Mobile/15E148', maxTouchPoints: 5 }],
    ['Android phone', { userAgent: `Mozilla/5.0 (Linux; Android 10; K) ${WEBKIT} Chrome/140.0 Mobile Safari/537.36` }],
    ['Android tablet', { userAgent: `Mozilla/5.0 (Linux; Android 14; SM-X710) ${WEBKIT} Chrome/140.0 Safari/537.36` }],
    ['Firefox mobile', { userAgent: 'Mozilla/5.0 (Mobile; rv:140.0) Gecko/140.0 Firefox/140.0' }],
    ['iPad posing as a Mac', { userAgent: `Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) ${WEBKIT}`, maxTouchPoints: 5 }],
    ['a browser reporting itself as mobile', { userAgent: 'unknown', userAgentData: { mobile: true } }],
  ])('blocks %s', (_name, device) => {
    expect(isMobileDevice(device)).toBe(true);
  });

  it.each<[string, DeviceInfo]>([
    ['Windows', { userAgent: `Mozilla/5.0 (Windows NT 10.0; Win64; x64) ${WEBKIT} Chrome/140.0 Safari/537.36` }],
    ['a Windows touchscreen laptop', { userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)', maxTouchPoints: 10 }],
    ['a Mac', { userAgent: `Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) ${WEBKIT}`, maxTouchPoints: 0 }],
    ['Linux', { userAgent: 'Mozilla/5.0 (X11; Linux x86_64; rv:140.0) Gecko/20100101 Firefox/140.0' }],
    ['desktop Chrome client hints', { userAgent: 'Mozilla/5.0 (Windows NT 10.0)', userAgentData: { mobile: false } }],
  ])('allows %s', (_name, device) => {
    expect(isMobileDevice(device)).toBe(false);
  });
});
