// Screen wake lock (secure contexts only, so absent on the plain-http LAN hub; everything is optional, PLAN 5.2 and 6.2).
interface Sentinel {
  release(): Promise<void>;
}
interface WakeNav {
  wakeLock?: { request(type: 'screen'): Promise<Sentinel> };
}

let wanted = false;
let sentinel: Sentinel | null = null;
let hooked = false;

function acquire(): void {
  try {
    const nav = (globalThis as { navigator?: WakeNav }).navigator;
    if (!nav?.wakeLock || sentinel) return;
    nav.wakeLock
      .request('screen')
      .then((s) => {
        if (wanted) sentinel = s;
        else void s.release().catch(() => {});
      })
      .catch(() => {});
  } catch {
    /* ignore */
  }
}

export function requestWakeLock(): void {
  wanted = true;
  try {
    const d = (globalThis as { document?: Document }).document;
    if (d && !hooked) {
      hooked = true;
      d.addEventListener('visibilitychange', () => {
        // The browser drops the lock when the page is hidden.
        if (d.visibilityState === 'visible' && wanted) {
          sentinel = null;
          acquire();
        }
      });
    }
  } catch {
    /* ignore */
  }
  acquire();
}

export function releaseWakeLock(): void {
  wanted = false;
  const s = sentinel;
  sentinel = null;
  try {
    void s?.release().catch(() => {});
  } catch {
    /* ignore */
  }
}
