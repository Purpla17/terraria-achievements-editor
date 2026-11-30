/**
 * Detects phones and tablets, where the app is not offered. It goes by what the
 * browser reports about the device, not by window size, so a narrow desktop
 * window or a touchscreen laptop still gets the app.
 */
export interface DeviceInfo {
  userAgent: string;
  maxTouchPoints?: number;
  userAgentData?: { mobile?: boolean };
}

export function isMobileDevice({ userAgent, maxTouchPoints = 0, userAgentData }: DeviceInfo): boolean {
  if (userAgentData?.mobile) return true;
  if (/Android|iPhone|iPad|iPod|Windows Phone|Mobi/i.test(userAgent)) return true;
  // iPadOS identifies itself as a Mac; real Macs have no touchscreen.
  return /Macintosh/.test(userAgent) && maxTouchPoints > 1;
}
