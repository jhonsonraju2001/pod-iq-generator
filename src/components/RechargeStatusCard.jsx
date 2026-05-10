import React from 'react';
import { useRechargeStatus } from '../lib/useRechargeStatus';

/**
 * Recharge Status Card Component
 * Shows recharge status with progress bar and alerts
 */
const RechargeStatusCard = ({ pondId }) => {
  const {
    remainingDays,
    status,
    alertMessage,
    formattedExpiryDate,
    loading,
    error
  } = useRechargeStatus(pondId);

  // Get status color for styling
  const getStatusColor = (status) => {
    switch (status) {
      case 'Expired': return 'red';
      case 'Expiring Soon': return 'orange';
      default: return 'green';
    }
  };

  const color = getStatusColor(status);
  const isExpired = status === 'Expired';
  const isExpiringSoon = status === 'Expiring Soon';

  if (loading) {
    return (
      <div className="glass-card p-4 animate-fade-in-up" style={{ animationDelay: "0.4s" }}>
        <div className="flex items-center justify-between mb-2">
          <h3 className="font-bold text-foreground text-sm">Subscription Status</h3>
          <div className="w-16 h-4 bg-muted rounded animate-pulse" />
        </div>
        <div className="w-full bg-muted rounded-full h-2 mb-2">
          <div className="bg-muted rounded-full h-2 w-1/3 animate-pulse" />
        </div>
        <div className="text-xs text-muted-foreground">Loading...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="glass-card p-4 animate-fade-in-up" style={{ animationDelay: "0.4s" }}>
        <div className="flex items-center justify-between mb-2">
          <h3 className="font-bold text-foreground text-sm">Subscription Status</h3>
          <span className="px-2 py-1 bg-red-100 text-red-800 text-xs rounded-full font-bold">Error</span>
        </div>
        <div className="text-xs text-red-600">Failed to load recharge data</div>
      </div>
    );
  }

  return (
    <div className="glass-card p-4 animate-fade-in-up" style={{ animationDelay: "0.4s" }}>
      {/* Header with title and remaining days */}
      <div className="flex items-center justify-between mb-3">
        <h3 className="font-bold text-foreground text-sm">Subscription Status</h3>
        <div className="text-right">
          <span className={`text-lg font-bold ${
            isExpired ? 'text-red-600' : 
            isExpiringSoon ? 'text-orange-600' : 'text-green-600'
          }`}>
            {remainingDays} Days Remaining
          </span>
        </div>
      </div>

      {/* Progress bar */}
      <div className="mb-3">
        <div className="flex justify-between text-xs text-muted-foreground mb-1">
          <span>Validity Progress</span>
          <span>{Math.max(0, remainingDays)} days left</span>
        </div>
        <div className="w-full bg-muted rounded-full h-2">
          <div 
            className={`h-2 rounded-full transition-all duration-300 ${
              isExpired ? 'bg-red-500' : 
              isExpiringSoon ? 'bg-orange-500' : 'bg-green-500'
            }`}
            style={{ 
              width: `${Math.max(0, Math.min(100, (remainingDays / 30) * 100))}%` 
            }}
          />
        </div>
      </div>

      {/* Expiry date */}
      <div className="text-xs text-muted-foreground mb-3">
        Expires on: {formattedExpiryDate || 'Not set'}
      </div>

      {/* Status badge */}
      <div className="flex items-center justify-between">
        <span className={`px-2 py-1 text-xs rounded-full font-bold ${
          isExpired ? 'bg-red-100 text-red-800' : 
          isExpiringSoon ? 'bg-orange-100 text-orange-800' : 'bg-green-100 text-green-800'
        }`}>
          {status}
        </span>
        
        {/* Corner badge */}
        <div className={`absolute top-2 right-2 w-3 h-3 rounded-full ${
          isExpired ? 'bg-red-500' : 
          isExpiringSoon ? 'bg-orange-500' : 'bg-green-500'
        }`} />
      </div>

      {/* Alert message */}
      {alertMessage && (
        <div className={`mt-3 p-2 rounded-lg text-xs ${
          isExpired ? 'bg-red-50 border border-red-200 text-red-700' : 
          isExpiringSoon ? 'bg-orange-50 border border-orange-200 text-orange-700' : 'bg-green-50 border border-green-200 text-green-700'
        }`}>
          {alertMessage}
        </div>
      )}
    </div>
  );
};

export default RechargeStatusCard;