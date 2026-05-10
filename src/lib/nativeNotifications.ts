/**
 * Unified Native Push Notification Handler
 *
 * Handles BOTH:
 *  - Capacitor native push (Android/iOS APK)
 *  - Web FCM / OneSignal (browser PWA)
 *
 * Usage: call `initNativeNotifications(uid)` once on app start after login.
 */

import { Capacitor } from "@capacitor/core";
import { ref, set } from "firebase/database";
import { db } from "./firebase";

let capacitorPushInited = false;

export const isNativeApp = (): boolean => {
  return Capacitor.isNativePlatform();
};

/**
 * Initialize Capacitor push notifications for native Android/iOS.
 * On web, this is a no-op (FCM/OneSignal handles it).
 */
export const initNativeNotifications = async (uid: string): Promise<void> => {
  if (!isNativeApp()) return;
  if (capacitorPushInited) return;
  capacitorPushInited = true;

  try {
    // Dynamic import — only runs inside Capacitor native environment
    const { PushNotifications } = await import("@capacitor/push-notifications");

    // Request permission
    const permResult = await PushNotifications.requestPermissions();
    if (permResult.receive !== "granted") {
      console.warn("[NativePush] Permission not granted");
      return;
    }

    // Register with FCM/APNs
    await PushNotifications.register();

    // Save the FCM token to Firebase so Cloud Function can target this device
    PushNotifications.addListener("registration", async (token) => {
      console.log("[NativePush] FCM Token:", token.value);
      try {
        await set(ref(db, `users/${uid}/fcmToken`), token.value);
        await set(ref(db, `users/${uid}/platform`), Capacitor.getPlatform());
        console.log("[NativePush] Token saved to Firebase");
      } catch (e) {
        console.warn("[NativePush] Failed to save token:", e);
      }
    });

    PushNotifications.addListener("registrationError", (err) => {
      console.error("[NativePush] Registration error:", err.error);
    });

    // Handle foreground push messages
    PushNotifications.addListener("pushNotificationReceived", (notification) => {
      console.log("[NativePush] Foreground notification:", notification);
      // The notification is shown automatically by the OS on Android
      // Optionally play in-app sound here
    });

    // Handle notification taps (background → app opens)
    PushNotifications.addListener("pushNotificationActionPerformed", (action) => {
      console.log("[NativePush] Notification tapped:", action);
      // Navigate to notifications page or relevant pond
      const pondId = action.notification?.data?.pondId;
      if (pondId) {
        window.location.href = `/pond/${pondId}`;
      } else {
        window.location.href = "/notifications";
      }
    });

    console.log("[NativePush] Capacitor Push initialized for", Capacitor.getPlatform());
  } catch (e) {
    console.warn("[NativePush] Capacitor push init failed:", e);
  }
};

/**
 * Send a LOCAL notification (works even when there's no internet).
 * Great for critical alarms when app is in foreground/background on native.
 */
export const sendLocalAlarmNotification = async (
  title: string,
  body: string,
  pondId?: string
): Promise<void> => {
  if (!isNativeApp()) return;

  try {
    const { LocalNotifications } = await import("@capacitor/local-notifications");

    const permResult = await LocalNotifications.requestPermissions();
    if (permResult.display !== "granted") return;

    await LocalNotifications.schedule({
      notifications: [
        {
          id: Math.floor(Math.random() * 100000),
          title,
          body,
          sound: "power_alarm.wav", // place power_alarm.wav in android/app/src/main/res/raw/
          smallIcon: "ic_stat_notification",
          actionTypeId: "OPEN_APP",
          extra: { pondId: pondId ?? "" },
          ongoing: false,
          autoCancel: true,
          channelId: "pondiq-critical",
        },
      ],
    });
  } catch (e) {
    console.warn("[LocalNotification] Failed:", e);
  }
};

/**
 * Create Android notification channels for proper categorization.
 * Call once on app start (native only).
 */
export const createNotificationChannels = async (): Promise<void> => {
  if (!isNativeApp()) return;

  try {
    const { LocalNotifications } = await import("@capacitor/local-notifications");

    await LocalNotifications.createChannel({
      id: "pondiq-critical",
      name: "Critical Alerts",
      description: "Critical pond offline / power failure alerts",
      importance: 5, // IMPORTANCE_HIGH
      sound: "power_alarm.wav",
      vibration: true,
      visibility: 1,
      lights: true,
      lightColor: "#FF0000",
    });

    await LocalNotifications.createChannel({
      id: "pondiq-general",
      name: "General Alerts",
      description: "General pond status notifications",
      importance: 3, // IMPORTANCE_DEFAULT
      vibration: true,
      visibility: 1,
    });

    try {
      const { PushNotifications } = await import("@capacitor/push-notifications");
      await PushNotifications.createChannel({
        id: "pondiq-critical",
        name: "Critical Alerts",
        description: "Critical pond offline / power failure alerts",
        importance: 5,
        sound: "power_alarm.wav",
        vibration: true,
        visibility: 1,
        lights: true,
        lightColor: "#FF0000",
      });
      await PushNotifications.createChannel({
        id: "pondiq-general",
        name: "General Alerts",
        description: "General pond status notifications",
        importance: 3,
        vibration: true,
        visibility: 1,
      });
    } catch (pushErr) {
      console.warn("[NativePush] Push channel creation failed:", pushErr);
    }

    console.log("[NativePush] Notification channels created");
  } catch (e) {
    console.warn("[NativePush] Channel creation failed:", e);
  }
};
