package com.pondiq.jhonnydeep;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.media.AudioAttributes;
import android.media.AudioManager;
import android.media.MediaPlayer;
import android.media.RingtoneManager;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;
import android.util.Log;

import androidx.annotation.NonNull;
import androidx.core.app.NotificationCompat;

import com.google.firebase.auth.FirebaseAuth;
import com.google.firebase.auth.FirebaseUser;
import com.google.firebase.database.DataSnapshot;
import com.google.firebase.database.DatabaseError;
import com.google.firebase.database.DatabaseReference;
import com.google.firebase.database.FirebaseDatabase;
import com.google.firebase.database.Query;
import com.google.firebase.database.ValueEventListener;

import java.util.HashMap;
import java.util.Map;

import android.os.Vibrator;
import android.os.VibrationEffect;

public class PondMonitoringService extends Service {
    private static final String TAG = "PondMonitoringService";
    private static final String CHANNEL_ID_ALARM = "pondiq-critical-alerts";
    private static final String CHANNEL_ID_SERVICE = "pondiq-monitor-status";
    private static final int SERVICE_NOTIFICATION_ID = 1001;
    private static final int ALARM_NOTIFICATION_ID = 1002;
    private static final long OFFLINE_THRESHOLD_MS = 100000; // 100 seconds
    private static final long POLL_INTERVAL_MS = 5000; // 5 seconds

    private DatabaseReference pondsRef;
    private ValueEventListener pondsListener;
    private FirebaseAuth mAuth;
    private FirebaseAuth.AuthStateListener mAuthListener;
    private Query mQuery;
    private Handler pollHandler;
    private Runnable pollRunnable;
    private MediaPlayer alarmPlayer;
    private PowerManager.WakeLock wakeLock;
    private Vibrator vibrator;

    private Map<String, PondState> pondStates = new HashMap<>();
    private boolean isAlarmActive = false;

    private static class PondState {
        String id;
        String name;
        long lastSeen;
        boolean isCritical;
        boolean currentlyOffline;
        boolean alarmTriggered;

        PondState(String id, String name) {
            this.id = id;
            this.name = name;
        }
    }

    @Override
    public void onCreate() {
        super.onCreate();
        Log.d(TAG, "Service onCreate");

        createNotificationChannels();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
            startForeground(SERVICE_NOTIFICATION_ID, getServiceNotification("Monitoring active..."), ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC);
        } else {
            startForeground(SERVICE_NOTIFICATION_ID, getServiceNotification("Monitoring active..."));
        }

