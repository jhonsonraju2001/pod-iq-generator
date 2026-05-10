import { ref, get, remove } from "firebase/database";
import { db } from "./firebase";

/**
 * Scans for and removes notifications older than 24 hours for a specific user.
 * Runs on the client side to keep database storage footprint low.
 */
export const cleanupOldNotifications = async (uid: string) => {
  if (!uid) return;

  try {
    const notificationsRef = ref(db, `users/${uid}/notifications`);
    const snapshot = await get(notificationsRef);

    if (!snapshot.exists()) return;

    const now = Date.now();
    const twentyFourHours = 24 * 60 * 60 * 1000;
    const data = snapshot.val();

    let removedCount = 0;
    
    // Iterate through all notifications and delete those > 24h old
    for (const id in data) {
      const notification = data[id];
      const timestamp = notification.timestamp || 0;

      if (now - timestamp > twentyFourHours) {
        await remove(ref(db, `users/${uid}/notifications/${id}`));
        removedCount++;
      }
    }

    if (removedCount > 0) {
      console.log(`[Cleanup] Removed ${removedCount} notifications older than 24 hours.`);
    }
  } catch (error) {
    console.warn('[Cleanup] Failed to remove old notifications:', error);
  }
};
