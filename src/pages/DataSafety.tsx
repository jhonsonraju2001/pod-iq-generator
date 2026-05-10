import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, Database, Share2, Lock, Trash2 } from "lucide-react";

const DataSafety = () => {
  const navigate = useNavigate();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  const sections = [
    {
      title: "Data Collected",
      icon: <Database size={24} className="text-blue-500" />,
      bg: "bg-blue-500/10",
      items: [
        "Email address (for account & authentication)",
        "Display name (optional)",
        "Pond name & location (user-provided)",
        "Device telemetry: lastSeen, WiFi RSSI, on/off state",
        "Device event logs (power on/off, schedule events)",
        "FCM token (for push notifications)"
      ]
    },
    {
      title: "Data Shared",
      icon: <Share2 size={24} className="text-cyan-500" />,
      bg: "bg-cyan-500/10",
      items: [
        "We do NOT sell or share data with third parties for advertising",
        "Data is processed by Google Firebase (auth, database, FCM) as our backend provider",
        "Pond data is only shared with users you explicitly transfer ownership to"
      ]
    },
    {
      title: "Security Practices",
      icon: <Lock size={24} className="text-emerald-500" />,
      bg: "bg-emerald-500/10",
      items: [
        "All data encrypted in transit (HTTPS/TLS)",
        "Firebase Authentication for secure login",
        "Firebase Security Rules — users access only their own ponds",
        "No passwords stored by the app — managed by Firebase Auth"
      ]
    },
    {
      title: "Data Deletion",
      icon: <Trash2 size={24} className="text-rose-500" />,
      bg: "bg-rose-500/10",
      items: [
        "Request account & data deletion: pondiq08032026@gmail.com",
        "Deletion processed within 30 days",
        "Pond data is removed from Firebase Realtime Database upon request"
      ]
    }
  ];

  return (
    <div className="min-h-screen bg-background pb-8">
      <div className="glass-header px-5 pt-12 pb-8 rounded-b-[2.5rem]">
        <div className="relative z-10 flex items-center gap-3 max-w-[480px] mx-auto">
          <button onClick={() => navigate(-1)} className="w-10 h-10 rounded-2xl bg-primary-foreground/15 backdrop-blur-sm flex items-center justify-center active:scale-90 transition-transform">
            <ArrowLeft size={20} className="text-primary-foreground" />
          </button>
          <h1 className="text-xl font-extrabold text-primary-foreground">Data Safety</h1>
        </div>
      </div>

      <div className="px-5 -mt-5 max-w-[480px] mx-auto space-y-4 relative z-10">
        {sections.map((section, index) => (
          <div key={index} className="glass-card p-5 animate-fade-in-up" style={{ animationDelay: `${index * 0.1}s` }}>
            <div className="flex items-center gap-3 mb-4">
              <div className={`w-10 h-10 rounded-2xl ${section.bg} flex items-center justify-center`}>
                {section.icon}
              </div>
              <h2 className="text-base font-extrabold text-foreground">{section.title}</h2>
            </div>
            <ul className="space-y-2">
              {section.items.map((item, i) => (
                <li key={i} className="flex items-start gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-primary mt-2 shrink-0" />
                  <span className="text-[13px] text-muted-foreground leading-relaxed">{item}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
};

export default DataSafety;
