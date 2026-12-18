// Browsers require a user gesture. Request this on the entry click, and check
// again on Start for deep links, sign-in redirects and retries.
export async function enterArenaFullscreen(): Promise<boolean> {
  if (document.fullscreenElement === document.documentElement) return true;
  if (!document.fullscreenEnabled || !document.documentElement.requestFullscreen) return false;
  try {
    await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
    return document.fullscreenElement === document.documentElement;
  } catch {
    return false;
  }
}

export function leaveArenaFullscreen() {
  if (document.fullscreenElement === document.documentElement) {
    void document.exitFullscreen().catch(() => { /* Already exiting. */ });
  }
}

export function arenaFocused(): boolean {
  return document.fullscreenElement === document.documentElement && !document.hidden && document.hasFocus();
}

export function watchArena(onLeave: () => void) {
  const controller = new AbortController();
  const options = { signal: controller.signal };
  const check = () => { if (!arenaFocused()) onLeave(); };
  document.addEventListener('fullscreenchange', check, options);
  document.addEventListener('visibilitychange', check, options);
  window.addEventListener('blur', onLeave, options);
  window.addEventListener('pagehide', onLeave, options);
  window.addEventListener('popstate', onLeave, options);
  return () => controller.abort();
}
