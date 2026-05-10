import { useState, useEffect, useMemo } from "react";
import { onValue, ref } from "firebase/database";
import { db } from "@/lib/firebase";
import { useAuth } from "@/contexts/AuthContext";
import AdminNavbar from "@/components/admin/AdminNavbar";
import { Search, User, Phone, MapPin, Activity, Users } from "lucide-react";

interface UserData {
  name?: string;
  email?: string;
  phone?: string;
  contact?: string;
  location?: string;
  ponds?: string[];
  createdAt?: number;
}

interface UsersData {
  [uid: string]: UserData;
}

interface UsersSectionProps {
  inLayout?: boolean;
}

const UsersSection: React.FC<UsersSectionProps> = ({ inLayout = false }) => {
  const { user } = useAuth();
  const [users, setUsers] = useState<UsersData>({});
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");

  // Fetch users from Firebase
  useEffect(() => {
    const usersRef = ref(db, "users");
    const unsubscribe = onValue(usersRef, (snapshot) => {
      const data = snapshot.val() || {};
      setUsers(data);
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  // Process and filter users
  const processedUsers = useMemo(() => {
    let userArray = Object.entries(users).map(([uid, data]) => ({
      uid,
      ...data,
    }));

    // Filter by search query
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      userArray = userArray.filter(
        (u) =>
          u.name?.toLowerCase().includes(query) ||
          u.email?.toLowerCase().includes(query) ||
          u.phone?.toLowerCase().includes(query) ||
          u.contact?.toLowerCase().includes(query) ||
          u.uid.toLowerCase().includes(query) ||
          u.location?.toLowerCase().includes(query)
      );
    }

    // Sort by name
    userArray.sort((a, b) => {
      const nameA = a.name || a.uid;
      const nameB = b.name || b.uid;
      return nameA.localeCompare(nameB);
    });

    return userArray;
  }, [users, searchQuery]);

  // Get pond count for a user
  const getPondCount = (uid: string) => {
    const userData = users[uid];
    if (userData?.ponds) {
      return Array.isArray(userData.ponds) ? userData.ponds.length : Object.keys(userData.ponds).length;
    }
    return 0;
  };

  // Render content
  const renderContent = () => (
    <>
      {/* Header with stats */}
      <div className="glass-card p-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
            <Users className="text-primary" size={20} />
          </div>
          <div>
            <p className="text-2xl font-black text-foreground">{Object.keys(users).length}</p>
            <p className="text-xs text-muted-foreground font-bold">Total Users</p>
          </div>
        </div>
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={18} />
        <input
          type="text"
          placeholder="Search by name, email, phone, UID, or location..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="pond-input pl-10"
        />
      </div>

      {/* Users List */}
      {loading ? (
        <div className="flex items-center justify-center py-12">
          <div className="text-center space-y-4">
            <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto" />
            <p className="text-muted-foreground text-sm">Loading users...</p>
          </div>
        </div>
      ) : processedUsers.length === 0 ? (
        <div className="glass-card p-8 text-center">
          <p className="text-muted-foreground">
            {searchQuery ? "No users match your search criteria." : "No users found in the system."}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {processedUsers.map((userData) => (
            <div
              key={userData.uid}
              className="glass-card p-4 transition-all duration-300 hover:scale-[1.01]"
            >
              <div className="flex items-start gap-4">
                {/* Avatar */}
                <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-primary to-accent flex items-center justify-center shrink-0">
                  <User className="text-white" size={20} />
                </div>

                {/* Info */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1 min-w-0">
                      <h3 className="font-bold text-foreground truncate">
                        {userData.name || "Unnamed User"}
                      </h3>
                      <p className="text-xs text-muted-foreground font-mono truncate">
                        {userData.uid}
                      </p>
                    </div>
                    
                    {/* Pond count badge */}
                    <div className="shrink-0">
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-primary/10 text-primary text-xs font-bold">
                        <Activity size={12} />
                        {getPondCount(userData.uid)} pond{getPondCount(userData.uid) !== 1 ? "s" : ""}
                      </span>
                    </div>
                  </div>

                  {/* Details */}
                  <div className="flex flex-wrap gap-3 mt-3">
                    {userData.email && (
                      <p className="text-xs text-muted-foreground flex items-center gap-1">
                        <User size={12} />
                        {userData.email}
                      </p>
                    )}
                    {(userData.phone || userData.contact) && (
                      <p className="text-xs text-muted-foreground flex items-center gap-1">
                        <Phone size={12} />
                        {userData.phone || userData.contact}
                      </p>
                    )}
                    {userData.location && (
                      <p className="text-xs text-muted-foreground flex items-center gap-1">
                        <MapPin size={12} />
                        {userData.location}
                      </p>
                    )}
                  </div>

                  {/* Linked ponds */}
                  {userData.ponds && (
                    <div className="mt-3 pt-3 border-t border-border/30">
                      <p className="text-[10px] text-muted-foreground font-bold uppercase tracking-wider mb-2">
                        Linked Ponds
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {Array.isArray(userData.ponds)
                          ? userData.ponds.slice(0, 5).map((pondId) => (
                              <span
                                key={pondId}
                                className="px-2 py-0.5 rounded-lg bg-muted text-[10px] text-muted-foreground font-mono"
                              >
                                {pondId.slice(0, 20)}...
                              </span>
                            ))
                          : Object.keys(userData.ponds).slice(0, 5).map((pondId) => (
                              <span
                                key={pondId}
                                className="px-2 py-0.5 rounded-lg bg-muted text-[10px] text-muted-foreground font-mono"
                              >
                                {pondId.slice(0, 20)}...
                              </span>
                            ))}
                        {getPondCount(userData.uid) > 5 && (
                          <span className="px-2 py-0.5 rounded-lg bg-primary/10 text-primary text-[10px] font-bold">
                            +{getPondCount(userData.uid) - 5} more
                          </span>
                        )}
                      </div>
                    </div>
                  )}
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
          title="Users"
          adminEmail={user?.email || ""}
          onMenuClick={() => {}}
        />

        {/* Content */}
        {renderContent()}
      </div>
    </div>
  );
};

export default UsersSection;