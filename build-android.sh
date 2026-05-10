#!/bin/bash
# PondIQ — Build APK Script
# Run this every time you want to update the Android APK

echo "🔨 Building web app..."
npm run build

echo "📦 Syncing with Android..."
npx cap sync android

echo "✅ Done! Now open Android Studio:"
echo "   npx cap open android"
echo ""
echo "In Android Studio:"
echo "   1. Wait for Gradle sync to finish"
echo "   2. Build > Build Bundle(s)/APK(s) > Build APK(s)"
echo "   3. APK will be in: android/app/build/outputs/apk/debug/app-debug.apk"
