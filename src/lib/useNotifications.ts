import { useState, useCallback, useRef } from "react";
import { triggerNotification } from "./fcm";

interface Notification {
  id: string;
  message: string;
  type: 'success' | 'warning' | 'error' | 'info';
  timestamp: number;
}

export const useNotifications = () => {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [muted, setMuted] = useState(false);
  const alarmAudioRef = useRef<HTMLAudioElement | null>(null);

  const playAlarmSound = useCallback(() => {
    if (muted || !alarmAudioRef.current) return;
    
    try {
      // Create a siren sound using Web Audio API
      const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
      const oscillator = audioContext.createOscillator();
      const gainNode = audioContext.createGain();
      
      oscillator.type = 'sawtooth';
      oscillator.frequency.setValueAtTime(800, audioContext.currentTime);
      oscillator.frequency.exponentialRampToValueAtTime(200, audioContext.currentTime + 0.5);
      
      gainNode.gain.setValueAtTime(0.1, audioContext.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.5);
      
      oscillator.connect(gainNode);
      gainNode.connect(audioContext.destination);
      
      oscillator.start();
      oscillator.stop(audioContext.currentTime + 0.5);
      
      // Loop the alarm
      setTimeout(() => {
        if (!muted) playAlarmSound();
      }, 500);
    } catch (error) {
      console.warn('Could not play alarm sound:', error);
    }
  }, [muted]);

  const stopAlarmSound = useCallback(() => {
    if (alarmAudioRef.current) {
      alarmAudioRef.current.pause();
      alarmAudioRef.current.currentTime = 0;
    }
  }, []);

  const addNotification = useCallback((message: string, type: Notification['type'] = 'info') => {
    const notification: Notification = {
      id: Date.now().toString(),
      message,
      type,
      timestamp: Date.now()
    };

    setNotifications(prev => [notification, ...prev.slice(0, 9)]); // Keep only last 10 notifications
    
    // Show browser notification if supported
    triggerNotification('Pond IQ Alert', message);

    // Play alarm sound for critical alerts
    if (type === 'error' && !muted) {
      playAlarmSound();
    }
  }, [playAlarmSound, muted]);

  const removeNotification = useCallback((id: string) => {
    setNotifications(prev => prev.filter(n => n.id !== id));
  }, []);

  const clearAllNotifications = useCallback(() => {
    setNotifications([]);
  }, []);

  const muteAlarm = useCallback(() => {
    setMuted(true);
    stopAlarmSound();
  }, [stopAlarmSound]);

  const unmuteAlarm = useCallback(() => {
    setMuted(false);
  }, []);

  // Request notification permission
  const requestNotificationPermission = useCallback(async () => {
    if ('Notification' in window) {
      const permission = await Notification.requestPermission();
      return permission === 'granted';
    }
    return false;
  }, []);

  return {
    notifications,
    addNotification,
    removeNotification,
    clearAllNotifications,
    muteAlarm,
    unmuteAlarm,
    muted,
    requestNotificationPermission
  };
};