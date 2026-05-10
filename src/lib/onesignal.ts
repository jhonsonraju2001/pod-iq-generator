/**
 * OneSignal integration — works in TWO modes:
 *  1. Median.co native app (gonative bridge)
 *  2. Web browser (OneSignal Web SDK v16)
 *
 * Player ID is saved to Firebase RTDB at users/{uid}/oneSignalPlayerId
 * so the Firebase Cloud Function can target the device via OneSignal REST API.
 */
import { ref, set } from "firebase/database";
import { db } from "./firebase";

export const ONESIGNAL_APP_ID = "2a0a6302-a429-4f60-8ba4-6838bc01357b";

declare global {
  interface Window {
    OneSignal?: any;
    OneSignalDeferred?: any[];
    gonative?: any;
    plugins?: any;
  }
}

/** Detect Median.co (gonative) WebView */
export const isGoNative = (): boolean => {
  return typeof window !== "undefined" && !!window.gonative;
};

/** Detect web browser environment with notification support */
export const isWebPushSupported = (): boolean => {
  return (
    typeof window !== "undefined" &&
    "Notification" in window &&
    "serviceWorker" in navigator &&
    !isGoNative()
  );
};

let webSdkLoaded = false;
let webSdkInitPromise: Promise<void> | null = null;
let webSdkInitialized = false; // module-level guard against double-init

/** Lazily inject OneSignal Web SDK v16 */
const loadOneSignalWebSdk = (): Promise<void> => {
  if (webSdkInitPromise) return webSdkInitPromise;

  webSdkInitPromise = new Promise((resolve, reject) => {
    if (window.OneSignal) {
      resolve();
      return;
    }
    const script = document.createElement("script");
    script.src = "https://cdn.onesignal.com/sdks/web/v16/OneSignalSDK.page.js";
    script.defer = true;
    script.onload = () => {
      webSdkLoaded = true;
      resolve();
    };
    script.onerror = (e) => reject(e);
    document.head.appendChild(script);
  });

  return webSdkInitPromise;
};

/** Initialize OneSignal Web SDK and save player ID for the user */
const initOneSignalWeb = async (uid: string): Promise<string | null> => {
  try {
    await loadOneSignalWebSdk();

    window.OneSignalDeferred = window.OneSignalDeferred || [];

    return await new Promise<string | null>((resolve) => {
      window.OneSignalDeferred!.push(async (OneSignal: any) => {
        try {
          // Avoid double-init (module-level + SDK-level guard)
          if (!webSdkInitialized && !(OneSignal as any).__pondiqInitialized) {
            try {
              await OneSignal.init({
                appId: ONESIGNAL_APP_ID,
                allowLocalhostAsSecureOrigin: true,
                serviceWorkerPath: "/OneSignalSDKWorker.js",
                serviceWorkerParam: { scope: "/" },
                notifyButton: { enable: false },
              });
            } catch (initErr: any) {
              // Swallow "SDK already initialized" — happens with React StrictMode
              if (!String(initErr?.message || "").includes("already initialized")) {
                throw initErr;
              }
            }
            webSdkInitialized = true;
            (OneSignal as any).__pondiqInitialized = true;
          }

          // Login with our Firebase UID (External User ID for targeting)
          try {
            await OneSignal.login(uid);
          } catch (e) {
            console.warn("[OneSignal Web] login failed:", e);
          }

          // Get player (subscription) ID
          const playerId: string | undefined = OneSignal.User?.PushSubscription?.id;
          if (playerId) {
            await savePlayerId(uid, playerId);
            resolve(playerId);
          } else {
            // Listen for subscription change
            OneSignal.User?.PushSubscription?.addEventListener?.(
              "change",
              async (ev: any) => {
                const id = ev?.current?.id;
                if (id) {
                  await savePlayerId(uid, id);
                  resolve(id);
                }
              }
            );
            resolve(null);
          }
        } catch (err) {
          console.error("[OneSignal Web] init error:", err);
          resolve(null);
        }
      });
    });
  } catch (err) {
    console.error("[OneSignal Web] SDK load failed:", err);
    return null;
  }
};

/** Save OneSignal player ID to Firebase for the Cloud Function to target */
const savePlayerId = async (uid: string, playerId: string) => {
  try {
    await set(ref(db, `users/${uid}/oneSignalPlayerId`), playerId);
    console.log("[OneSignal] Player ID saved:", playerId);
  } catch (e) {
    console.warn("[OneSignal] Failed to save player ID:", e);
  }
};

/**
 * Register the device with OneSignal — works in both Median and Web browsers.
 */
export const registerOneSignal = async (uid: string) => {
  if (!uid) return;

  // --- Native (Median.co) path ---
  if (isGoNative()) {
    try {
      console.log("[OneSignal] Registering via Median bridge...");
      window.gonative?.onesignal?.register?.();
      window.gonative?.onesignal?.setExternalUserId?.(uid);

      // Try to grab the OneSignal user/player ID from Median bridge if exposed
      try {
        window.gonative?.onesignal?.userInfo?.((info: any) => {
          const id = info?.userId || info?.playerId || info?.subscriptionId;
          if (id) savePlayerId(uid, id);
        });
      } catch {
        /* bridge variant may not expose userInfo */
      }
    } catch (error) {
      console.error("[OneSignal] Median registration failed:", error);
    }
    return;
  }

  // --- Web browser path ---
  if (isWebPushSupported()) {
    await initOneSignalWeb(uid);
  }
};

/**
 * Trigger native/web notification permission prompt.
 */
export const promptForNativeNotifications = async () => {
  // Native (Median)
  if (isGoNative()) {
    try {
      if (window.plugins?.OneSignal) {
        window.plugins.OneSignal.promptForPushNotificationsWithUserResponse(
          (accepted: boolean) => console.log("[OneSignal] Permission:", accepted)
        );
      } else {
        window.gonative?.onesignal?.register?.();
      }
    } catch (error) {
      console.warn("[OneSignal] Native prompt failed:", error);
    }
    return;
  }

  // Web
  if (isWebPushSupported()) {
    try {
      await loadOneSignalWebSdk();
      window.OneSignalDeferred = window.OneSignalDeferred || [];
      window.OneSignalDeferred.push(async (OneSignal: any) => {
        try {
          await OneSignal.Notifications.requestPermission();
        } catch (e) {
          console.warn("[OneSignal Web] permission request failed:", e);
        }
      });
    } catch (e) {
      console.warn("[OneSignal Web] prompt failed:", e);
    }
  }
};

/**
 * Send a local native notification via Median bridge (looks like a push).
 * Used as a fallback when app is in foreground on the native app.
 */
export const sendNativeNotification = (title: string, message: string) => {
  if (!isGoNative()) return false;
  try {
    window.gonative?.nativeapp?.notifications?.create?.({ title, message });
    return true;
  } catch (error) {
    console.error("[NativeNotify] Failed:", error);
    return false;
  }
};
