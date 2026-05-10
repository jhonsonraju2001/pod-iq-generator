import { Pond } from "@/types/pond";
import { ref, onValue } from "firebase/database";
import { db } from "./firebase";

let serverTimeOffset = 0;

// Listen for Firebase's clock offset to fix false offlines caused by incorrect phone time
if (typeof window !== "undefined") {
  const offsetRef = ref(db, ".info/serverTimeOffset");
  onValue(offsetRef, (snap) => {
    serverTimeOffset = snap.val() || 0;
  });
}

/** Returns the estimated current Firebase server time in milliseconds */
export const getServerTime = () => Date.now() + serverTimeOffset;

// Thresholds
export const OFFLINE_TIMEOUT_MS = 100000; // Increased to 100s for extra stability against network lag

export type ConnectionStatus = "online" | "offline";

export const getConnectionStatus = (
  lastSeen: number | null | undefined,
  now: number = getServerTime(),
): ConnectionStatus => {
  if (typeof lastSeen !== "number" || lastSeen <= 0) return "offline";
  return (now - lastSeen) > OFFLINE_TIMEOUT_MS ? "offline" : "online";
};

/** Returns true if device is considered reachable (ONLINE) */
export const isDeviceOnline = (
  lastSeen: number | null | undefined,
  now: number = getServerTime(),
): boolean => {
  return getConnectionStatus(lastSeen, now) === "online";
};

/** Returns true only if strictly ONLINE */
export const isDeviceStrictlyOnline = (
  lastSeen: number | null | undefined,
  now: number = getServerTime(),
): boolean => {
  return getConnectionStatus(lastSeen, now) === "online";
};

// Keep old export name for backward compat
export const DELAY_TIMEOUT_MS = OFFLINE_TIMEOUT_MS;
export const OFFLINE_TIMEOUT_MS_OLD = DELAY_TIMEOUT_MS;


/** @deprecated Use isDeviceOnline instead */
export const isWifiStatusOnline = (
  _wifiConnected: boolean | null | undefined,
  lastSeen: number | null | undefined,
  now: number = getServerTime(),
): boolean => isDeviceOnline(lastSeen, now);

type PondWithStatus = Pond & {
  status?: { lastSeen?: number | null } | string | null;
};

export const getPondLastSeen = (pond: PondWithStatus): number | null => {
  if (typeof pond.status === "object" && pond.status !== null) {
    const s = pond.status as { lastSeen?: number | null };
    return typeof s.lastSeen === "number" ? s.lastSeen : null;
  }
  return null;
};

export const getPondWifiStatus = (pond: PondWithStatus) => {
  const lastSeen = getPondLastSeen(pond);
  return {
    wifiConnected: isDeviceOnline(lastSeen),
    wifiLastSeen: lastSeen,
  };
};

export const WIFI_ONLINE_TIMEOUT_MS = OFFLINE_TIMEOUT_MS;
