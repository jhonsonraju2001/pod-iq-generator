import { AlertTriangle, CheckCircle, XCircle } from "lucide-react";

interface ValidityBarProps {
  startDate?: number;
  validDays?: number;
  expiryDate?: number;
}

const ValidityBar: React.FC<ValidityBarProps> = ({ startDate, validDays, expiryDate }) => {
  // If no validity data is available
  if (!startDate || !validDays || !expiryDate) {
    return (
      <div className="mt-3 p-3 rounded-xl bg-muted/50 border border-border/30">
        <p className="text-xs text-muted-foreground text-center">No validity data available</p>
      </div>
    );
  }

  const today = Date.now();
  const expiryTime = expiryDate;
  const remainingMs = expiryTime - today;
  const remainingDays = Math.ceil(remainingMs / (1000 * 60 * 60 * 24));

  // Calculate progress percentage
  const totalDays = validDays;
  const progressPercent = Math.max(0, Math.min(100, (remainingDays / totalDays) * 100));

  // Determine status and color
  let status: "valid" | "expiring" | "expired";
  let bgColor: string;
  let barColor: string;
  let textColor: string;
  let Icon: React.ElementType;
  let statusText: string;

  if (remainingDays <= 0) {
    status = "expired";
    bgColor = "bg-destructive/10";
    barColor = "bg-destructive";
    textColor = "text-destructive";
    Icon = XCircle;
    statusText = "❌ Expired";
  } else if (remainingDays <= 5) {
    status = "expiring";
    bgColor = "bg-warning/10";
    barColor = "bg-warning";
    textColor = "text-warning";
    Icon = AlertTriangle;
    statusText = `⚠ ${remainingDays} day${remainingDays === 1 ? "" : "s"} remaining`;
  } else {
    status = "valid";
    bgColor = "bg-success/10";
    barColor = "bg-success";
    textColor = "text-success";
    Icon = CheckCircle;
    statusText = `${remainingDays} days remaining`;
  }

  return (
    <div className={`mt-3 p-3 rounded-xl ${bgColor} border border-border/30`}>
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-1.5">
          <Icon size={14} className={textColor} />
          <span className={`text-xs font-bold ${textColor}`}>{statusText}</span>
        </div>
        <span className="text-[10px] text-muted-foreground">
          {new Date(expiryTime).toLocaleDateString('en-US', { 
            month: 'short', 
            day: 'numeric', 
            year: 'numeric' 
          })}
        </span>
      </div>
      
      {/* Progress bar */}
      <div className="relative h-2 bg-muted rounded-full overflow-hidden">
        <div 
          className={`absolute left-0 top-0 h-full ${barColor} rounded-full transition-all duration-500 ease-out`}
          style={{ width: `${progressPercent}%` }}
        />
      </div>
      
      <div className="flex justify-between mt-1.5">
        <span className="text-[10px] text-muted-foreground">Started: {new Date(startDate).toLocaleDateString()}</span>
        <span className="text-[10px] text-muted-foreground">{totalDays} days total</span>
      </div>
    </div>
  );
};

export default ValidityBar;