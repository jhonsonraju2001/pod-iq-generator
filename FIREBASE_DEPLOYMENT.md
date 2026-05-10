# Firebase Hosting Setup Instructions

## Prerequisites

1. **Install Firebase CLI**
   ```bash
   npm install -g firebase-tools
   ```

2. **Login to Firebase**
   ```bash
   firebase login
   ```

3. **Initialize Firebase Project**
   ```bash
   firebase init
   ```
   - Select "Hosting: Configure and deploy Firebase Hosting sites"
   - Choose your Firebase project (or create a new one)
   - Set public directory to `dist`
   - Configure as single-page app: Yes
   - Overwrite `index.html`: No

## Deployment Steps

### Option 1: Using the deployment script
```bash
# Make the script executable
chmod +x deploy.sh

# Run the deployment script
./deploy.sh
```

### Option 2: Manual deployment
```bash
# Build the project
npm run build

# Deploy to Firebase
firebase deploy --only hosting
```

## Project Structure for Firebase

The following files have been configured for Firebase hosting:

- `firebase.json` - Firebase hosting configuration
- `.gitignore` - Updated to ignore build artifacts
- `deploy.sh` - Automated deployment script

## Build Process

The project uses Vite for building:
- Source files: `src/`
- Build output: `dist/`
- Build command: `npm run build`

## Troubleshooting

### Common Issues:

1. **Build fails**: Check for TypeScript errors or missing dependencies
2. **Firebase CLI not found**: Ensure Firebase CLI is installed globally
3. **Authentication issues**: Run `firebase login` again

### Netlify vs Firebase

Firebase hosting is recommended for this React application because:
- Better integration with Firebase services (Realtime Database, Auth)
- Native support for single-page applications
- Easier configuration for React Router
- No build timeout issues that sometimes occur on Netlify

## After Deployment

Your app will be available at:
- `https://your-project-id.web.app`
- `https://your-project-id.firebaseapp.com`

## Environment Variables

If you need environment variables for production, create a `.env.production` file with your Firebase configuration.