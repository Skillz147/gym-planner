/**
 * Screen Wake Lock helper for Gym Mode.
 * Keeps the display awake while training — does NOT lock the OS (PWAs can't).
 */

type WakeLockSentinelLike = {
  released: boolean;
  release: () => Promise<void>;
  addEventListener: (type: "release", listener: () => void) => void;
};

let sentinel: WakeLockSentinelLike | null = null;
let desired = false;

function wakeLockApi():
  | { request: (type: "screen") => Promise<WakeLockSentinelLike> }
  | undefined {
  if (typeof navigator === "undefined") return undefined;
  return (
    navigator as Navigator & {
      wakeLock?: { request: (type: "screen") => Promise<WakeLockSentinelLike> };
    }
  ).wakeLock;
}

export function isWakeLockSupported(): boolean {
  return Boolean(wakeLockApi());
}

async function acquire(): Promise<boolean> {
  const api = wakeLockApi();
  if (!api || !desired) return false;
  if (sentinel && !sentinel.released) return true;
  try {
    sentinel = await api.request("screen");
    sentinel.addEventListener("release", () => {
      sentinel = null;
      if (desired && document.visibilityState === "visible") {
        void acquire();
      }
    });
    return true;
  } catch {
    sentinel = null;
    return false;
  }
}

/** Request stay-awake while Gym Mode is open. */
export async function enableWakeLock(): Promise<boolean> {
  desired = true;
  if (typeof document !== "undefined" && document.visibilityState !== "visible") {
    return false;
  }
  return acquire();
}

/** Release stay-awake when leaving Gym Mode. */
export async function disableWakeLock(): Promise<void> {
  desired = false;
  const current = sentinel;
  sentinel = null;
  if (current && !current.released) {
    try {
      await current.release();
    } catch {
      /* ignore */
    }
  }
}

/** Re-acquire after tab focus (browsers release on hide). */
export function bindWakeLockVisibility(): () => void {
  if (typeof document === "undefined") return () => {};
  const onVis = () => {
    if (desired && document.visibilityState === "visible") void acquire();
  };
  document.addEventListener("visibilitychange", onVis);
  return () => document.removeEventListener("visibilitychange", onVis);
}
