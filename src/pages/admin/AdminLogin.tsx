import { useState, useEffect } from "react";
import { useNavigate, Link } from "react-router-dom";
import { signInWithEmailAndPassword, signOut, onAuthStateChanged } from "firebase/auth";
import { ref, get } from "firebase/database";
import { auth, db } from "@/lib/firebase";
import { Eye, EyeOff, Shield, AlertCircle, CheckCircle } from "lucide-react";

const AdminLogin = () => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [accessDenied, setAccessDenied] = useState(false);
  const [success, setSuccess] = useState("");
  const navigate = useNavigate();

  // Check if user is already logged in as admin
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (user) {
        // Check if user is admin
        const adminRef = ref(db, `admins/${user.uid}`);
        const adminSnap = await get(adminRef);
        
        if (adminSnap.exists() && adminSnap.val() === true) {
          navigate("/admin/dashboard");
        } else {
          // Not an admin, sign out
          await signOut(auth);
          setAccessDenied(true);
        }
      }
    });
    return unsubscribe;
  }, [navigate]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setAccessDenied(false);
    setSuccess("");
    setLoading(true);

    try {
      const userCredential = await signInWithEmailAndPassword(auth, email, password);
      const user = userCredential.user;

      // Check if user is whitelisted as admin
      const adminRef = ref(db, `admins/${user.uid}`);
      const adminSnap = await get(adminRef);

      if (adminSnap.exists() && adminSnap.val() === true) {
        setSuccess("Login successful! Redirecting...");
        setTimeout(() => {
          navigate("/admin/dashboard");
        }, 1000);
      } else {
        // Not an admin - sign out and show access denied
        await signOut(auth);
        setAccessDenied(true);
        setError("Access Denied: You do not have admin privileges.");
      }
    } catch (err: any) {
      const code = err.code;
      if (code === "auth/user-not-found") setError("No account found with this email.");
      else if (code === "auth/wrong-password" || code === "auth/invalid-credential") setError("Incorrect password.");
      else if (code === "auth/invalid-email") setError("Please enter a valid email address.");
      else if (code === "auth/too-many-requests") setError("Too many failed attempts. Please try again later.");
      else setError("Login failed. Please try again.");
      setAccessDenied(false);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-background px-5">
      {/* Background decorations */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-32 -right-32 w-72 h-72 rounded-full bg-primary/8 blur-3xl animate-float" />
        <div className="absolute -bottom-32 -left-32 w-72 h-72 rounded-full bg-accent/8 blur-3xl animate-float" style={{ animationDelay: "1.5s" }} />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-96 h-96 rounded-full bg-primary/3 blur-3xl" />
      </div>

      <div className="relative w-full max-w-[400px] glass-card-elevated border border-border/60 p-8 space-y-6 animate-scale-in">
        <div className="text-center space-y-1">
          <div className="w-20 h-20 mx-auto rounded-[1.5rem] bg-gradient-to-br from-primary to-accent flex items-center justify-center shadow-xl animate-bounce-in">
            <Shield className="w-10 h-10 text-white" />
          </div>
          <h1 className="text-3xl font-black bg-gradient-to-r from-primary via-primary-light to-accent bg-clip-text text-transparent leading-tight">
            Admin Panel
          </h1>
          <p className="text-muted-foreground text-sm flex items-center justify-center gap-1.5">
            <Shield size={14} className="text-primary" />
            IoT Aquaculture Monitoring
          </p>
        </div>

        {success && (
          <div className="flex items-center gap-2 text-success text-sm text-center bg-success/10 rounded-2xl p-3 animate-fade-in-up border border-success/20">
            <CheckCircle size={16} />
            {success}
          </div>
        )}

        <form onSubmit={handleLogin} className="space-y-4">
          {error && (
            <div className={`flex items-center gap-2 text-sm text-center rounded-2xl p-3 animate-fade-in-up border ${
              accessDenied 
                ? "text-destructive bg-destructive/10 border-destructive/20" 
                : "text-destructive bg-destructive/10 border-destructive/20"
            }`}>
              <AlertCircle size={16} />
              {error}
            </div>
          )}
          <div>
            <label className="text-xs font-bold text-muted-foreground mb-1.5 block">Email</label>
            <input
              type="email"
              placeholder="admin@aqua.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="pond-input"
              required
              autoComplete="email"
            />
          </div>
          <div>
            <label className="text-xs font-bold text-muted-foreground mb-1.5 block">Password</label>
            <div className="relative">
              <input
                type={showPw ? "text" : "password"}
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="pond-input pr-12"
                required
                autoComplete="current-password"
              />
              <button 
                type="button" 
                onClick={() => setShowPw(!showPw)} 
                className="absolute right-4 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
              >
                {showPw ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>
          <button 
            type="submit" 
            disabled={loading} 
            className="pond-btn-primary flex items-center justify-center gap-2"
          >
            {loading ? (
              <div className="w-5 h-5 border-2 border-primary-foreground/30 border-t-primary-foreground rounded-full animate-spin" />
            ) : (
              <>
                <Shield size={18} />
                Admin Sign In
              </>
            )}
          </button>
        </form>

        <div className="text-center space-y-2">
          <p className="text-xs text-muted-foreground">
            Admin access only. Contact system administrator for credentials.
          </p>
          <Link to="/login" className="text-primary font-bold text-sm hover:underline flex items-center justify-center gap-1">
            ← Back to User Login
          </Link>
        </div>
      </div>
    </div>
  );
};

export default AdminLogin;