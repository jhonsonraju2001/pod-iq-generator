export type ReceiverType = 'aerator' | 'motor' | 'pump' | 'light' | 'generator' | 'valve' | 'relay';

export interface Receiver {
  receiverId: string;
  receiverName: string;
  receiverType: ReceiverType;
  online: boolean;
  lastSeen: number; // timestamp
  loraRSSI: number; // dBm
  ipAddress?: string;
  relays?: Record<string, { state: boolean; mode: string }>;
  sensors?: any;
}

export interface SenderInfo {
  pondName: string;
  location: string;
  ownerUID: string;
  createdAt?: number;
}

export interface Sender {
  id: string;
  info: SenderInfo;
  receivers: Record<string, Receiver>;
}

export interface SensorData {
  ph?: number;
  do?: number; // Dissolved Oxygen
  temperature?: number; // Water Temp (legacy)
  temp?: number; // Water Temp
  airTemp?: number;
  humidity?: number;
  tds?: number;
  waterLevel?: number;
  lastUpdated: number;
}

// Maps receiver ID to its sensor data
export type SenderSensors = Record<string, SensorData>;

export interface IoTStore {
  senders: Record<string, Sender>;
  sensors: Record<string, SenderSensors>; // sender_id -> receiver_id -> SensorData
}
