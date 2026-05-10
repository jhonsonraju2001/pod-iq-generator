import React, { useState } from "react";
import { useOfflineDetection } from "@/lib/useOfflineDetection";
import { useNotifications } from "@/lib/useNotifications";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const OfflineTest = () => {
  const [lastSeen, setLastSeen] = useState<number | null>(Date.now());
  const { isOffline, timeAgo } = useOfflineDetection(lastSeen);
  const { addNotification, muted, muteAlarm, unmuteAlarm, notifications } = useNotifications();

  const simulateOffline = () => {
    setLastSeen(Date.now() - 120000); // 2 minutes ago
  };

  const simulateOnline = () => {
    setLastSeen(Date.now());
  };

  const triggerTestNotification = () => {
    addNotification("This is a test notification", "info");
  };

  const triggerErrorNotification = () => {
    addNotification("This is a critical error notification", "error");
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>Offline Detection Test</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <h4 className="font-semibold mb-2">Status</h4>
              <div className={`px-3 py-2 rounded-lg ${isOffline ? "bg-destructive/10 text-destructive" : "bg-success/10 text-success"}`}>
                {isOffline ? "OFFLINE" : "ONLINE"}
              </div>
            </div>
            <div>
              <h4 className="font-semibold mb-2">Last Seen</h4>
              <div className="px-3 py-2 rounded-lg bg-muted">
                {timeAgo}
              </div>
            </div>
          </div>
          
          <div className="flex gap-2">
            <Button onClick={simulateOffline} variant="destructive">
              Simulate Offline
            </Button>
            <Button onClick={simulateOnline} className="bg-green-600 hover:bg-green-700 text-white">
              Simulate Online
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Notifications Test</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex gap-2">
            <Button onClick={triggerTestNotification}>
              Test Info Notification
            </Button>
            <Button onClick={triggerErrorNotification} variant="destructive">
              Test Error Notification
            </Button>
          </div>
          
          <div className="flex gap-2">
            <Button onClick={muteAlarm} variant="secondary">
              Mute Alarm
            </Button>
            <Button onClick={unmuteAlarm} variant="secondary">
              Unmute Alarm
            </Button>
          </div>

          <div>
            <h4 className="font-semibold mb-2">Recent Notifications</h4>
            <div className="space-y-2">
              {notifications.slice(0, 5).map((notification) => (
                <div key={notification.id} className={`p-2 rounded-lg ${
                  notification.type === 'error' ? 'bg-destructive/10 text-destructive' :
                  notification.type === 'warning' ? 'bg-warning/10 text-warning' :
                  notification.type === 'success' ? 'bg-success/10 text-success' :
                  'bg-muted'
                }`}>
                  <div className="font-semibold">{notification.message}</div>
                  <div className="text-xs text-muted-foreground">
                    {new Date(notification.timestamp).toLocaleTimeString()}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default OfflineTest;