import React, { useState, useEffect } from 'react';
import { ref, onValue } from 'firebase/database';
import { db } from '../../lib/firebase';
import { useAdminRecharge } from '../../lib/useRechargeStatus';
import { validateRechargeData, formatDate } from '../../lib/rechargeUtils';

/**
 * Admin Recharge Management Table
 * Shows all ponds with recharge status and allows admin to manage them
 */
const RechargeAdminTable = () => {
  const [ponds, setPonds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedPond, setSelectedPond] = useState(null);
  const [showSetupModal, setShowSetupModal] = useState(false);
  
  // Form state
  const [startDate, setStartDate] = useState('');
  const [validityDays, setValidityDays] = useState('');
  const [formErrors, setFormErrors] = useState([]);

  const { saveRechargeSetup, saving, saveError } = useAdminRecharge(selectedPond?.id);

  // Load all ponds with their recharge data
  useEffect(() => {
    const pondsRef = ref(db, 'ponds');
    
    const unsubscribe = onValue(pondsRef, (snapshot) => {
      try {
        const data = snapshot.val();
        if (data) {
          const pondList = Object.entries(data).map(([id, pondData]) => ({
            id,
            ...pondData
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

  // Calculate status for each pond
  const getPondStatus = (rechargeData) => {
    if (!rechargeData) return { status: 'Not Set', remainingDays: 0, color: 'gray' };
    
    const remainingDays = calculateRemainingDays(rechargeData.expiryDate);
    let status = 'Active';
    let color = 'green';

    if (remainingDays < 0) {
      status = 'Expired';
      color = 'red';
    } else if (remainingDays <= 7) {
      status = 'Expiring Soon';
      color = 'orange';
    }

    return { status, remainingDays, color };
  };

  const calculateRemainingDays = (expiryDate) => {
    if (!expiryDate) return 0;
    
    const today = new Date();
    const expiry = new Date(expiryDate);
    today.setHours(0, 0, 0, 0);
    expiry.setHours(0, 0, 0, 0);
    
    const diffTime = expiry - today;
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    
    return diffDays;
  };

  // Handle setup recharge
  const handleSetupRecharge = (pond) => {
    setSelectedPond(pond);
    setShowSetupModal(true);
    setStartDate('');
    setValidityDays('');
    setFormErrors([]);
  };

  const handleSaveRecharge = async (e) => {
    e.preventDefault();
    
    const validation = validateRechargeData(startDate, validityDays);
    if (!validation.isValid) {
      setFormErrors(validation.errors);
      return;
    }

    try {
      await saveRechargeSetup(startDate, validityDays);
      setShowSetupModal(false);
      setFormErrors([]);
    } catch (err) {
      console.error('Error saving recharge:', err);
    }
  };

  if (loading) {
    return (
      <div className="glass-card p-6">
        <div className="animate-pulse">
          <div className="h-6 bg-muted rounded mb-4" />
          <div className="space-y-3">
            {[1, 2, 3].map(i => (
              <div key={i} className="h-4 bg-muted rounded" />
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Table Header */}
      <div className="glass-card p-4">
        <h3 className="font-bold text-foreground text-lg mb-2">Recharge Management</h3>
        <p className="text-sm text-muted-foreground">
          Manage recharge status for all ponds. Set start date and validity days for each pond.
        </p>
      </div>

      {/* Recharge Table */}
      <div className="glass-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-muted">
              <tr>
                <th className="text-left px-4 py-3 text-sm font-bold text-foreground">User Name</th>
                <th className="text-left px-4 py-3 text-sm font-bold text-foreground">Device ID</th>
                <th className="text-left px-4 py-3 text-sm font-bold text-foreground">Start Date</th>
                <th className="text-left px-4 py-3 text-sm font-bold text-foreground">Expiry Date</th>
                <th className="text-left px-4 py-3 text-sm font-bold text-foreground">Remaining Days</th>
                <th className="text-left px-4 py-3 text-sm font-bold text-foreground">Status</th>
                <th className="text-left px-4 py-3 text-sm font-bold text-foreground">Action</th>
              </tr>
            </thead>
            <tbody>
              {ponds.map((pond) => {
                const { status, remainingDays, color } = getPondStatus(pond.recharge);
                const hasRecharge = !!pond.recharge;
                
                return (
                  <tr key={pond.id} className="border-t border-border">
                    <td className="px-4 py-3">
                      <div className="font-medium">{pond.pondName || 'Unknown'}</div>
                      <div className="text-xs text-muted-foreground">{pond.location || 'No location'}</div>
                    </td>
                    <td className="px-4 py-3">
                      <code className="text-xs bg-muted px-2 py-1 rounded">{pond.id}</code>
                    </td>
                    <td className="px-4 py-3 text-sm">
                      {hasRecharge ? formatDate(pond.recharge.startDate) : 'Not set'}
                    </td>
                    <td className="px-4 py-3 text-sm">
                      {hasRecharge ? formatDate(pond.recharge.expiryDate) : 'Not set'}
                    </td>
                    <td className="px-4 py-3">
                      <span className={`font-bold ${
                        color === 'red' ? 'text-red-600' : 
                        color === 'orange' ? 'text-orange-600' : 'text-green-600'
                      }`}>
                        {remainingDays} days
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`px-2 py-1 text-xs rounded-full font-bold ${
                        color === 'red' ? 'bg-red-100 text-red-800' : 
                        color === 'orange' ? 'bg-orange-100 text-orange-800' : 
                        color === 'green' ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-800'
                      }`}>
                        {status}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <button
                        onClick={() => handleSetupRecharge(pond)}
                        className={`text-xs font-bold px-3 py-1 rounded ${
                          hasRecharge ? 'bg-primary text-primary-foreground hover:bg-primary/90' : 'bg-green-100 text-green-800 hover:bg-green-200'
                        } transition-colors`}
                      >
                        {hasRecharge ? 'Update' : 'Setup'}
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
            No ponds found
          </div>
        )}
      </div>

      {/* Setup Modal */}
      {showSetupModal && selectedPond && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/30 backdrop-blur-md">
          <div className="w-full max-w-md bg-card rounded-xl p-6 animate-slide-up" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold text-foreground">
                Setup Recharge for {selectedPond.pondName}
              </h3>
              <button
                onClick={() => setShowSetupModal(false)}
                className="text-muted-foreground hover:text-foreground"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveRecharge} className="space-y-4">
              {/* Form Errors */}
              {formErrors.length > 0 && (
                <div className="bg-red-50 border border-red-200 text-red-700 text-sm p-3 rounded">
                  {formErrors.map((error, index) => (
                    <div key={index}>{error}</div>
                  ))}
                </div>
              )}

              {saveError && (
                <div className="bg-red-50 border border-red-200 text-red-700 text-sm p-3 rounded">
                  {saveError}
                </div>
              )}

              {/* Start Date */}
              <div>
                <label className="block text-sm font-bold text-muted-foreground mb-1">
                  Start Date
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
                  Validity Days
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
              {startDate && validityDays && (
                <div className="bg-muted rounded-lg p-3">
                  <div className="text-sm text-muted-foreground mb-2">Preview:</div>
                  <div className="grid grid-cols-2 gap-2 text-sm">
                    <div>Start Date: {formatDate(startDate)}</div>
                    <div>Validity: {validityDays} days</div>
                    <div>Expiry Date: {formatDate(calculateExpiryDate(startDate, validityDays))}</div>
                  </div>
                </div>
              )}

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowSetupModal(false)}
                  className="flex-1 bg-secondary text-foreground py-2 px-4 rounded-lg font-bold hover:bg-secondary/80 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="flex-1 bg-primary text-primary-foreground py-2 px-4 rounded-lg font-bold hover:bg-primary/90 transition-colors disabled:opacity-50"
                >
                  {saving ? 'Saving...' : 'Save Recharge'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default RechargeAdminTable;