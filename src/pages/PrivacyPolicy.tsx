import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, Shield } from "lucide-react";

const PrivacyPolicy = () => {
  const navigate = useNavigate();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  return (
    <div className="min-h-screen bg-background pb-8">
      <div className="glass-header px-5 pt-12 pb-8 rounded-b-[2.5rem]">
        <div className="relative z-10 flex items-center gap-3 max-w-[480px] mx-auto">
          <button onClick={() => navigate(-1)} className="w-10 h-10 rounded-2xl bg-primary-foreground/15 backdrop-blur-sm flex items-center justify-center active:scale-90 transition-transform">
            <ArrowLeft size={20} className="text-primary-foreground" />
          </button>
          <h1 className="text-xl font-extrabold text-primary-foreground">Privacy Policy</h1>
        </div>
      </div>

      <div className="px-5 -mt-5 max-w-[480px] mx-auto relative z-10">
        <div className="glass-card-elevated p-6 space-y-6">
          <div className="flex items-start gap-4 mb-2">
            <div className="w-12 h-12 rounded-2xl bg-primary/10 flex items-center justify-center shrink-0">
              <Shield size={24} className="text-primary" />
            </div>
            <div>
              <h2 className="text-lg font-extrabold text-foreground">PondIQ Privacy Policy</h2>
              <p className="text-xs text-muted-foreground mt-0.5">Last updated: May 10, 2026</p>
            </div>
          </div>

          <div className="prose prose-sm dark:prose-invert max-w-none text-foreground/80 space-y-5">
            <section>
              <h3 className="font-bold text-foreground text-sm mb-2">1. Introduction</h3>
              <p className="text-[13px] leading-relaxed">
                PondIQ ("we", "our", "us") provides an IoT-based aquaculture monitoring service that lets users remotely monitor and control pond equipment (aerators, lights, motors) via ESP32 devices. This Privacy Policy explains what information we collect, how we use it, and your rights.
              </p>
            </section>

            <section>
              <h3 className="font-bold text-foreground text-sm mb-2">2. Information We Collect</h3>
              <ul className="text-[13px] space-y-2 list-disc pl-4 text-foreground/80 marker:text-primary">
                <li><strong>Account Information:</strong> Email address, display name, and authentication credentials (handled by Firebase Authentication).</li>
                <li><strong>Device & Pond Data:</strong> Pond name, location (optional), device IP, device on/off state, schedules, heartbeat timestamps, WiFi RSSI, and event logs.</li>
                <li><strong>Notifications:</strong> Firebase Cloud Messaging (FCM) tokens used to deliver push alerts (offline, power failure, danger).</li>
                <li><strong>Usage Data:</strong> App interactions and event logs stored in Firebase Realtime Database for the purpose of providing the service.</li>
              </ul>
            </section>

            <section>
              <h3 className="font-bold text-foreground text-sm mb-2">3. How We Use Your Information</h3>
              <ul className="text-[13px] space-y-1.5 list-disc pl-4 text-foreground/80 marker:text-primary">
                <li>To authenticate users and secure your account</li>
                <li>To control and monitor your IoT pond devices in real-time</li>
                <li>To deliver critical push notifications (device offline, power failure, danger alerts)</li>
                <li>To display device history, analytics, and event logs</li>
                <li>To maintain service stability, prevent abuse, and improve features</li>
              </ul>
            </section>

            <section>
              <h3 className="font-bold text-foreground text-sm mb-2">4. Data Sharing</h3>
              <p className="text-[13px] mb-2">We do <strong>not</strong> sell your personal data. Data is only shared with:</p>
              <ul className="text-[13px] space-y-1.5 list-disc pl-4 text-foreground/80 marker:text-primary">
                <li><strong>Google Firebase</strong> (authentication, database, cloud messaging) — required to operate the service.</li>
                <li><strong>Pond owners you transfer ownership to</strong> — only when you explicitly initiate a transfer.</li>
                <li><strong>Law enforcement</strong> — only if required by valid legal process.</li>
              </ul>
            </section>

            <section>
              <h3 className="font-bold text-foreground text-sm mb-2">5. Data Security</h3>
              <p className="text-[13px] leading-relaxed">
                All data is transmitted over HTTPS/TLS. Authentication is handled by Firebase Authentication. Database access is restricted by Firebase Security Rules ensuring users can only access their own ponds.
              </p>
            </section>

            <section>
              <h3 className="font-bold text-foreground text-sm mb-2">6. Data Retention & Deletion</h3>
              <p className="text-[13px] leading-relaxed">
                Account and pond data is retained while your account is active. You may request deletion of your account and all associated data by contacting <a href="mailto:pondiq08032026@gmail.com" className="text-primary hover:underline font-medium">pondiq08032026@gmail.com</a>. We will process deletion within 30 days.
              </p>
            </section>

            <section>
              <h3 className="font-bold text-foreground text-sm mb-2">7. Permissions</h3>
              <ul className="text-[13px] space-y-1.5 list-disc pl-4 text-foreground/80 marker:text-primary">
                <li><strong>INTERNET & NETWORK_STATE:</strong> To communicate with Firebase and your IoT devices.</li>
                <li><strong>POST_NOTIFICATIONS:</strong> To deliver real-time push alerts about your ponds.</li>
                <li><strong>VIBRATE & WAKE_LOCK:</strong> To properly notify you for critical danger alerts and wake the device screen if necessary.</li>
                <li><strong>FOREGROUND_SERVICE:</strong> To keep background connection active for offline monitoring.</li>
                <li><strong>SCHEDULE_EXACT_ALARM:</strong> To reliably trigger alarms and tasks when the app is in the background.</li>
                <li><strong>USE_FULL_SCREEN_INTENT:</strong> To show urgent alerts even when the device is locked.</li>
                <li><strong>RECEIVE_BOOT_COMPLETED:</strong> To automatically restore background monitoring after device restarts.</li>
              </ul>
            </section>

            <section>
              <h3 className="font-bold text-foreground text-sm mb-2">8. Children's Privacy</h3>
              <p className="text-[13px] leading-relaxed">
                PondIQ is not directed at children under 13. We do not knowingly collect data from children.
              </p>
            </section>

            <section>
              <h3 className="font-bold text-foreground text-sm mb-2">9. Changes to This Policy</h3>
              <p className="text-[13px] leading-relaxed">
                We may update this policy from time to time. Material changes will be communicated via in-app notice or email.
              </p>
            </section>

            <section>
              <h3 className="font-bold text-foreground text-sm mb-3">10. Contact Us</h3>
              <div className="bg-primary/5 rounded-xl p-4 border border-primary/10">
                <p className="text-[13px] mb-1">Email: <a href="mailto:pondiq08032026@gmail.com" className="text-primary hover:underline font-medium">pondiq08032026@gmail.com</a></p>
                <p className="text-[13px]">Phone: +91 9550504544 / +91 9908671139</p>
              </div>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
};

export default PrivacyPolicy;
