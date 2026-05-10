import { auth, db } from "@/lib/firebase";
import { ref, set, get } from "firebase/database";

/**
 * Helper function to set up admin user manually
 * This should be called from browser console after logging in as admin
 */
export const setupAdminUser = async (): Promise<void> => {
  try {
    const user = auth.currentUser;
    if (!user) {
      console.error("No user logged in. Please log in as admin first.");
      return;
    }

    console.log("Setting up admin for user:", user.email, "UID:", user.uid);

    // Set up admin in database
    const adminRef = ref(db, `admins/${user.uid}`);
    await set(adminRef, true);
    
    console.log("✅ Admin user set up successfully!");
    console.log("Admin UID:", user.uid);
    console.log("Now you can access admin routes: /admin/dashboard");
    
    // Reload page to trigger route check
    window.location.reload();
  } catch (error) {
    console.error("❌ Error setting up admin:", error);
  }
};

/**
 * Check current user's admin status
 */
export const checkCurrentUserAdminStatus = async (): Promise<void> => {
  try {
    const user = auth.currentUser;
    if (!user) {
      console.log("No user currently logged in");
      return;
    }

    console.log("Current user:", user.email);
    console.log("User UID:", user.uid);

    const adminRef = ref(db, `admins/${user.uid}`);
    const adminSnap = await get(adminRef);
    const isAdmin = adminSnap.exists() && adminSnap.val() === true;

    if (isAdmin) {
      console.log("✅ This user is an admin!");
      console.log("Admin routes available:");
      console.log("- /admin/dashboard");
      console.log("- /admin/users");
      console.log("- /admin/logs");
    } else {
      console.log("❌ This user is NOT an admin");
      console.log("To make this user an admin, run: setupAdminUser()");
    }
  } catch (error) {
    console.error("Error checking admin status:", error);
  }
};

// Make functions available globally for browser console
if (typeof window !== 'undefined') {
  (window as any).setupAdminUser = setupAdminUser;
  (window as any).checkCurrentUserAdminStatus = checkCurrentUserAdminStatus;
}