import React, { useState, useEffect, useMemo } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { onValue, ref } from "firebase/database";
import { db } from "@/lib/firebase";
import { useAuth } from "@/contexts/AuthContext";
import AdminSidebar from "@/components/admin/AdminSidebar";
import AdminNavbar from "@/components/admin/AdminNavbar";
import AdminPondCard from "@/components/admin/AdminPondCard";
import UsersSection from "./UsersSection";
import LogsSection from "./LogsSection";
import SubscriptionSection from "./SubscriptionSection";
import { Search, Filter, Wifi, WifiOff } from "lucide-react";

interface PondData {
  pondName?: string;
  location?: string;
  ownerUID?: string;
  deviceIP?: string;
  wifiStatus?: boolean;
  online?: boolean;
  devices?: {
    power?: {
      state?: boolean;
      status?: string;
    };
    light?: boolean;
  };
  validity?: {
    startDate?: number;
    validDays?: number;
    expiryDate?: number;
  };
  eventLogs?: Record<string, {
    message?: string;
    timestamp?: number;
  }>;
}

interface PondsData {
  [pondId: string]: PondData;
}

type ActivePage = "dashboard" | "users" | "logs" | "subscription";

const AdminLayout = () => {
  const { user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [ponds, setPonds] = useState<PondsData>({});
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [filter, setFilter] = useState<"all" | "online" | "offline">("all");
  const [activePage, setActivePage] = useState<ActivePage>("dashboard");

  // Sync active page with URL path
  useEffect(() => {
    const path = location.pathname;
    if (path === "/admin/dashboard" || path === "/admin") {
      setActivePage("dashboard");
    } else if (path === "/admin/users") {
      setActivePage("users");
    } else if (path === "/admin/logs") {
      setActivePage("logs");
    } else if (path === "/admin/subscription") {
      setActivePage("subscription");
    }
  }, [location.pathname]);

  // Fetch ponds from Firebase
  useEffect(() => {
    const pondsRef = ref(db, "ponds");
    const unsubscribe = onValue(pondsRef, (snapshot) => {
      const data = snapshot.val() || {};
      setPonds(data);
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  // Handle navigation - keep sidebar, change content
  const handleNavigate = (page: ActivePage) => {
    setActivePage(page);
    const paths: Record<ActivePage, string> = {
      dashboard: "/admin/dashboard",
      users: "/admin/users",
      logs: "/admin/logs",
      subscription: "/admin/subscription",
    };
    navigate(paths[page]);
  };

  // Process and filter ponds
  const processedPonds = useMemo(() => {
    let pondArray = Object.entries(ponds).map(([id, data]) => ({
      id,
      ...data,
    }));

    // Filter by online/offline status
    if (filter === "online") {
      pondArray = pondArray.filter((p) => p.online === true);
    } else if (filter === "offline") {
      pondArray = pondArray.filter((p) => p.online !== true);
    }

    // Filter by search query
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      pondArray = pondArray.filter(
        (p) =>
          p.pondName?.toLowerCase().includes(query) ||
          p.id.toLowerCase().includes(query) ||
          p.location?.toLowerCase().includes(query) ||
          p.ownerUID?.toLowerCase().includes(query)
      );
    }

    // Sort: Online first, then offline
    pondArray.sort((a, b) => {
      if (a.online === true && b.online !== true) return -1;
      if (a.online !== true && b.online === true) return 1;
      return 0;
    });

    return pondArray;
  }, [ponds, searchQuery, filter]);

  // Summary stats
  const stats = useMemo(() => {
    const allPonds = Object.values(ponds);
    const onlineCount = allPonds.filter((p) => p.online === true).length;
    const offlineCount = allPonds.length - onlineCount;
    return {
      total: allPonds.length,
      online: onlineCount,
      offline: offlineCount,
    };
  }, [ponds]);

  // Get page title
  const getPageTitle = () => {
    switch (activePage) {
      case "dashboard": return "Dashboard";
      case "users": return "Users";
      case "logs": return "Logs";
      case "subscription": return "Subscription Management";
      default: return "Dashboard";
    }
  };

  // Render content based on active page
  const renderContent = () => {
    switch (activePage) {
      case "users":
        return <UsersSection inLayout={true} />;
      case "logs":
        return <LogsSection inLayout={true} />;
      case "subscription":
        return <SubscriptionSection inLayout={true} />;
      case "dashboard":
      default:
        return (
          <main className="flex-1 p-4 space-y-4 overflow-auto">
            {/* Summary Cards */}
            <div className="grid grid-cols-3 gap-3">
              <div className="glass-card p-3 text-center">
                <p className="text-2xl font-black text-foreground">{stats.total}</p>
                <p className="text-[10px] text-muted-foreground font-bold uppercase tracking-wider">Total Ponds</p>
              </div>
              <div className="glass-card p-3 text-center border-success/30">
                <p className="text-2xl font-black text-success">{stats.online}</p>
                <p className="text-[10px] text-muted-foreground font-bold uppercase tracking-wider">Online</p>
              </div>
              <div className="glass-card p-3 text-center border-destructive/30">
                <p className="text-2xl font-black text-destructive">{stats.offline}</p>
                <p className="text-[10px] text-muted-foreground font-bold uppercase tracking-wider">Offline</p>
              </div>
            </div>

            {/* Search and Filter */}
            <div className="space-y-3">
              {/* Search */}
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={18} />
                <input
                  type="text"
                  placeholder="Search by pond name, ID, location, or owner..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pond-input pl-10"
                />
              </div>

              {/* Filter buttons */}
              <div className="flex gap-2">
                <button
                  onClick={() => setFilter("all")}
                  className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                    filter === "all"
                      ? "bg-primary text-primary-foreground"
                      : "bg-muted text-muted-foreground hover:bg-muted/80"
                  }`}
                >
                  <Filter size={14} />
                  All ({stats.total})
                </button>
                <button
                  onClick={() => setFilter("online")}
                  className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                    filter === "online"
                      ? "bg-success text-success-foreground"
                      : "bg-muted text-muted-foreground hover:bg-muted/80"
                  }`}
                >
                  <Wifi size={14} />
                  Online ({stats.online})
                </button>
                <button
                  onClick={() => setFilter("offline")}
                  className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                    filter === "offline"
                      ? "bg-destructive text-destructive-foreground"
                      : "bg-muted text-muted-foreground hover:bg-muted/80"
                  }`}
                >
                  <WifiOff size={14} />
                  Offline ({stats.offline})
                </button>
              </div>
            </div>

            {/* Subscription Management Quick Access */}
            <div className="glass-card p-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-bold text-foreground text-lg mb-1">Subscription Management</h3>
                  <p className="text-sm text-muted-foreground">
                    Manage subscription status for all ponds. Set start date and validity days.
                  </p>
                </div>
                <button
                  onClick={() => handleNavigate("subscription")}
                  className="bg-primary text-primary-foreground px-4 py-2 rounded-xl font-bold text-sm hover:bg-primary/90 transition-colors flex items-center gap-2"
                >
                  Manage
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M5 12h14" />
                    <path d="m12 5 7 7-7 7" />
                  </svg>
                </button>
              </div>
            </div>

            {/* Pond Cards Grid */}
            {loading ? (
              <div className="flex items-center justify-center py-12">
                <div className="text-center space-y-4">
                  <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto" />
                  <p className="text-muted-foreground text-sm">Loading ponds...</p>
                </div>
              </div>
            ) : processedPonds.length === 0 ? (
              <div className="glass-card p-8 text-center">
                <p className="text-muted-foreground">
                  {searchQuery || filter !== "all"
                    ? "No ponds match your search criteria."
                    : "No ponds found in the system."}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {processedPonds.map((pond) => (
                  <AdminPondCard key={pond.id} pondId={pond.id} pondData={pond} />
                ))}
              </div>
            )}
          </main>
        );
    }
  };

  return (
    <div className="flex h-screen bg-background overflow-hidden">
      {/* Sidebar - Fixed, never scrolls */}
      <div className="shrink-0">
        <AdminSidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      </div>

      {/* Main content area - Scrollable */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Navbar - Fixed at top */}
        <div className="shrink-0">
          <AdminNavbar
            title={getPageTitle()}
            adminEmail={user?.email || ""}
            onMenuClick={() => setSidebarOpen(true)}
          />
        </div>

        {/* Dynamic content - Scrollable area */}
        <div className="flex-1 overflow-auto p-4">
          {renderContent()}
        </div>
      </div>
    </div>
  );
};

export default AdminLayout;
