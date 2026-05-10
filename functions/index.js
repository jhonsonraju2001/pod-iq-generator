const { onSchedule } = require("firebase-functions/v2/scheduler");
const admin = require("firebase-admin");

admin.initializeApp();
const db = admin.database();

const ONESIGNAL_APP_ID = "2a0a6302-a429-4f60-8ba4-6838bc01357b";
const ONESIGNAL_REST_KEY = "zttgghobeugof265rghgdc3qs";

exports.checkPondStatus = onSchedule("every 1 minutes", async (event) => {
  const pondsRef = db.ref("ponds");
  const usersRef = db.ref("users");
  
  const [pondsSnapshot, usersSnapshot] = await Promise.all([
    pondsRef.once("value"),
    usersRef.once("value")
  ]);

  const ponds = pondsSnapshot.val();
  const users = usersSnapshot.val();
  if (!ponds || !users) return;

  const now = Date.now();
  const OFFLINE_TIMEOUT_MS = 90000; // 90 seconds
  const notificationsToSend = [];

  for (const [pondId, pondData] of Object.entries(ponds)) {
    const ownerUID = pondData.ownerUID;
    const lastSeen = pondData.status?.lastSeen;
    const isAlertSilenced = pondData.status?.isAlertSilenced;
    const hasActiveDevices = pondData.devices?.power?.state || pondData.devices?.light?.state || pondData.devices?.motor?.state;
    
    // Prevent false alarms for ponds that never connected
    if (typeof lastSeen !== "number" || lastSeen <= 0) continue;

    const isOffline = (now - lastSeen) > OFFLINE_TIMEOUT_MS;
    const lastSentKey = `lastAlert_${pondId}`;
    const lastSentTime = pondData.status?.[lastSentKey] || 0;
    
    if (isOffline && hasActiveDevices && !isAlertSilenced) {
      // If we haven't sent a notification in the last 15 minutes for this offline event
      if (now - lastSentTime > 15 * 60 * 1000) {
        const ownerData = users[ownerUID];
        if (ownerData) {
          notificationsToSend.push({
            type: "offline",
            pondId,
            fcmToken: ownerData.fcmToken,
            oneSignalId: ownerData.oneSignalPlayerId,
            pondName: pondData.pondName || "Pond"
          });
          
          // Mark that we sent the notification
          await db.ref(`ponds/${pondId}/status/${lastSentKey}`).set(now);
          // Auto-log to user's notifications
          await db.ref(`users/${ownerUID}/notifications`).push({
            type: "danger",
            message: `🚨 CRITICAL: ${pondData.pondName || "Pond"} — SYSTEM OFFLINE / POWER FAILURE (Background Alert)`,
            timestamp: now,
            read: false,
            pondId
          });
        }
      }
    } else if (!isOffline && lastSentTime > 0) {
      // Pond is back online, but we previously sent an offline alert.
      const ownerData = users[ownerUID];
      if (ownerData) {
        notificationsToSend.push({
          type: "online",
          pondId,
          fcmToken: ownerData.fcmToken,
          oneSignalId: ownerData.oneSignalPlayerId,
          pondName: pondData.pondName || "Pond"
        });
        
        // Reset the alert tracker
        await db.ref(`ponds/${pondId}/status/${lastSentKey}`).set(0);
        
        // Log the restored notification
        await db.ref(`users/${ownerUID}/notifications`).push({
          type: "success",
          message: `✅ System Restored — ${pondData.pondName || "Pond"} is back Online`,
          timestamp: now,
          read: false,
          pondId
        });
      }
    }
  }

  // Send Push Notifications
  for (const item of notificationsToSend) {
    const isOnline = item.type === "online";
    const title = isOnline ? `✅ RESTORED: ${item.pondName}` : `🚨 CRITICAL: ${item.pondName}`;
    const body = isOnline ? `System is back online and running.` : `System Offline / Power Failure. Immediate Action Required.`;

    // 1. Send via Firebase FCM (for Web/Capacitor)
    if (item.fcmToken) {
      const payload = {
        token: item.fcmToken,
        notification: { title, body },
        android: {
          priority: "high",
          notification: {
            channelId: isOnline ? "pondiq-general" : "pondiq-critical",
            sound: isOnline ? "default" : "power_alarm.wav",
            clickAction: "OPEN_APP",
          }
        },
        data: {
          pondId: item.pondId,
          type: isOnline ? "restored_online" : "critical_offline"
        }
      };

      try {
        await admin.messaging().send(payload);
        console.log(`Sent FCM alert for pond ${item.pondId}`);
      } catch (error) {
        console.error(`Failed to send FCM alert for pond ${item.pondId}`, error);
      }
    }

    // 2. Send via OneSignal (for Median/GoNative)
    if (item.oneSignalId) {
      const oneSignalPayload = {
        app_id: ONESIGNAL_APP_ID,
        include_subscription_ids: [item.oneSignalId],
        headings: { en: title },
        contents: { en: body },
        android_channel_id: isOnline ? "pondiq-general" : "pondiq-critical",
        android_sound: isOnline ? "default" : "power_alarm",
        data: {
          pondId: item.pondId,
          type: isOnline ? "restored_online" : "critical_offline"
        }
      };

      try {
        const response = await fetch("https://onesignal.com/api/v1/notifications", {
          method: "POST",
          headers: {
            "Content-Type": "application/json; charset=utf-8",
            "Authorization": `Basic ${ONESIGNAL_REST_KEY}`
          },
          body: JSON.stringify(oneSignalPayload)
        });
        const resData = await response.json();
        console.log(`Sent OneSignal alert for pond ${item.pondId}:`, resData);
      } catch (error) {
        console.error(`Failed to send OneSignal alert for pond ${item.pondId}`, error);
      }
    }
  }
});

