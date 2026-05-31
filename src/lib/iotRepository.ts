import { ref, set, get, onValue, update, remove, DatabaseReference } from "firebase/database";
import { db } from "./firebase";
import { Sender, Receiver, SensorData } from "../types/iot";

export class IoTRepository {
  private static instance: IoTRepository;

  private constructor() {}

  public static getInstance(): IoTRepository {
    if (!IoTRepository.instance) {
      IoTRepository.instance = new IoTRepository();
    }
    return IoTRepository.instance;
  }

  // --- Senders ---

  public createSender(sender: Sender): Promise<void> {
    return update(ref(db, `ponds/${sender.id}`), { info: sender.info, receivers: sender.receivers || {} });
  }

  public listenToUserSenders(userId: string, callback: (senders: Sender[]) => void): () => void {
    const sendersRef = ref(db, 'ponds');
    
    return onValue(sendersRef, (snapshot) => {
      const data = snapshot.val();
      if (!data) {
        callback([]);
        return;
      }
      
      const allSenders: Sender[] = Object.entries(data).map(([key, val]: [string, any]) => ({
        ...val,
        id: key
      }));
      
      const userSenders = allSenders.filter(s => s.info?.ownerUID === userId);
      callback(userSenders);
    });
  }

  public getSender(senderId: string): Promise<Sender | null> {
    return get(ref(db, `ponds/${senderId}`)).then(snap => {
      const data = snap.val();
      if (!data) return null;
      return { ...data, id: senderId } as Sender;
    });
  }

  public updateSenderInfo(senderId: string, updates: Partial<Sender['info']>): Promise<void> {
    return update(ref(db, `ponds/${senderId}/info`), updates);
  }

  // --- Receivers ---

  public linkReceiver(senderId: string, receiver: Receiver): Promise<void> {
    return set(ref(db, `ponds/${senderId}/receivers/${receiver.receiverId}`), receiver);
  }

  public unlinkReceiver(senderId: string, receiverId: string): Promise<void> {
    return remove(ref(db, `ponds/${senderId}/receivers/${receiverId}`));
  }

  public updateReceiverState(senderId: string, receiverId: string, state: boolean): Promise<void> {
    return set(ref(db, `ponds/${senderId}/receivers/${receiverId}/relays/relay_1/state`), state);
  }

  public updateReceiverMode(senderId: string, receiverId: string, mode: string): Promise<void> {
    return set(ref(db, `ponds/${senderId}/receivers/${receiverId}/relays/relay_1/mode`), mode);
  }

  // --- Sensors ---

  public listenToSensors(senderId: string, callback: (sensors: any) => void): () => void {
    const sensorsRef = ref(db, `ponds/${senderId}/sensors`);
    return onValue(sensorsRef, (snapshot) => {
      const data = snapshot.val();
      callback(data || {});
    });
  }

  // --- Alerts (Placeholder structure for the Alert System) ---
  public pushAlert(senderId: string, alertType: string, message: string): Promise<void> {
    const newAlertRef = ref(db, `ponds/${senderId}/alerts/${Date.now()}`);
    return set(newAlertRef, {
      type: alertType,
      message,
      timestamp: Date.now(),
      read: false
    });
  }
}

export const iotRepo = IoTRepository.getInstance();
