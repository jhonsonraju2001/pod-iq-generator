import { useState, useEffect, useMemo } from "react";
import { onValue, ref } from "firebase/database";
import { db } from "@/lib/firebase";
import { useAuth } from "@/contexts/AuthContext";
import AdminNavbar from "@/components/admin/AdminNavbar";
import { Search, FileText, Clock, AlertCircle, CheckCircle, Info, Wifi, Zap } from "lucide-react";

interface EventLog {
  message?: string;
  timestamp?: number;
  type?: string;
  severity?: string;
}

interface EventLogsData {
  [logId: string]: EventLog;
}

interface PondLogEntry extends EventLog {
  id: string;
}

interface PondLogs {
  pondId: string;
  pondName?: string;
  logs: PondLogEntry[];
}

interface LogsSectionProps {
  inLayout?: boolean;
}

const LogsSection: React.FC<LogsSectionProps> = ({ inLayout = false }) => {
  const { user } = useAuth();
  const [pondLogs, setPondLogs] = useState<PondLogs[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedPond, setSelectedPond] = useState<string>("all");

  // Fetch event logs from all ponds
  useEffect(() => {
    const pondsRef = ref(db, "ponds");
    const unsubscribe = onValue(pondsRef, (snapshot) => {
      const pondsData = snapshot.val() || {};
      const logs: PondLogs[] = [];

      Object.entries(pondsData).forEach(([pondId, pondData]: [string, any]) => {
        const eventLogs = pondData.eventLogs || {};
        const formattedLogs = Object.entries(eventLogs).map(([logId, logData]: [string, any]) => ({
          id: logId,
          ...logData,
        }));

        if (formattedLogs.length > 0) {
          logs.push({
            pondId,
            pondName: pondData.pondName,
            logs: formattedLogs,
          });
        }
      });

      setPondLogs(logs);
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  // Flatten and sort all logs
  const allLogs = useMemo(() => {
    let logs: Array<{
      pondId: string;
      pondName?: string;
      logId: string;
      message?: string;
      timestamp?: number;
      type?: string;
      severity?: string;
    }> = [];

    pondLogs.forEach((pond) => {
      pond.logs.forEach((log) => {
        logs.push({
          pondId: pond.pondId,
          pondName: pond.pondName,
          logId: log.id,
          ...log,
        });
      });
    });

    // Filter by pond
    if (selectedPond !== "all") {
      logs = logs.filter((l) => l.pondId === selectedPond);
    }

    // Filter by search query
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      logs = logs.filter(
        (l) =>
          l.message?.toLowerCase().includes(query) ||
          l.pondName?.toLowerCase().includes(query) ||
          l.pondId.toLowerCase().includes(query) ||
          l.type?.toLowerCase().includes(query)
      );
    }

    // Sort by timestamp (newest first)
    logs.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));

    return logs;
  }, [pondLogs, selectedPond, searchQuery]);

  // Format timestamp
  const formatTimestamp = (timestamp?: number) => {
    if (!timestamp) return "Unknown";
    const date = new Date(timestamp);
    return date.toLocaleString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
  };

  // Get icon based on log type
  const getLogIcon = (type?: string) => {
    switch (type?.toLowerCase()) {
      case "power":
      case "aerator":
        return <Zap size={16} className="text-warning" />;
      case "wifi":
      case "connection":
        return <Wifi size={16} className="text-primary" />;
      case "error":
      case "alert":
        return <AlertCircle size={16} className="text-destructive" />;
      case "success":
        return <CheckCircle size={16} className="text-success" />;
      default:
        return <Info size={16} className="text-muted-foreground" />;
    }
  };

  // Unique ponds for filter
  const uniquePonds = useMemo(() => {
    const ponds = new Map<string, string>();
    pondLogs.forEach((pond) => {
      ponds.set(pond.pondId, pond.pondName || pond.pondId);
    });
    return Array.from(ponds.entries());
  }, [pondLogs]);

  // Render content
  const renderContent = () => (
    <>
      {/* Header with stats */}
      <div className="glass-card p-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
            <FileText className="text-primary" size={20} />
          </div>
          <div>
            <p className="text-2xl font-black text-foreground">{allLogs.length}</p>
            <p className="text-xs text-muted-foreground font-bold">Total Events</p>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="space-y-3">
        {/* Search */}
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={18} />
          <input
            type="text"
            placeholder="Search logs by message, pond, or type..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pond-input pl-10"
          />
        </div>

        {/* Pond filter */}
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setSelectedPond("all")}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
              selectedPond === "all"
                ? "bg-primary text-primary-foreground"
                : "bg-muted text-muted-foreground hover:bg-muted/80"
            }`}
          >
            All Ponds
          </button>
          {uniquePonds.map(([pondId, pondName]) => (
            <button
              key={pondId}
              onClick={() => setSelectedPond(pondId)}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all truncate max-w-[150px] ${
                selectedPond === pondId
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted text-muted-foreground hover:bg-muted/80"
              }`}
            >
              {pondName?.slice(0, 15) || pondId.slice(0, 15)}
            </button>
          ))}
        </div>
      </div>

      {/* Logs List */}
      {loading ? (
        <div className="flex items-center justify-center py-12">
          <div className="text-center space-y-4">
            <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto" />
            <p className="text-muted-foreground text-sm">Loading logs...</p>
          </div>
        </div>
      ) : allLogs.length === 0 ? (
        <div className="glass-card p-8 text-center">
          <p className="text-muted-foreground">
            {searchQuery || selectedPond !== "all"
              ? "No logs match your search criteria."
              : "No event logs found in the system."}
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {allLogs.map((log) => (
            <div
              key={`${log.pondId}-${log.logId}`}
              className="glass-card p-3 transition-all duration-300 hover:bg-muted/30"
            >
              <div className="flex items-start gap-3">
                {/* Icon */}
                <div className="w-8 h-8 rounded-lg bg-muted flex items-center justify-center shrink-0">
                  {getLogIcon(log.type)}
                </div>

                {/* Content */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm text-foreground break-words">
                      {log.message || "No message"}
                    </p>
                    <span className="shrink-0">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-muted text-[10px] text-muted-foreground font-mono">
                        <Clock size={10} />
                        {formatTimestamp(log.timestamp)}
                      </span>
                    </span>
                  </div>

                  {/* Meta info */}
                  <div className="flex items-center gap-2 mt-2 flex-wrap">
                    <span className="px-2 py-0.5 rounded-lg bg-primary/10 text-primary text-[10px] font-bold">
                      {log.pondName || log.pondId}
                    </span>
                    {log.type && (
                      <span className="px-2 py-0.5 rounded-lg bg-muted text-[10px] text-muted-foreground uppercase">
                        {log.type}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </>
  );

  // If in layout mode, just render content in a main tag
  if (inLayout) {
    return (
      <main className="flex-1 p-4 space-y-4 overflow-auto">
        {renderContent()}
      </main>
    );
  }

  // Standalone mode (for backward compatibility)
  return (
    <div className="flex min-h-screen bg-background">
      {/* Main content */}
      <div className="flex-1 flex flex-col lg:ml-0 transition-all duration-300">
        {/* Navbar */}
        <AdminNavbar
          title="Event Logs"
          adminEmail={user?.email || ""}
          onMenuClick={() => {}}
        />

        {/* Content */}
        {renderContent()}
      </div>
    </div>
  );
};

export default LogsSection;