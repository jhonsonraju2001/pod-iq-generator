import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { ref, onValue, set } from 'firebase/database';
import { db } from '@/lib/firebase';
import { useAdminRecharge } from '@/lib/useRechargeStatus';
import { validateRechargeData, formatDate, calculateExpiryDate, calculateRemainingDays, getRechargeStatus } from '@/lib/rechargeUtils';
import { CreditCard, Calendar, Clock, CheckCircle, AlertCircle, XCircle } from 'lucide-react';
import AdminNavbar from '@/components/admin/AdminNavbar';
import { useAuth } from '@/contexts/AuthContext';

interface SubscriptionSectionProps {
  inLayout?: boolean;
}

interface PondData {
  id: string;
  pondName?: string;
  location?: string;
  ownerUID?: string;
  recharge?: {
    startDate?: string;
    validityDays?: number;
    expiryDate?: string;
    createdAt?: number;
  };
}

interface StatusInfo {
  status: string;
  remainingDays: number;
  color: 'green' | 'orange' | 'red' | 'gray';
}

const SubscriptionSection: React.FC<SubscriptionSectionProps> = ({ inLayout = false }) => {
  const { user } = useAuth();
  const [ponds, setPonds] = useState<PondData[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedPond, setSelectedPond] = useState<PondData | null>(null);
  const [showSetupModal, setShowSetupModal] = useState(false);
  
  // Form state
  const [startDate, setStartDate] = useState('');
  const [validityDays, setValidityDays] = useState('');
  const [calculatedExpiryDate, setCalculatedExpiryDate] = useState<string | null>(null);
  const [formErrors, setFormErrors] = useState<string[]>([]);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const { saveRechargeSetup } = useAdminRecharge(selectedPond?.id);

  // Load all ponds with their recharge data
  useEffect(() => {
    const pondsRef = ref(db, 'ponds');
    
    const unsubscribe = onValue(pondsRef, (snapshot) => {
      try {
        const data = snapshot.val();
        if (data) {
          const pondList: PondData[] = Object.entries(data).map(([id, pondData]) => ({
            id,
            ...(pondData as Omit<PondData, 'id'>)
          }));
          setPonds(pondList);
        } else {
          setPonds([]);
        }
        setLoading(false);
      } catch (err) {
        console.error('Error loading ponds:', err);
        setLoading(false);
      }
    }, (err) => {
      console.error('Ponds listener error:', err);
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  // Calculate expiry date when both startDate and validityDays are entered
  useEffect(() => {
    if (startDate && validityDays && parseInt(validityDays) > 0) {
      try {
        const expiry = calculateExpiryDate(startDate, parseInt(validityDays));
        setCalculatedExpiryDate(expiry);
      } catch (err) {
        setCalculatedExpiryDate(null);
      }
    } else {
      setCalculatedExpiryDate(null);
    }
  }, [startDate, validityDays]);

  // Clear success message after 3 seconds
  useEffect(() => {
    if (successMessage) {
      const timer = setTimeout(() => setSuccessMessage(null), 3000);
      return () => clearTimeout(timer);
    }
  }, [successMessage]);

  // Calculate status for each pond
  const getPondStatus = useCallback((rechargeData: PondData['recharge']): StatusInfo => {
    if (!rechargeData || !rechargeData.expiryDate) {
      return { status: 'Not Set', remainingDays: 0, color: 'gray' };
    }
    
    const remainingDays = calculateRemainingDays(rechargeData.expiryDate);
    const status = getRechargeStatus(remainingDays);
    let color: StatusInfo['color'] = 'green';

    if (remainingDays < 0) {
      color = 'red';
    } else if (remainingDays <= 5) {
      color = 'orange';
    }

    return { status, remainingDays, color };
  }, []);

  // Handle setup recharge
  const handleSetupRecharge = useCallback((pond: PondData) => {
    setSelectedPond(pond);
    setShowSetupModal(true);
    setStartDate(pond.recharge?.startDate || '');
    setValidityDays(pond.recharge?.validityDays?.toString() || '');
    setCalculatedExpiryDate(pond.recharge?.expiryDate || null);
    setFormErrors([]);
    setSaveError(null);
    setSuccessMessage(null);
  }, []);

  const handleSaveRecharge = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormErrors([]);
    setSaveError(null);
    
    if (!startDate || !validityDays) {
      setFormErrors(['Start date and validity days are required']);
      return;
    }

    const validation = validateRechargeData(startDate, parseInt(validityDays));
    if (!validation.isValid) {
      setFormErrors(validation.errors);
      return;
    }

    if (!selectedPond?.id) {
      setFormErrors(['No pond selected']);
      return;
    }

    try {
      setSaving(true);
      const expiryDate = calculateExpiryDate(startDate, parseInt(validityDays));
      
      const rechargeData = {
        startDate,
        validityDays: parseInt(validityDays),
        expiryDate,
        createdAt: Date.now()
      };

      await set(ref(db, `ponds/${selectedPond.id}/recharge`), rechargeData);
      setShowSetupModal(false);
      setSuccessMessage('Subscription updated successfully!');
    } catch (err) {
      console.error('Error saving recharge:', err);
      setSaveError('Failed to save subscription. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const handleCloseModal = useCallback(() => {
    setShowSetupModal(false);
    setSelectedPond(null);
    setStartDate('');
    setValidityDays('');
    setCalculatedExpiryDate(null);
    setFormErrors([]);
    setSaveError(null);
  }, []);

  // Status badge component
  const StatusBadge = useMemo(() => {
    return function StatusBadgeComponent({ status, color }: { status: string; color: StatusInfo['color'] }) {
      const bgColors = {
        green: 'bg-green-100 text-green-800',
        orange: 'bg-orange-100 text-orange-800',
        red: 'bg-red-100 text-red-800',
        gray: 'bg-gray-100 text-gray-800'
      };

      const icons = {
        green: <CheckCircle size={12} className="inline mr-1" />,
        orange: <AlertCircle size={12} className="inline mr-1" />,
        red: <XCircle size={12} className="inline mr-1" />,
        gray: null
      };

      return (
        <span className={`px-2 py-1 text-xs rounded-full font-bold ${bgColors[color]}`}>
          {icons[color]}
          {status}
        </span>
      );
    };
  }, []);

  // Loading state
  if (loading) {
    return inLayout ? (
      <div className="flex-1 flex items-center justify-center">
        <div className="text-center space-y-4">
          <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-muted-foreground text-sm">Loading subscriptions...</p>
        </div>
      </div>
    ) : (
      <div className="flex min-h-screen bg-background">
        <div className="flex-1 flex items-center justify-center">
          <div className="text-center space-y-4">
            <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto" />
            <p className="text-muted-foreground text-sm">Loading subscriptions...</p>
          </div>
        </div>
      </div>
    );
  }

  // Render the main content
  const renderMainContent = () => (
    <>
      {/* Header Card */}
      <div className="glass-card p-4">
        <div className="flex items-center gap-3 mb-2">
          <CreditCard className="text-primary" size={24} />
          <h3 className="font-bold text-foreground text-lg">Subscription Management</h3>
        </div>
        <p className="text-sm text-muted-foreground">
          Manage subscription status for all ponds. Set start date and validity days for each pond.
        </p>
      </div>

      {/* Success Message */}
      {successMessage && (
        <div className="bg-green-50 border border-green-200 text-green-700 text-sm p-3 rounded-lg flex items-center gap-2">
          <CheckCircle size={16} />
          {successMessage}
        </div>
      )}

      {/* Subscription Table */}
      <div className="glass-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-muted">
              <tr>
                <th className="text-left px-4 py-3 text-sm font-bold text-foreground">Pond Name</th>
                <th className="text-left px-4 py-3 text-sm font-bold text-foreground">Device ID</th>
                <th className="text-left px-4 py-3 text-sm font-bold text-foreground">
                  <span className="flex items-center gap-1">
                    <Calendar size={14} />
                    Start Date
                  </span>
                </th>
                <th className="text-left px-4 py-3 text-sm font-bold text-foreground">
                  <span className="flex items-center gap-1">
                    <Calendar size={14} />
                    Expiry Date
                  </span>
                </th>
                <th className="text-left px-4 py-3 text-sm font-bold text-foreground">
                  <span className="flex items-center gap-1">
                    <Clock size={14} />
                    Remaining Days
                  </span>
                </th>
                <th className="text-left px-4 py-3 text-sm font-bold text-foreground">Status</th>
                <th className="text-left px-4 py-3 text-sm font-bold text-foreground">Action</th>
              </tr>
            </thead>
            <tbody>
              {ponds.map((pond) => {
                const { status, remainingDays, color } = getPondStatus(pond.recharge);
                const hasSubscription = !!pond.recharge;
                
                return (
                  <tr key={pond.id} className="border-t border-border hover:bg-muted/50 transition-colors">
                    <td className="px-4 py-3">
                      <div className="font-medium">{pond.pondName || 'Unknown'}</div>
                      <div className="text-xs text-muted-foreground">{pond.location || 'No location'}</div>
                    </td>
                    <td className="px-4 py-3">
                      <code className="text-xs bg-muted px-2 py-1 rounded font-mono">{pond.id}</code>
                    </td>
                    <td className="px-4 py-3 text-sm">
                      {hasSubscription && pond.recharge?.startDate 
                        ? formatDate(pond.recharge.startDate) 
                        : <span className="text-muted-foreground">Not set</span>}
                    </td>
                    <td className="px-4 py-3 text-sm">
                      {hasSubscription && pond.recharge?.expiryDate 
                        ? formatDate(pond.recharge.expiryDate) 
                        : <span className="text-muted-foreground">Not set</span>}
                    </td>
                    <td className="px-4 py-3">
                      <span className={`font-bold ${
                        color === 'red' ? 'text-red-600' : 
                        color === 'orange' ? 'text-orange-600' : 
                        color === 'green' ? 'text-green-600' : 'text-gray-500'
                      }`}>
                        {hasSubscription ? `${remainingDays} days` : '-'}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={status} color={color} />
                    </td>
                    <td className="px-4 py-3">
                      <button
                        onClick={() => handleSetupRecharge(pond)}
                        className={`text-xs font-bold px-3 py-1.5 rounded-lg transition-colors ${
                          hasSubscription 
                            ? 'bg-primary text-primary-foreground hover:bg-primary/90' 
                            : 'bg-green-100 text-green-800 hover:bg-green-200'
                        }`}
                      >
                        {hasSubscription ? 'Update' : 'Setup'}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {ponds.length === 0 && (
          <div className="text-center py-8 text-muted-foreground">
            No ponds found in the system
          </div>
        )}
      </div>

      {/* Setup Modal */}
      {showSetupModal && selectedPond && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/30 backdrop-blur-md">
          <div 
            className="w-full max-w-md bg-card rounded-xl p-6 animate-slide-up shadow-2xl" 
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold text-foreground">
                Setup Subscription for {selectedPond.pondName}
              </h3>
              <button
                onClick={handleCloseModal}
                className="text-muted-foreground hover:text-foreground transition-colors"
              >
                <XCircle size={20} />
              </button>
            </div>

            <form onSubmit={handleSaveRecharge} className="space-y-4">
              {/* Form Errors */}
              {formErrors.length > 0 && (
                <div className="bg-red-50 border border-red-200 text-red-700 text-sm p-3 rounded-lg">
                  {formErrors.map((error, index) => (
                    <div key={index} className="flex items-center gap-2">
                      <AlertCircle size={14} />
                      {error}
                    </div>
                  ))}
                </div>
              )}

              {saveError && (
                <div className="bg-red-50 border border-red-200 text-red-700 text-sm p-3 rounded-lg">
                  {saveError}
                </div>
              )}

              {/* Start Date */}
              <div>
                <label className="block text-sm font-bold text-muted-foreground mb-1">
                  <span className="flex items-center gap-2">
                    <Calendar size={14} />
                    Start Date
                  </span>
                </label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full px-3 py-2 border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary bg-background"
                  required
                />
              </div>

              {/* Validity Days */}
              <div>
                <label className="block text-sm font-bold text-muted-foreground mb-1">
                  <span className="flex items-center gap-2">
                    <Clock size={14} />
                    Validity Days
                  </span>
                </label>
                <input
                  type="number"
                  value={validityDays}
                  onChange={(e) => setValidityDays(e.target.value)}
                  className="w-full px-3 py-2 border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary bg-background"
                  placeholder="e.g., 30, 60, 90"
                  min="1"
                  required
                />
              </div>

              {/* Preview */}
              {startDate && validityDays && parseInt(validityDays) > 0 && calculatedExpiryDate && (
                <div className="bg-muted rounded-lg p-3 border border-primary/20">
                  <div className="text-sm font-bold text-primary mb-2">Preview:</div>
                  <div className="grid grid-cols-2 gap-2 text-sm">
                    <div className="flex items-center gap-2">
                      <Calendar size={12} className="text-muted-foreground" />
                      Start: <strong>{formatDate(startDate)}</strong>
                    </div>
                    <div className="flex items-center gap-2">
                      <Clock size={12} className="text-muted-foreground" />
                      Duration: <strong>{validityDays} days</strong>
                    </div>
                    <div className="col-span-2 flex items-center gap-2">
                      <Calendar size={12} className="text-primary" />
                      Expiry: <strong className="text-primary">{formatDate(calculatedExpiryDate)}</strong>
                    </div>
                    <div className="col-span-2 flex items-center gap-2">
                      <Clock size={12} className="text-primary" />
                      Remaining: <strong className="text-primary">{calculateRemainingDays(calculatedExpiryDate)} days</strong>
                    </div>
                  </div>
                </div>
              )}

              {/* Action Buttons */}
              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={handleCloseModal}
                  className="flex-1 bg-secondary text-foreground py-2 px-4 rounded-lg font-bold hover:bg-secondary/80 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="flex-1 bg-primary text-primary-foreground py-2 px-4 rounded-lg font-bold hover:bg-primary/90 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {saving ? (
                    <>
                      <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
                      Saving...
                    </>
                  ) : (
                    <>
                      <CheckCircle size={16} />
                      Save Subscription
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );

  // If in layout mode, just render the content without wrapper
  if (inLayout) {
    return (
      <main className="flex-1 p-4 space-y-4 overflow-auto">
        {renderMainContent()}
      </main>
    );
  }

  // Standalone mode with full page layout
  return (
    <div className="flex min-h-screen bg-background">
      <div className="flex-1 flex flex-col">
        <AdminNavbar
          title="Subscription Management"
          adminEmail={user?.email || ""}
          onMenuClick={() => {}}
        />
        {renderMainContent()}
      </div>
    </div>
  );
};

export default SubscriptionSection;