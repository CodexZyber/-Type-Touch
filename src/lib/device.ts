export const DEVICE_MESSAGE = 'Open the typing contest on a laptop with a keyboard. Phones and tablets are not supported.';

const handheld = /android|iphone|ipad|ipod|mobile|tablet|kindle|silk\/|windows phone|blackberry|opera mini|playstation|xbox|nintendo|smart[- ]?tv|tizen|webos|oculus|visionos/i;

// Device signals are a compatibility filter. They cannot prove ownership or the
// physical form factor of a computer. Never use them for authorization.
export function desktopBrowser(ua: string, mobile: boolean, platform: string): boolean {
  return !mobile && !handheld.test(ua) && !handheld.test(platform) &&
    /Windows NT|Macintosh|CrOS|X11|Linux (?:x86_64|i686|aarch64|arm64)/i.test(ua);
}

export function desktopRequest(headers: Headers): boolean {
  return desktopBrowser(
    headers.get('user-agent') || '',
    headers.get('sec-ch-ua-mobile') === '?1',
    headers.get('sec-ch-ua-platform') || ''
  );
}

export function desktopInput(ua: string, platform: string, touches: number, finePointer: boolean): boolean {
  // iPadOS can report both the Mac browser and platform, even with a trackpad.
  if (touches > 0 && /Macintosh|MacIntel/.test(ua + platform)) return false;
  // Keep touch-enabled laptops working when a mouse or trackpad is present.
  return touches === 0 || finePointer;
}
