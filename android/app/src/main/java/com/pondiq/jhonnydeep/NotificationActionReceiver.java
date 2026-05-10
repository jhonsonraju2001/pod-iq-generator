package com.pondiq.jhonnydeep;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.util.Log;

public class NotificationActionReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent intent) {
        String action = intent.getAction();
        if ("STOP_ALARM".equals(action)) {
            Log.d("NotificationReceiver", "Stopping alarm via notification action");
            
            // Stop the sound in the service
            Intent serviceIntent = new Intent(context, PondMonitoringService.class);
            // We can't call a method directly, but we can send an intent with an extra
            // or just stop the service and restart it? 
            // Better to send a command to the service.
            serviceIntent.setAction("STOP_ALARM_ACTION");
            context.startService(serviceIntent);
        }
    }
}
