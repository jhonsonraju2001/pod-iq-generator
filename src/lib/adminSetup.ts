import { auth, db } from "@/lib/firebase";
import { ref, get, set, onValue } from "firebase/database";

const ADMIN_EMAIL = "admin@aqua.com";
const ADMIN_PASSWORD = "admin@123";

/**
 * Check if a user with the given UID is an admin
 */
export const checkIfAdmin = async (uid: string): Promise<boolean> => {
  try {
    const adminRef = ref(db, `admins/${uid}`);
    const adminSnap = await get(adminRef);
    return adminSnap.exists() && adminSnap.val() === true;
  } catch (error) {
    console.error("Error checking admin status:", error);
    return false;
  }
};

/**
 * Listen for admin status changes in real-time
 */
export const onAdminStatusChange = (
  uid: string | null | undefined,
  callback: (isAdmin: boolean) => void
) => {
  if (!uid) {
    callback(false);
    return () => {};
  }

  const adminRef = ref(db, `admins/${uid}`);
  const unsubscribe = onValue(adminRef, (snapshot) => {
    const isAdmin = snapshot.exists() && snapshot.val() === true;
    callback(isAdmin);
  });

  return unsubscribe;
};

/**
 * Ensure admin user is set up in the database
 * This function checks if the admin exists and creates the admin entry if needed
 * NOTE: The admin user must be created manually in Firebase Console for security
 * This function only ensures the admins/{uid} = true entry exists
 */
export const ensureAdminSetup = async (): Promise<void> => {
  console.log("Admin setup check initiated...");
  
  // We cannot programmatically create auth users without signing them in
  // The admin user should be created manually in Firebase Console
  // This function just logs instructions if the admin is not set up
  
  try {
    // Check if admins node exists at all
    const adminsRef = ref(db, "admins");
    const adminsSnap = await get(adminsRef);
    
    if (!adminsSnap.exists()) {
      console.log("ADMIN SETUP REQUIRED:");
      console.log("1. Go to Firebase Console > Authentication > Users");
      console.log("2. Add user with email: admin@aqua.com and password: admin@123");
      console.log("3. Copy the UID of the created user");
      console.log("4. In Realtime Database, create: admins/<UID> = true");
      console.log("OR run this in browser console after logging in as admin:");
      console.log("firebase.database().ref('admins/YOUR_UID').set(true)");
    } else {
      console.log("Admin node exists in database");
    }
  } catch (error) {
    console.error("Error during admin setup check:", error);
  }
};

/**
 * Hook-friendly admin status checker
 * Returns [isAdmin, isLoading]
 */
export const useAdminStatus = (uid: string | null | undefined): [boolean, boolean] => {
  const [isAdmin, setIsAdmin] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (!uid) {
      setIsAdmin(false);
      setIsLoading(false);
      return;
    }

    const adminRef = ref(db, `admins/${uid}`);
    const unsubscribe = onValue(adminRef, (snapshot) => {
      setIsAdmin(snapshot.exists() && snapshot.val() === true);
      setIsLoading(false);
    });

    return unsubscribe;
  }, [uid]);

  return [isAdmin, isLoading];
};

// We need React hooks for useAdminStatus
import { useState, useEffect } from "react";

export { auth, db };
