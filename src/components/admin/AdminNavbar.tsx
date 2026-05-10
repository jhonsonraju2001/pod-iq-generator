import { Menu, Shield, User } from "lucide-react";

interface AdminNavbarProps {
  title: string;
  adminEmail: string;
  onMenuClick: () => void;
}

const AdminNavbar: React.FC<AdminNavbarProps> = ({ title, adminEmail, onMenuClick }) => {
  return (
    <header className="sticky top-0 z-30 bg-card/80 backdrop-blur-xl border-b border-border/50 px-4 py-3">
      <div className="flex items-center justify-between">
        {/* Menu button (mobile) */}
        <button
          onClick={onMenuClick}
          className="lg:hidden p-2 rounded-xl hover:bg-muted transition-colors"
        >
          <Menu size={20} className="text-foreground" />
        </button>

        {/* Title */}
        <div className="flex items-center gap-2">
          <div className="hidden lg:flex items-center justify-center w-8 h-8 rounded-lg bg-primary/10">
            <Shield size={16} className="text-primary" />
          </div>
          <h1 className="text-lg font-bold text-foreground">{title}</h1>
        </div>

        {/* Admin info */}
        <div className="flex items-center gap-3">
          <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-muted/50">
            <div className="w-7 h-7 rounded-full bg-gradient-to-br from-primary to-accent flex items-center justify-center">
              <User size={14} className="text-white" />
            </div>
            <span className="text-xs text-muted-foreground truncate max-w-[150px]">
              {adminEmail || "Admin"}
            </span>
          </div>
          
          {/* Mobile avatar only */}
          <div className="sm:hidden w-8 h-8 rounded-full bg-gradient-to-br from-primary to-accent flex items-center justify-center">
            <User size={14} className="text-white" />
          </div>
        </div>
      </div>
    </header>
  );
};

export default AdminNavbar;