import { useEffect, useState } from "react";
import { ref, onValue } from "firebase/database";
import { db } from "@/lib/firebase";

const DeviceStatusBadge = () => {
  const [status, setStatus] = useState<string>("offline");

  useEffect(() => {
    const statusRef = ref(db, "/device/status");
    const unsub = onValue(statusRef, (snapshot) => {
      setStatus(snapshot.val() || "offline");
    });
    return () => unsub();
  }, []);

  const isOnline = status === "online";

  return (
    <div className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-sm font-semibold ${
      isOnline ? "bg-success/10 text-success" : "bg-destructive/10 text-destructive"
    }`}>
      <span className={`w-2.5 h-2.5 rounded-full ${isOnline ? "bg-success animate-pulse-glow" : "bg-destructive"}`} />
      {isOnline ? "Device Online" : "Device Offline"}
    </div>
  );
};

export default DeviceStatusBadge;
