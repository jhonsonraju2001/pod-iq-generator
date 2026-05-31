import { useEffect } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider, useAuth } from "@/contexts/AuthContext";
import { PondMonitorProvider } from "@/contexts/PondMonitorContext";
import ProtectedRoute from "@/components/ProtectedRoute";
import ProtectedAdminRoute from "@/components/admin/ProtectedAdminRoute";
import { initTheme } from "@/lib/theme";
import { ensureAdminSetup } from "@/lib/adminSetup";
import { initFCM, saveFCMToken } from "@/lib/fcm";
import { registerOneSignal, promptForNativeNotifications, isGoNative } from "@/lib/onesignal";
import { cleanupOldNotifications } from "@/lib/notificationCleanup";
import { initAudioUnlock } from "@/lib/audioAlerts";
import { initNativeNotifications, createNotificationChannels, isNativeApp } from "@/lib/nativeNotifications";
import ForegroundAlertBanner from "@/components/ForegroundAlertBanner";
import { Toaster } from "@/components/ui/sonner";
import Login from "@/pages/Login";
import Register from "@/pages/Register";
import Home from "@/pages/Home";
import AddDevice from "@/pages/AddDevice";
import PondControl from "@/pages/PondControl";
import SenderHub from "@/pages/SenderHub";
import ReceiverDashboard from "@/pages/ReceiverDashboard";
import AddReceiver from "@/pages/AddReceiver";
import IoTControlRoom from "@/pages/IoTControlRoom";
import SettingsPage from "@/pages/SettingsPage";
import NotificationsPage from "@/pages/NotificationsPage";
import ContactUs from "@/pages/ContactUs";
import PrivacyPolicy from "@/pages/PrivacyPolicy";
import DataSafety from "@/pages/DataSafety";
import NotFound from "@/pages/NotFound";
import AdminLogin from "@/pages/admin/AdminLogin";
import AdminLayout from "@/pages/admin/AdminLayout";

const PushNotificationManager = () => {
  const { user } = useAuth();

  useEffect(() => {
    if (!user) return;

    const isNative = isNativeApp();
    const isMedian = isGoNative();

    // --- NATIVE APP (Capacitor Android/iOS) ---
    if (isNative) {
      createNotificationChannels();
      initNativeNotifications(user.uid);
      return; // Capacitor handles everything, skip web push
    }

    // --- MEDIAN / GONATIVE WRAPPER ---
    if (isMedian) {
      const setupOneSignal = async () => {
        await registerOneSignal(user.uid);
        promptForNativeNotifications();
      };
      setupOneSignal();
      return;
    }

    // --- WEB BROWSER / PWA ---
    const setupOneSignal = async () => {
      await registerOneSignal(user.uid);
      promptForNativeNotifications();
    };

    const setupFCM = async () => {
      try {
        const token = await initFCM();
        if (token) await saveFCMToken(user.uid, token);
      } catch (e) {
        console.warn("[FCM] fallback init failed:", e);
      }
      await cleanupOldNotifications(user.uid);
    };

    setupOneSignal();
    setupFCM();
  }, [user]);

  return null;
};

const App = () => {
  useEffect(() => {
    initTheme();
    ensureAdminSetup();
    initAudioUnlock(); // primes AudioContext on first user gesture so siren can play
  }, []);

  return (
    <AuthProvider>
      <PondMonitorProvider>
        <PushNotificationManager />
        <ForegroundAlertBanner />
        <Toaster />
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<Navigate to="/home" replace />} />
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/home" element={<ProtectedRoute><Home /></ProtectedRoute>} />
            <Route path="/sender-hub" element={<ProtectedRoute><SenderHub /></ProtectedRoute>} />
            <Route path="/sender/:senderId" element={<ProtectedRoute><ReceiverDashboard /></ProtectedRoute>} />
            <Route path="/add-receiver/:senderId" element={<ProtectedRoute><AddReceiver /></ProtectedRoute>} />
            <Route path="/add-device" element={<ProtectedRoute><AddDevice /></ProtectedRoute>} />
            <Route path="/pond/:pondId" element={<ProtectedRoute><PondControl /></ProtectedRoute>} />
            <Route path="/dashboard" element={<ProtectedRoute><IoTControlRoom /></ProtectedRoute>} />
            <Route path="/settings" element={<ProtectedRoute><SettingsPage /></ProtectedRoute>} />
            <Route path="/privacy" element={<ProtectedRoute><PrivacyPolicy /></ProtectedRoute>} />
            <Route path="/data-safety" element={<ProtectedRoute><DataSafety /></ProtectedRoute>} />
            <Route path="/notifications" element={<ProtectedRoute><NotificationsPage /></ProtectedRoute>} />
            <Route path="/contact" element={<ProtectedRoute><ContactUs /></ProtectedRoute>} />
            <Route path="/admin/login" element={<AdminLogin />} />
            <Route path="/admin/*" element={<ProtectedAdminRoute><AdminLayout /></ProtectedAdminRoute>} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </BrowserRouter>
      </PondMonitorProvider>
    </AuthProvider>
  );
};

export default App;
