import { useState, useEffect } from 'react';
import { ref, onValue, set } from 'firebase/database';
import { db } from './firebase';
import {
  calculateExpiryDate,
  calculateRemainingDays,
  getRechargeStatus,
  getAlertMessage,
  formatDate
} from './rechargeUtils';

/**
 * React hook for managing subscription/recharge status
 * @param {string} pondId - Pond ID to monitor
 * @returns {object} Recharge status and functions
 */
export const useRechargeStatus = (pondId) => {
  const [rechargeData, setRechargeData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Calculate derived values from recharge data with null safety
  const derivedStatus = {
    remainingDays: rechargeData?.expiryDate ? calculateRemainingDays(rechargeData.expiryDate) : 0,
    status: rechargeData?.expiryDate ? getRechargeStatus(calculateRemainingDays(rechargeData.expiryDate)) : 'Active',
    alertMessage: rechargeData?.expiryDate ? getAlertMessage(calculateRemainingDays(rechargeData.expiryDate)) : null,
    formattedExpiryDate: rechargeData?.expiryDate ? formatDate(rechargeData.expiryDate) : '',
    formattedStartDate: rechargeData?.startDate ? formatDate(rechargeData.startDate) : ''
  };

  // Listen to recharge data changes
  useEffect(() => {
    if (!pondId) {
      setLoading(false);
      return;
    }

    const rechargeRef = ref(db, `ponds/${pondId}/recharge`);
    
    const unsubscribe = onValue(rechargeRef, (snapshot) => {
      try {
        const data = snapshot.val();
        if (data) {
          setRechargeData(data);
        } else {
          setRechargeData(null);
        }
        setLoading(false);
      } catch (err) {
        console.error('Error fetching recharge data:', err);
        setError(err.message);
        setLoading(false);
      }
    }, (err) => {
      console.error('Recharge data listener error:', err);
      setError(err.message);
      setLoading(false);
    });

    return () => unsubscribe();
  }, [pondId]);

  // Update recharge data
  const updateRecharge = async (startDate, validityDays) => {
    if (!pondId) {
      throw new Error('Pond ID is required');
    }
    if (!startDate || !validityDays) {
      throw new Error('Start date and validity days are required');
    }

    try {
      const expiryDate = calculateExpiryDate(startDate, validityDays);
      if (!expiryDate) {
        throw new Error('Failed to calculate expiry date');
      }

      const newRechargeData = {
        startDate,
        validityDays: parseInt(validityDays),
        expiryDate,
        createdAt: Date.now()
      };

      await set(ref(db, `ponds/${pondId}/recharge`), newRechargeData);
      setRechargeData(newRechargeData);
      return { success: true };
    } catch (err) {
      console.error('Error updating recharge:', err);
      throw err;
    }
  };

  // Clear recharge data
  const clearRecharge = async () => {
    if (!pondId) return;

    try {
      await set(ref(db, `ponds/${pondId}/recharge`), null);
      setRechargeData(null);
      return { success: true };
    } catch (err) {
      console.error('Error clearing recharge:', err);
      throw err;
    }
  };

  return {
    // Raw data
    rechargeData,
    
    // Derived status
    ...derivedStatus,
    
    // State
    loading,
    error,
    
    // Actions
    updateRecharge,
    clearRecharge
  };
};

/**
 * Hook for admin subscription/recharge management
 * @param {string} pondId - Pond ID
 * @returns {object} Admin recharge functions
 */
export const useAdminRecharge = (pondId) => {
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(null);

  const saveRechargeSetup = async (startDate, validityDays) => {
    if (!pondId) {
      throw new Error('Pond ID is required');
    }

    if (!startDate || !validityDays) {
      throw new Error('Start date and validity days are required');
    }

    setSaving(true);
    setSaveError(null);

    try {
      const rechargeRef = ref(db, `ponds/${pondId}/recharge`);
      const expiryDate = calculateExpiryDate(startDate, validityDays);
      
      if (!expiryDate) {
        throw new Error('Failed to calculate expiry date. Please check your inputs.');
      }

      const rechargeData = {
        startDate,
        validityDays: parseInt(validityDays),
        expiryDate,
        createdAt: Date.now()
      };

      await set(rechargeRef, rechargeData);
      setSaving(false);
      return { success: true, data: rechargeData };
    } catch (err) {
      console.error('Error saving recharge setup:', err);
      setSaveError(err.message || 'An error occurred while saving');
      setSaving(false);
      throw err;
    }
  };

  return {
    saveRechargeSetup,
    saving,
    saveError
  };
};
