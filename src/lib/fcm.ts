import { getMessaging, getToken, onMessage, deleteToken } from "firebase/messaging";
import { getApps } from "firebase/app";
import { ref, set } from "firebase/database";
import { db } from "./firebase";
import { sendNativeNotification, isGoNative } from "./onesignal";
import { Capacitor } from "@capacitor/core";

/** Returns true when running inside a Capacitor Android/iOS native shell */
const isNativeCapacitor = (): boolean => Capacitor.isNativePlatform();

const VAPID_KEY = "BAs52vcDo1KGGggVKeF_MquZxWDhUyg5YBPl54irK8jkFD74xRBASU3k1TulN-NvCuabQvqGyHEOwGIgM51rtfc";

let messagingInstance: ReturnType<typeof getMessaging> | null = null;
let swRegistration: ServiceWorkerRegistration | null = null;

export const initFCM = async () => {
  if (isGoNative()) return null;

  try {
    // Register service worker
    if ('serviceWorker' in navigator) {
      swRegistration = await navigator.serviceWorker.register('/firebase-messaging-sw.js');
      await navigator.serviceWorker.ready;
      console.log('FCM Service Worker ready:', swRegistration);
    }

    // Request notification permission if not already handled
    if ('Notification' in window && Notification.permission === 'default') {
      await Notification.requestPermission();
    }

    if ('Notification' in window && Notification.permission !== 'granted') {
      console.warn('Notification permission not granted');
      return null;
    }

    // Get messaging instance
    const app = getApps()[0];
    if (!app) return null;

    messagingInstance = getMessaging(app);

    // Get FCM token
    const token = await getToken(messagingInstance, {
      vapidKey: VAPID_KEY,
      serviceWorkerRegistration: swRegistration || undefined,
    });
    console.log('FCM Token:', token);
    return token;
  } catch (error) {
    console.warn('FCM initialization failed:', error);
    return null;
  }
};

export const onForegroundMessage = (callback: (payload: any) => void) => {
  if (!messagingInstance) return () => { };
  return onMessage(messagingInstance, callback);
};

export const saveFCMToken = async (uid: string, token: string) => {
  try {
    const tokenRef = ref(db, `users/${uid}/fcmToken`);
    await set(tokenRef, token);
    console.log('FCM Token saved to DB for user:', uid);
  } catch (error) {
    console.warn('Failed to save FCM Token to DB:', error);
  }
};

/**
 * Request notification permission + get fresh FCM token.
 * Works on all browsers that support the Notification API.
 */
export const requestNotificationPermission = async (uid?: string) => {
  // Native Capacitor app: notifications handled by nativeNotifications.ts — skip web path entirely
  if (isNativeCapacitor() || isGoNative()) {
    console.log('[FCM] Native app detected — skipping web notification setup');
    return true;
  }

  // Check basic notification support (web browser only)
  if (!('Notification' in window)) {
    console.warn('[FCM] Browser does not support Notification API');
    return false;
  }

  // Check if service workers are supported (needed for FCM)
  if (!('serviceWorker' in navigator)) {
    console.warn('[FCM] Service Workers not supported in this browser');
    return false;
  }

  try {
    const permission = await Notification.requestPermission();

    if (permission === 'granted') {
      // Force a fresh token
      const app = getApps()[0];
      if (app) {
        const messaging = getMessaging(app);
        try { await deleteToken(messaging); } catch (e) { /* ignore */ }
      }

      const token = await initFCM();
      if (token && uid) {
        await saveFCMToken(uid, token);
      }
      return true;
    }

    if (permission === 'denied') {
      console.warn('[FCM] Notification permission denied by user');
    }

    return false;
  } catch (error) {
    console.warn('Notification permission request failed:', error);
    return false;
  }
};

/**
 * Trigger a local notification via Service Worker (works on mobile/background)
 * or fallback to standard Notification API.
 */
export const triggerNotification = async (title: string, message: string, options: any = {}) => {
  // Native Capacitor app: use sendLocalAlarmNotification from nativeNotifications.ts instead
  if (isNativeCapacitor()) {
    console.log('[FCM] triggerNotification skipped — native app handles this via LocalNotifications');
    return;
  }

  if (!('Notification' in window)) return;

  if (Notification.permission !== 'granted') {
    const perm = await Notification.requestPermission();
    if (perm !== 'granted') return;
  }

  const notificationOptions = {
    body: message,
    vibrate: [200, 100, 200, 100, 200],
    ...options
  };

  // Try Service Worker first (most reliable for background and mobile)
  if (swRegistration) {
    try {
      await swRegistration.showNotification(title, notificationOptions);
      return;
    } catch (e) {
      console.warn('Service Worker notification failed, falling back:', e);
    }
  }

  // Also try getting ready registration
  if ('serviceWorker' in navigator) {
    try {
      const reg = await navigator.serviceWorker.ready;
      await reg.showNotification(title, notificationOptions);
      return;
    } catch (e) {
      console.warn('SW ready notification failed:', e);
    }
  }

  // Fallback to basic desktop notification
  try {
    new Notification(title, notificationOptions);
  } catch (e) {
    console.warn('Standard notification failed:', e);
  }
};
