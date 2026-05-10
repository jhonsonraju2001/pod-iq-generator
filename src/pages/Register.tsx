import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { createUserWithEmailAndPassword } from "firebase/auth";
import { ref, set } from "firebase/database";
import { auth, db } from "@/lib/firebase";
import { Eye, EyeOff, Waves } from "lucide-react";
import logo from "@/assets/pondiq-logo.jpg";

const Register = () => {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPw, setConfirmPw] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (password !== confirmPw) { setError("Passwords do not match."); return; }
    if (password.length < 6) { setError("Password must be at least 6 characters."); return; }
    setLoading(true);
    try {
      const cred = await createUserWithEmailAndPassword(auth, email, password);
      await set(ref(db, `/users/${cred.user.uid}`), {
        name,
        email: email.toLowerCase(),
        createdAt: Date.now(),
      });
      navigate("/home");
    } catch (err: any) {
      if (err.code === "auth/email-already-in-use") setError("This email is already registered.");
      else if (err.code === "auth/invalid-email") setError("Please enter a valid email.");
      else setError("Registration failed. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-background px-5">
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-32 -right-32 w-72 h-72 rounded-full bg-primary/8 blur-3xl animate-float" />
        <div className="absolute -bottom-32 -left-32 w-72 h-72 rounded-full bg-accent/8 blur-3xl animate-float" style={{ animationDelay: "1.5s" }} />
      </div>

      <div className="relative w-full max-w-[400px] glass-card-elevated border border-border/60 p-8 space-y-6 animate-scale-in">
        <div className="text-center space-y-1">
          <img src={logo} alt="PondIQ Logo" className="w-20 h-20 mx-auto rounded-[1.25rem] object-contain shadow-xl animate-bounce-in" />
          <h1 className="text-3xl font-black bg-gradient-to-r from-primary via-primary-light to-accent bg-clip-text text-transparent">
            PondIQ
          </h1>
          <p className="text-muted-foreground text-sm flex items-center justify-center gap-1.5">
            <Waves size={14} className="text-primary" />
            Create your account
          </p>
        </div>

        <form onSubmit={handleRegister} className="space-y-4">
          {error && (
            <p className="text-destructive text-sm text-center bg-destructive/10 rounded-2xl p-3 animate-fade-in-up border border-destructive/20">
              {error}
            </p>
          )}
          <div>
            <label className="text-xs font-bold text-muted-foreground mb-1.5 block">Full Name</label>
            <input type="text" placeholder="John Doe" value={name} onChange={(e) => setName(e.target.value)} className="pond-input" required />
          </div>
          <div>
            <label className="text-xs font-bold text-muted-foreground mb-1.5 block">Email</label>
            <input type="email" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} className="pond-input" required />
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
              <button type="button" onClick={() => setShowPw(!showPw)} className="absolute right-4 top-1/2 -translate-y-1/2 text-muted-foreground">
                {showPw ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>
          <div>
            <label className="text-xs font-bold text-muted-foreground mb-1.5 block">Confirm Password</label>
            <input type="password" placeholder="••••••••" value={confirmPw} onChange={(e) => setConfirmPw(e.target.value)} className="pond-input" required />
          </div>
          <button type="submit" disabled={loading} className="pond-btn-primary flex items-center justify-center gap-2">
            {loading ? (
              <div className="w-5 h-5 border-2 border-primary-foreground/30 border-t-primary-foreground rounded-full animate-spin" />
            ) : "Create Account"}
          </button>
        </form>

        <p className="text-center text-sm text-muted-foreground">
          Already have an account?{" "}
          <Link to="/login" className="text-primary font-bold hover:underline">Sign In</Link>
        </p>
      </div>
    </div>
  );
};

export default Register;
