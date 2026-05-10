const ALERT_STATE_STORAGE_PREFIX = "pondiq-alert-state:";
const alertStateCache = new Map<string, boolean>();
const lastAlertTimestamp = new Map<string, number>();

const DEBOUNCE_MS = 5000; // 5 second debounce to prevent rapid-fire alerts

const getStorageKey = (key: string) => `${ALERT_STATE_STORAGE_PREFIX}${key}`;

export const getAlertState = (key: string): boolean | null => {
  if (alertStateCache.has(key)) {
    return alertStateCache.get(key) ?? null;
  }

  if (typeof window === "undefined") {
    return null;
  }

  try {
    const storedValue = window.localStorage.getItem(getStorageKey(key));
    if (storedValue === null) {
      return null;
    }

    const parsedValue = storedValue === "1";
    alertStateCache.set(key, parsedValue);
    return parsedValue;
  } catch {
    return null;
  }
};

export const setAlertState = (key: string, isActive: boolean) => {
  alertStateCache.set(key, isActive);

  if (typeof window === "undefined") {
    return;
  }

  try {
    window.localStorage.setItem(getStorageKey(key), isActive ? "1" : "0");
  } catch {
    // Ignore storage failures and fall back to in-memory cache only.
  }
};

/**
 * Returns true if enough time has passed since the last alert for this key.
 * Automatically updates the timestamp if allowed.
 */
export const shouldAlert = (key: string): boolean => {
  const now = Date.now();
  const last = lastAlertTimestamp.get(key) || 0;
  if (now - last < DEBOUNCE_MS) return false;
  lastAlertTimestamp.set(key, now);
  return true;
};