// Helper to get current time in IST (UTC+5:30)
const getISTTime = () => {
  const d = new Date();
  d.setMinutes(d.getMinutes() + 330); // Add 5 hours and 30 minutes
  return d;
};

// Background Schedule Processor
exports.processSchedules = onSchedule("every 1 minutes", async (event) => {
  const pondsRef = db.ref("ponds");
  const snapshot = await pondsRef.once("value");
  const ponds = snapshot.val();
  
  if (!ponds) return;

  const nowIST = getISTTime();
  const currentMinutes = nowIST.getUTCHours() * 60 + nowIST.getUTCMinutes();
  const days = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
  const currentDay = days[nowIST.getUTCDay()];
  
  for (const [pondId, pondData] of Object.entries(ponds)) {
    if (!pondData.schedules) continue;
    
    // Determine target state for each device based on schedules
    const targetStates = { power: false, light: false, motor: false };
    const deviceActiveSchedule = { power: false, light: false, motor: false };
    
    for (const [sid, schedule] of Object.entries(pondData.schedules)) {
      if (!schedule.enabled) continue;
      if (!schedule.startTime || !schedule.stopTime) continue;
      
      const deviceMap = { "aerator": "power", "light": "light", "motor": "motor" };
      const devKey = deviceMap[schedule.device];
      if (!devKey) continue;
      
      // Check repeat
      if (schedule.repeat === "custom") {
        if (!schedule.customDays || !schedule.customDays.includes(currentDay)) continue;
      }
      
      // Parse time
      const [startH, startM] = schedule.startTime.split(':').map(Number);
      const [stopH, stopM] = schedule.stopTime.split(':').map(Number);
      const startTotalMinutes = startH * 60 + startM;
      const stopTotalMinutes = stopH * 60 + stopM;
      
      let isActive = false;
      if (startTotalMinutes <= stopTotalMinutes) {
        isActive = currentMinutes >= startTotalMinutes && currentMinutes < stopTotalMinutes;
      } else {
        // Wraps over midnight
        isActive = currentMinutes >= startTotalMinutes || currentMinutes < stopTotalMinutes;
      }
      
      if (isActive) {
        targetStates[devKey] = true;
        deviceActiveSchedule[devKey] = true;
      }
      
      // Cleanup "once" schedules if expired
      if (schedule.repeat === "once" && !isActive && currentMinutes >= stopTotalMinutes + 1) {
        await db.ref(`ponds/${pondId}/schedules/${sid}/enabled`).set(false);
      }
    }
    
    // Apply changes only to devices in "auto" mode
    const devices = pondData.devices || {};
    const modes = {
      power: devices.power?.mode || "manual",
      light: devices.light?.mode || "manual",
      motor: devices.motor?.mode || "manual"
    };
    
    const currentState = {
      power: devices.power?.state || false,
      light: devices.light?.state || false,
      motor: devices.motor?.state || false
    };

    // Update devices if they should be changed
    for (const dev of ["power", "light", "motor"]) {
      if (modes[dev] === "auto") {
        const shouldBeOn = targetStates[dev];
        if (shouldBeOn !== currentState[dev]) {
          await db.ref(`ponds/${pondId}/devices/${dev}/state`).set(shouldBeOn);
          // Set startedAt if turning on power/motor
          if ((dev === "power" || dev === "motor")) {
             await db.ref(`ponds/${pondId}/devices/${dev}/startedAt`).set(shouldBeOn ? Date.now() : null);
          }
          // Log Event
          const label = dev === "power" ? "Aerator" : dev.charAt(0).toUpperCase() + dev.slice(1);
          await db.ref(`ponds/${pondId}/eventLogs`).push({
             type: "power",
             message: `${label} turned ${shouldBeOn ? "ON" : "OFF"} (Auto - Background)`,
             timestamp: Date.now()
          });
          console.log(`[Schedule] Pond ${pondId} ${dev} set to ${shouldBeOn}`);
        }
      }
    }
  }
});

