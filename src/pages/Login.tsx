import { useState, useEffect } from "react";
import { useNavigate, Link } from "react-router-dom";
import { signInWithEmailAndPassword } from "firebase/auth";
import { ref, get } from "firebase/database";
import { auth, db } from "@/lib/firebase";
import { useAuth } from "@/contexts/AuthContext";
import { Eye, EyeOff, Waves } from "lucide-react";
import logo from "@/assets/pondiq-logo.jpg";

const Login = () => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState("");
  const [formLoading, setFormLoading] = useState(false);
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();

  // Check if user is already logged in and redirect appropriately
  useEffect(() => {
    if (user) {
      const checkAdminAndRedirect = async () => {
        const adminRef = ref(db, `admins/${user.uid}`);
        const adminSnap = await get(adminRef);
        
        if (adminSnap.exists() && adminSnap.val() === true) {
          navigate("/admin/dashboard");
        } else {
          navigate("/home");
        }
      };
      checkAdminAndRedirect();
    }
  }, [user, navigate]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setFormLoading(true);
    try {
      const userCredential = await signInWithEmailAndPassword(auth, email, password);
      const user = userCredential.user;

      // Check if user is admin
      const adminRef = ref(db, `admins/${user.uid}`);
      const adminSnap = await get(adminRef);

      if (adminSnap.exists() && adminSnap.val() === true) {
        navigate("/admin/dashboard");
      } else {
        navigate("/home");
      }
    } catch (err: any) {
      const code = err.code;
      if (code === "auth/user-not-found") setError("No account found with this email.");
      else if (code === "auth/wrong-password" || code === "auth/invalid-credential") setError("Incorrect password.");
      else if (code === "auth/invalid-email") setError("Please enter a valid email address.");
      else setError("Login failed. Please try again.");
    } finally {
      setFormLoading(false);
    }
  };

  if (authLoading || user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background px-5">
        <div className="text-center space-y-4 animate-pulse">
          <img src={logo} alt="PondIQ Logo" className="w-24 h-24 mx-auto rounded-[1.5rem] object-contain shadow-xl" />
          <h1 className="text-2xl font-black bg-gradient-to-r from-primary via-primary-light to-accent bg-clip-text text-transparent">
            PondIQ
          </h1>
        </div>
      </div>
    );
  }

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
          <img src={logo} alt="PondIQ Logo" className="w-24 h-24 mx-auto rounded-[1.5rem] object-contain shadow-xl animate-bounce-in" />
          <h1 className="text-4xl font-black bg-gradient-to-r from-primary via-primary-light to-accent bg-clip-text text-transparent leading-tight">
            PondIQ
          </h1>
          <p className="text-muted-foreground text-sm flex items-center justify-center gap-1.5">
            <Waves size={14} className="text-primary" />
            Smart Pond Management
          </p>
        </div>

        <form onSubmit={handleLogin} className="space-y-4">
          {error && (
            <p className="text-destructive text-sm text-center bg-destructive/10 rounded-2xl p-3 animate-fade-in-up border border-destructive/20">
              {error}
            </p>
          )}
          <div>
            <label className="text-xs font-bold text-muted-foreground mb-1.5 block">Email</label>
            <input
              type="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="pond-input"
              required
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
              />
              <button type="button" onClick={() => setShowPw(!showPw)} className="absolute right-4 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors">
                {showPw ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>
          <button type="submit" disabled={formLoading} className="pond-btn-primary flex items-center justify-center gap-2">
            {formLoading ? (
              <div className="w-5 h-5 border-2 border-primary-foreground/30 border-t-primary-foreground rounded-full animate-spin" />
            ) : "Sign In"}
          </button>
        </form>

        <p className="text-center text-sm text-muted-foreground">
          Don't have an account?{" "}
          <Link to="/register" className="text-primary font-bold hover:underline">Create Account</Link>
        </p>
      </div>
    </div>
  );
};

export default Login;
