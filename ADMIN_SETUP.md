# Admin Dashboard Setup Guide

## Overview
This document explains how to set up and use the Admin Dashboard for the IoT Aquaculture Monitoring System.

## Admin Credentials

### Default Admin Account
- **Email:** `admin@aqua.com`
- **Password:** `admin@123`

### Setting Up Admin Access

The admin user is automatically created on first app load. The system will:
1. Check if the admin user exists in Firebase Authentication
2. If not, create the user with the credentials above
3. Add the admin UID to the `admins/` node in Realtime Database

### Manual Setup (if needed)

If you need to manually set up the admin user:

1. **Create Admin User in Firebase Console:**
   - Go to Firebase Console → Authentication → Users
   - Click "Add user"
   - Email: `admin@aqua.com`
   - Password: `admin@123`
   - Copy the generated UID

2. **Add Admin to Realtime Database:**
   - Go to Firebase Console → Realtime Database
   - Create a new node: `admins`
   - Add a child with the admin's UID as the key
   - Set the value to `true`

   Example:
   ```json
   {
     "admins": {
       "<admin-uid-here>": true
     }
   }
   ```

### Quick Setup Using Helper Functions

After running the app, you can use these helper functions in your browser console:

1. **Log in as admin** using the credentials above
2. **Open browser console** (F12)
3. **Run this command** to set up admin status:
   ```javascript
   setupAdminUser()
   ```
4. **Verify setup** with:
   ```javascript
   checkCurrentUserAdminStatus()
   ```

## Firebase Security Rules

Apply these security rules to protect your data:

```json
{
  "rules": {
    "ponds": {
      ".read": "auth != null",
      ".write": "false"
    },
    "users": {
      ".read": "auth != null",
      ".write": "false"
    },
    "admins": {
      ".read": "auth != null",
      ".write": "false"
    }
  }
}
```

## Admin Dashboard Features

### 1. Dashboard (`/admin/dashboard`)
- Overview of all ponds in the system
- Summary statistics (Total, Online, Offline)
- Search and filter ponds by status
- Real-time pond cards showing:
  - Pond name, location, device IP
  - Online/Offline status
  - WiFi and Power status badges
  - Device validity/expiry information

### 2. Users (`/admin/users`)
- List of all registered users
- Search by name, email, phone, UID, or location
- View linked ponds for each user
- User statistics

### 3. Event Logs (`/admin/logs`)
- Real-time event logs from all ponds
- Filter by pond or search by message
- Timestamped log entries
- Log type indicators (power, wifi, alerts, etc.)

## Important Security Notes

1. **Read-Only Access:** The admin dashboard is strictly read-only. No control buttons or write operations are available.

2. **Authentication Required:** All admin routes require authentication and admin privileges.

3. **Session Management:** Admin sessions are managed through Firebase Authentication with browser local persistence.

4. **Access Denied:** If a non-admin user tries to access admin routes, they will be redirected to the user login page.

## Routing

| Route | Description | Access |
|-------|-------------|--------|
| `/admin/login` | Admin login page | Public |
| `/admin/dashboard` | Pond overview | Admin only |
| `/admin/users` | User management view | Admin only |
| `/admin/logs` | Event logs view | Admin only |

## Troubleshooting

### Admin Login Not Working
1. Verify the admin user exists in Firebase Authentication
2. Check that the admin UID is set in `admins/<uid> = true` in Realtime Database
3. Ensure Firebase configuration is correct in `src/lib/firebase.ts`

### Data Not Loading
1. Check Firebase Realtime Database rules
2. Verify the admin is authenticated
3. Check browser console for any Firebase errors

### Build Errors
1. Run `npm install` to ensure all dependencies are installed
2. Clear node_modules and reinstall if needed
3. Check TypeScript configuration

## File Structure

```
src/
├── components/
│   └── admin/
│       ├── AdminSidebar.tsx      # Navigation sidebar
│       ├── AdminNavbar.tsx       # Top navigation bar
│       ├── AdminPondCard.tsx     # Pond card component
│       ├── ValidityBar.tsx       # Device validity indicator
│       ├── ProtectedAdminRoute.tsx # Route protection
│       └── index.ts              # Exports
├── pages/
│   └── admin/
│       ├── AdminLogin.tsx        # Login page
│       ├── AdminDashboard.tsx    # Dashboard view
│       ├── UsersSection.tsx      # Users view
│       └── LogsSection.tsx       # Logs view
├── lib/
│   └── adminSetup.ts             # Admin initialization utility
└── App.tsx                        # Updated with admin routes
```

## Support

For issues or questions:
1. Check Firebase Console for authentication and database status
2. Review browser console for error messages
3. Verify network connectivity to Firebase services