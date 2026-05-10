import { useEffect, useState, useCallback } from "react";
import { OFFLINE_TIMEOUT_MS } from "./pondConnectivity";

export const useOfflineDetection = (lastSeen: number | null, timeoutMs: number = OFFLINE_TIMEOUT_MS) => {
  const [isOffline, setIsOffline] = useState(false);
  const [timeAgo, setTimeAgo] = useState<string>("");

  const calculateTimeAgo = useCallback((lastSeenTime: number) => {
    const now = Date.now();
    const diff = now - lastSeenTime;
    
    if (diff < 1000) {
      return "Just now";
    } else if (diff < 60000) {
      const seconds = Math.floor(diff / 1000);
      return `Last seen ${seconds}s ago`;
    } else if (diff < 3600000) {
      const minutes = Math.floor(diff / 60000);
      return `Last seen ${minutes}m ago`;
    } else if (diff < 86400000) {
      const hours = Math.floor(diff / 3600000);
      return `Last seen ${hours}h ago`;
    } else {
      const days = Math.floor(diff / 86400000);
      return `Last seen ${days}d ago`;
    }
  }, []);

  useEffect(() => {
    const checkOfflineStatus = () => {
      const now = Date.now();
      
      if (!lastSeen || lastSeen <= 0) {
        setIsOffline(true);
        setTimeAgo("Offline");
        return;
      }

      const isCurrentlyOffline = (now - lastSeen) > timeoutMs;
      
      setIsOffline(isCurrentlyOffline);
      
      if (isCurrentlyOffline) {
        setTimeAgo("Offline");
      } else {
        setTimeAgo(calculateTimeAgo(lastSeen));
      }
    };

    checkOfflineStatus();

    // Update every second for real-time display
    const interval = setInterval(checkOfflineStatus, 5000);
    return () => clearInterval(interval);
  }, [lastSeen, timeoutMs, calculateTimeAgo]);

  return { isOffline, timeAgo };
};