// Firebase Cloud Messaging Service Worker for background push notifications
// This runs even when the app is closed

importScripts('https://www.gstatic.com/firebasejs/10.12.0/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.12.0/firebase-messaging-compat.js');

firebase.initializeApp({
  apiKey: "AIzaSyAPqYXxU_3AhpEIDCQBtK1Om_48ViwMROs",
  authDomain: "iot-aquaculture-monitoring.firebaseapp.com",
  databaseURL: "https://iot-aquaculture-monitoring-default-rtdb.firebaseio.com",
  projectId: "iot-aquaculture-monitoring",
  storageBucket: "iot-aquaculture-monitoring.firebasestorage.app",
  messagingSenderId: "351930959006",
  appId: "1:351930959006:web:f7621fedd09ecd981da78f",
});

const messaging = firebase.messaging();

// Handle background messages (when app is closed/minimized)
messaging.onBackgroundMessage((payload) => {
  console.log('[FCM SW] Background message received:', payload);
  
  const title = payload.notification?.title || '🚨 PondIQ Alert';
  const options = {
    body: payload.notification?.body || 'You have a new alert',
    vibrate: [200, 100, 200, 100, 200],
    requireInteraction: true,
    tag: payload.data?.type || 'pondiq-alert',
    data: payload.data,
    actions: [
      { action: 'open', title: 'Open App' },
      { action: 'dismiss', title: 'Dismiss' }
    ]
  };

  self.registration.showNotification(title, options);
});

// Handle notification click
self.addEventListener('notificationclick', function(event) {
  event.notification.close();
  event.waitUntil(
    clients.openWindow('/')
  );
});