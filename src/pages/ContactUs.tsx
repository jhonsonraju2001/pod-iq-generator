import { useNavigate } from "react-router-dom";
import { ArrowLeft, Mail, Phone, MessageCircle, ExternalLink } from "lucide-react";
import BottomNav from "@/components/BottomNav";

const contacts = [
  { icon: <Mail size={22} />, label: "Email", value: "pondiq08032026@gmail.com", href: "mailto:pondiq08032026@gmail.com" },
  { icon: <Phone size={22} />, label: "Phone 1", value: "+91 9550504544", href: "tel:+919550504544" },
  { icon: <Phone size={22} />, label: "Phone 2", value: "+91 9908671139", href: "tel:+919908671139" },
];

const ContactUs = () => {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-background safe-bottom">
      <div className="glass-header px-5 pt-12 pb-8 rounded-b-[2.5rem]">
        <div className="relative z-10 flex items-center gap-3 max-w-[480px] mx-auto">
          <button onClick={() => navigate("/home")} className="w-10 h-10 rounded-2xl bg-primary-foreground/15 backdrop-blur-sm flex items-center justify-center active:scale-90 transition-transform">
            <ArrowLeft size={20} className="text-primary-foreground" />
          </button>
          <h1 className="text-xl font-extrabold text-primary-foreground">Contact Us</h1>
        </div>
      </div>

      <div className="px-5 -mt-5 max-w-[480px] mx-auto space-y-4">
        <div className="glass-card-elevated text-center py-10 space-y-4 animate-fade-in-up">
          <div className="w-20 h-20 rounded-[1.5rem] bg-gradient-to-br from-primary/10 to-accent/10 flex items-center justify-center mx-auto animate-float">
            <MessageCircle size={36} className="text-primary" />
          </div>
          <div>
            <p className="font-extrabold text-foreground text-xl">Get in Touch</p>
            <p className="text-sm text-muted-foreground mt-1">We're here to help you grow smarter </p>
          </div>
        </div>

        {contacts.map((c, i) => (
          <a
            key={c.href}
            href={c.href}
            className="glass-card-interactive flex items-center gap-4 p-4 border-l-4 border-primary animate-slide-in-bottom"
            style={{ animationDelay: `${i * 0.08}s` }}
          >
            <div className="w-12 h-12 rounded-2xl bg-primary/10 flex items-center justify-center text-primary">
              {c.icon}
            </div>
            <div className="flex-1">
              <p className="text-[10px] text-muted-foreground font-bold uppercase tracking-wide">{c.label}</p>
              <p className="font-bold text-foreground text-sm">{c.value}</p>
            </div>
            <ExternalLink size={14} className="text-muted-foreground" />
          </a>
        ))}
      </div>

      <BottomNav />
    </div>
  );
};

export default ContactUs;
