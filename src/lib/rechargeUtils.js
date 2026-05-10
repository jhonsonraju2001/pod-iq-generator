/**
 * Subscription/Recharge utility functions for calculating dates, status, and alerts
 * Note: "Recharge" and "Subscription" are used interchangeably in the codebase
 */

/**
 * Calculate expiry date from start date and validity days
 * @param {string} startDate - Start date in YYYY-MM-DD format
 * @param {number} validityDays - Number of validity/subscription days
 * @returns {string | null} Expiry date in YYYY-MM-DD format, or null if invalid inputs
 */
export const calculateExpiryDate = (startDate, validityDays) => {
  try {
    if (!startDate || !validityDays) return null;
    
    const start = new Date(startDate);
    if (isNaN(start.getTime())) return null;
    
    const expiry = new Date(start);
    expiry.setDate(start.getDate() + parseInt(validityDays));
    
    return expiry.toISOString().split('T')[0];
  } catch (err) {
    console.error('Error calculating expiry date:', err);
    return null;
  }
};

/**
 * Calculate remaining days from current date to expiry date
 * @param {string} expiryDate - Expiry date in YYYY-MM-DD format
 * @returns {number} Remaining days (can be negative if expired)
 */
export const calculateRemainingDays = (expiryDate) => {
  try {
    if (!expiryDate) return 0;
    
    const today = new Date();
    const expiry = new Date(expiryDate);
    
    if (isNaN(expiry.getTime())) return 0;
    
    // Reset time to start of day for accurate day calculation
    today.setHours(0, 0, 0, 0);
    expiry.setHours(0, 0, 0, 0);
    
    const diffTime = expiry - today;
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    
    return diffDays;
  } catch (err) {
    console.error('Error calculating remaining days:', err);
    return 0;
  }
};

/**
 * Get subscription/recharge status based on remaining days
 * @param {number} remainingDays - Remaining days
 * @returns {string} Status: 'Active', 'Expiring Soon', 'Expired'
 */
export const getRechargeStatus = (remainingDays) => {
  if (remainingDays < 0) return 'Expired';
  if (remainingDays <= 5) return 'Expiring Soon';
  return 'Active';
};

/**
 * Get status color for UI
 * @param {string} status - Recharge status
 * @returns {string} Color class
 */
export const getStatusColor = (status) => {
  switch (status) {
    case 'Expired': return 'red';
    case 'Expiring Soon': return 'orange';
    default: return 'green';
  }
};

/**
 * Get progress bar percentage
 * @param {number} remainingDays - Remaining days
 * @param {number} totalDays - Total validity days
 * @returns {number} Percentage (0-100)
 */
export const getProgressPercentage = (remainingDays, totalDays) => {
  if (!totalDays || remainingDays <= 0) return 0;
  if (remainingDays >= totalDays) return 100;
  
  const usedDays = totalDays - remainingDays;
  const percentage = (usedDays / totalDays) * 100;
  return Math.max(0, Math.min(100, Math.round(percentage)));
};

/**
 * Get alert message based on remaining days
 * @param {number} remainingDays - Remaining days
 * @returns {string|null} Alert message or null
 */
export const getAlertMessage = (remainingDays) => {
  if (remainingDays === 0) {
    return "Subscription expired. Please renew to continue service.";
  } else if (remainingDays === 1) {
    return "Subscription expires tomorrow. Please renew now.";
  } else if (remainingDays >= 2 && remainingDays <= 5) {
    return `Subscription will expire in ${remainingDays} days. Please renew soon.`;
  }
  return null;
};

/**
 * Format date for display
 * @param {string} dateStr - Date string in YYYY-MM-DD format
 * @returns {string} Formatted date
 */
export const formatDate = (dateStr) => {
  if (!dateStr) return '';
  
  const date = new Date(dateStr);
  return date.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  });
};

/**
 * Validate subscription/recharge data
 * @param {string} startDate - Start date
 * @param {number} validityDays - Validity days
 * @returns {object} Validation result with isValid boolean and errors array
 */
export const validateRechargeData = (startDate, validityDays) => {
  const errors = [];
  
  if (!startDate) {
    errors.push('Start date is required');
  }
  
  if (!validityDays || validityDays <= 0) {
    errors.push('Validity days must be a positive number');
  }
  
  if (startDate && validityDays) {
    try {
      const start = new Date(startDate);
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      
      if (start < today) {
        errors.push('Start date cannot be in the past');
      }
    } catch (err) {
      errors.push('Invalid start date format');
    }
  }
  
  return {
    isValid: errors.length === 0,
    errors
  };
};