        PowerManager powerManager = (PowerManager) getSystemService(POWER_SERVICE);
        wakeLock = powerManager.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "PondIQ:MonitoringWakeLock");
        wakeLock.acquire();

        vibrator = (Vibrator) getSystemService(VIBRATOR_SERVICE);

        initAuthListener();
        startPolling();
    }

    private void initAuthListener() {
        mAuth = FirebaseAuth.getInstance();
        mAuthListener = new FirebaseAuth.AuthStateListener() {
            @Override
            public void onAuthStateChanged(@NonNull FirebaseAuth firebaseAuth) {
                FirebaseUser user = firebaseAuth.getCurrentUser();
                if (user != null) {
                    Log.d(TAG, "User logged in: " + user.getUid());
                    initFirebase(user.getUid());
                } else {
                    Log.d(TAG, "User logged out, stopping monitoring");
                    stopMonitoring();
                }
            }
        };
        mAuth.addAuthStateListener(mAuthListener);
    }

    private void initFirebase(String uid) {
        stopMonitoring(); // Clear previous listeners if any

        pondsRef = FirebaseDatabase.getInstance().getReference("ponds");
        // Filter ponds where ownerUID matches the logged-in user
        mQuery = pondsRef.orderByChild("ownerUID").equalTo(uid);
        
        pondsListener = new ValueEventListener() {
            @Override
            public void onDataChange(@NonNull DataSnapshot snapshot) {
                // Keep track of ponds seen in this update to remove deleted ones
                Map<String, Boolean> currentPondsInUpdate = new HashMap<>();

                for (DataSnapshot pondSnapshot : snapshot.getChildren()) {
                    String pondId = pondSnapshot.getKey();
                    String name = pondSnapshot.child("pondName").getValue(String.class);
                    Long lastSeen = pondSnapshot.child("status/lastSeen").getValue(Long.class);

                    if (pondId == null || name == null || lastSeen == null) continue;
                    currentPondsInUpdate.put(pondId, true);

                    PondState state = pondStates.get(pondId);
                    if (state == null) {
                        state = new PondState(pondId, name);
                        pondStates.put(pondId, state);
                    }

                    state.lastSeen = lastSeen;

                    // Check for online recovery
                    if (state.currentlyOffline && (System.currentTimeMillis() - state.lastSeen <= OFFLINE_THRESHOLD_MS)) {
                        handleRecovery(state);
                    }

                    // Check critical status (was power/motor/light ON?)
                    DataSnapshot devices = pondSnapshot.child("devices");
                    boolean power = Boolean.TRUE.equals(devices.child("power/state").getValue(Boolean.class));
                    boolean motor = Boolean.TRUE.equals(devices.child("motor/state").getValue(Boolean.class));
                    boolean light = Boolean.TRUE.equals(devices.child("light/state").getValue(Boolean.class));
                    state.isCritical = power || motor || light;
                }

                // Remove ponds that are no longer owned by the user
                pondStates.keySet().removeIf(id -> !currentPondsInUpdate.containsKey(id));
            }

            @Override
            public void onCancelled(@NonNull DatabaseError error) {
                Log.e(TAG, "Firebase listener cancelled", error.toException());
            }
        };
        mQuery.addValueEventListener(pondsListener);
    }

    private void stopMonitoring() {
        if (mQuery != null && pondsListener != null) {
            mQuery.removeEventListener(pondsListener);
        }
        pondStates.clear();
        stopAlarmSound();
        cancelAlarmNotification();
        updateServiceNotification("Waiting for login...");
    }

    private void startPolling() {
        pollHandler = new Handler(Looper.getMainLooper());
        pollRunnable = new Runnable() {
            @Override
            public void run() {
                checkTimeouts();
                pollHandler.postDelayed(this, POLL_INTERVAL_MS);
            }
        };
        pollHandler.post(pollRunnable);
    }

    private void checkTimeouts() {
        long now = System.currentTimeMillis();
        boolean anyOffline = false;
        StringBuilder offlinePonds = new StringBuilder();

        for (PondState state : pondStates.values()) {
            boolean isOffline = (now - state.lastSeen > OFFLINE_THRESHOLD_MS);
            
            if (isOffline) {
                anyOffline = true;
                if (!state.currentlyOffline) {
                    state.currentlyOffline = true;
                    triggerOfflineAlert(state);
                }
                if (offlinePonds.length() > 0) offlinePonds.append(", ");
                offlinePonds.append(state.name);
            }
        }

        if (anyOffline) {
            updateServiceNotification("OFFLINE: " + offlinePonds.toString());
        } else {
            updateServiceNotification("All systems online");
        }
    }

    private void triggerOfflineAlert(PondState state) {
        Log.w(TAG, "Device Offline: " + state.name);
        
        String title = "⚠️ DEVICE OFFLINE";
        String body = state.name + " has lost connection.";
        if (state.isCritical) {
            title = "🚨 CRITICAL POWER FAILURE";
            body = state.name + " is OFFLINE while active!";
        }

        showAlarmNotification(title, body);
        startAlarmSound();
    }

    private void handleRecovery(PondState state) {
        Log.i(TAG, "Device Recovered: " + state.name);
        state.currentlyOffline = false;
        
        boolean stillAnyOffline = false;
        for (PondState s : pondStates.values()) {
            if (s.currentlyOffline) {
                stillAnyOffline = true;
                break;
            }
        }

        if (!stillAnyOffline) {
            stopAlarmSound();
            cancelAlarmNotification();
            playRecoveryBeep();
        }

        showNotification("✅ Back Online", state.name + " has reconnected.");
    }

    private void startAlarmSound() {
        if (isAlarmActive) return;
        isAlarmActive = true;

        try {
            if (alarmPlayer != null) {
                alarmPlayer.release();
            }
            alarmPlayer = MediaPlayer.create(this, R.raw.power_alarm);
            alarmPlayer.setLooping(true);
            alarmPlayer.setAudioAttributes(new AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_ALARM)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                    .build());
            alarmPlayer.start();
        } catch (Exception e) {
            Log.e(TAG, "Failed to start alarm sound", e);
        }
    }

    public void stopAlarmSound() {
        isAlarmActive = false;
        if (alarmPlayer != null) {
            try {
                alarmPlayer.stop();
                alarmPlayer.release();
                alarmPlayer = null;
            } catch (Exception e) {
                Log.e(TAG, "Error stopping alarm", e);
            }
        }
    }

    private void playRecoveryBeep() {
        try {
            // Using system notification sound for beep
            Uri notification = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION);
            MediaPlayer mp = MediaPlayer.create(this, notification);
            mp.start();
            mp.setOnCompletionListener(MediaPlayer::release);
        } catch (Exception e) {
            // Fallback beep logic if needed
        }
    }

    private void showAlarmNotification(String title, String message) {
        NotificationManager nm = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);

        Intent intent = new Intent(this, MainActivity.class);
        PendingIntent pi = PendingIntent.getActivity(this, 0, intent, PendingIntent.FLAG_IMMUTABLE);

        Intent stopIntent = new Intent(this, NotificationActionReceiver.class);
        stopIntent.setAction("STOP_ALARM");
        PendingIntent stopPi = PendingIntent.getBroadcast(this, 1, stopIntent, PendingIntent.FLAG_IMMUTABLE);

        NotificationCompat.Builder builder = new NotificationCompat.Builder(this, CHANNEL_ID_ALARM)
                .setSmallIcon(R.mipmap.ic_launcher)
                .setContentTitle(title)
                .setContentText(message)
                .setPriority(NotificationCompat.PRIORITY_MAX)
                .setCategory(NotificationCompat.CATEGORY_ALARM)
                .setAutoCancel(false)
                .setOngoing(true)
                .setFullScreenIntent(pi, true)
                .setContentIntent(pi)
                .addAction(android.R.drawable.ic_lock_silent_mode_off, "STOP ALARM", stopPi);

        nm.notify(ALARM_NOTIFICATION_ID, builder.build());
    }

    private void cancelAlarmNotification() {
        NotificationManager nm = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
        nm.cancel(ALARM_NOTIFICATION_ID);
    }

    private void showNotification(String title, String message) {
        NotificationManager nm = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
        NotificationCompat.Builder builder = new NotificationCompat.Builder(this, CHANNEL_ID_ALARM)
                .setSmallIcon(R.mipmap.ic_launcher)
                .setContentTitle(title)
                .setContentText(message)
                .setPriority(NotificationCompat.PRIORITY_HIGH)
                .setAutoCancel(true);
        nm.notify((int)System.currentTimeMillis(), builder.build());
    }

    private void createNotificationChannels() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationManager manager = getSystemService(NotificationManager.class);

            // 1. Alarm Channel (Loud + Vibrate)
            NotificationChannel alarmChannel = new NotificationChannel(
                    CHANNEL_ID_ALARM,
                    "Pond Alerts (Sounds & Vibrations)",
                    NotificationManager.IMPORTANCE_HIGH
            );
            alarmChannel.setDescription("Loud alerts for offline devices and power failures.");
            alarmChannel.enableVibration(true);
            alarmChannel.setVibrationPattern(new long[]{0, 1000, 500, 1000});
            alarmChannel.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
            alarmChannel.setSound(null, null); // Handled manually by MediaPlayer for better loop control
            manager.createNotificationChannel(alarmChannel);

            // 2. Service Status Channel (Silent + No Vibrate)
            NotificationChannel serviceChannel = new NotificationChannel(
                    CHANNEL_ID_SERVICE,
                    "Background Monitor Status",
                    NotificationManager.IMPORTANCE_LOW
            );
            serviceChannel.setDescription("Status indicator for background pond monitoring.");
            serviceChannel.enableVibration(false);
            serviceChannel.setSound(null, null);
            manager.createNotificationChannel(serviceChannel);
        }
    }

    private Notification getServiceNotification(String text) {
        Intent intent = new Intent(this, MainActivity.class);
        PendingIntent pi = PendingIntent.getActivity(this, 0, intent, PendingIntent.FLAG_IMMUTABLE);

        return new NotificationCompat.Builder(this, CHANNEL_ID_SERVICE)
                .setSmallIcon(R.mipmap.ic_launcher)
                .setContentTitle("PondIQ Monitor")
                .setContentText(text)
                .setPriority(NotificationCompat.PRIORITY_LOW)
                .setOngoing(true)
                .setVibrate(null) // Explicitly disable vibration for status updates
                .setSound(null)
                .setContentIntent(pi)
                .build();
    }

    private void updateServiceNotification(String text) {
        NotificationManager nm = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
        nm.notify(SERVICE_NOTIFICATION_ID, getServiceNotification(text));
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent != null && "STOP_ALARM_ACTION".equals(intent.getAction())) {
            stopAlarmSound();
        }
        return START_STICKY;
    }

    @Override
    public void onDestroy() {
        super.onDestroy();
        Log.d(TAG, "Service onDestroy");
        if (mAuth != null && mAuthListener != null) {
            mAuth.removeAuthStateListener(mAuthListener);
        }
        if (mQuery != null && pondsListener != null) {
            mQuery.removeEventListener(pondsListener);
        }
        if (pollHandler != null) {
            pollHandler.removeCallbacks(pollRunnable);
        }
        if (wakeLock != null && wakeLock.isHeld()) {
            wakeLock.release();
        }
        stopAlarmSound();
        
        // Try to restart service if it was killed
        Intent restartIntent = new Intent(getApplicationContext(), this.getClass());
        restartIntent.setPackage(getPackageName());
        startService(restartIntent);
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }
}
