export interface Pond {
  id: string;
  ownerUID: string;
  pondName: string;
  deviceIP?: string;
  location?: string;
  status?: string;
  lastSeen?: number;
  linkedAt?: number;
  heartbeat?: number;
  devices?: {
    power?: { state: boolean };
    light?: { state: boolean };
    motor?: { state: boolean };
  };
  schedules?: {
    power?: Record<string, Schedule>;
  };
}

export interface Schedule {
  id?: string;
  device: "aerator" | "light" | "motor";
  startTime: string;
  stopTime: string;
  enabled: boolean;
  repeat: "once" | "daily" | "custom";
  customDays?: ("monday" | "tuesday" | "wednesday" | "thursday" | "friday" | "saturday" | "sunday")[];
}

export interface UserSettings {
  darkMode?: boolean;
}

export interface Notification {
  id: string;
  type: "offline" | "power" | "motion" | "transfer" | "schedule";
  message: string;
  timestamp: number;
  read: boolean;
  pondId?: string;
}
