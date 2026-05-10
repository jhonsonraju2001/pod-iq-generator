# Offline Detection and Power Failure Alert System

This document outlines the comprehensive offline detection and power failure alert system implemented for the Pond IQ application.

## Features Implemented

### 1. Offline Detection System

**Location**: `src/lib/useOfflineDetection.ts`

- **60-second threshold**: Devices are considered offline if no heartbeat is received for 60+ seconds
- **Real-time monitoring**: Continuously monitors device status with 1-second updates
- **Time-ago formatting**: Displays human-readable time since last seen (e.g., "Last seen 2m ago")
- **Hook-based architecture**: Reusable `useOfflineDetection` hook for any component

**Usage Example**:
```typescript
const { isOffline, timeAgo } = useOfflineDetection(lastSeen);
```

### 2. Popup Notifications System

**Location**: `src/lib/useNotifications.ts`

- **Multiple notification types**: success, warning, error, info
- **Browser notifications**: Native browser notifications when supported
- **Priority-based alerts**: Critical alerts trigger alarm sounds
- **Mute functionality**: Users can mute/unmute alarm sounds
- **Auto-cleanup**: Keeps only the last 10 notifications

**Features**:
- Web Audio API alarm sounds for critical alerts
- Browser notification API integration
- Mute/unmute functionality
- Notification history management

### 3. Power Failure Detection

**Location**: `src/pages/PondControl.tsx`

- **Automatic detection**: Detects when devices go offline while powered on
- **Critical alerts**: Triggers error notifications for power failures
- **Device-specific alerts**: Separate alerts for aerator, light, and motor failures
- **Auto-recovery**: Automatically restores devices when power is restored (if in auto mode)

**Alert Messages**:
- "Power Failure — Aerator Stopped"
- "Power Failure — Light Stopped" 
- "Power Failure — Motor Stopped"

### 4. Enhanced Pond Card Component

**Location**: `src/components/PondCard.tsx`

- **Real-time status updates**: Uses Firebase listeners for live data
- **Offline indicators**: Shows offline status with visual alerts
- **Last seen display**: Shows time since last device activity
- **Device status monitoring**: Tracks aerator, light, and motor states

**Features**:
- Real-time Firebase listeners for all device states
- Visual offline indicators with alert icons
- Last seen timestamp display
- Device-specific status indicators

### 5. Control Panel Offline Behavior

**Location**: `src/pages/PondControl.tsx`

- **Offline mode handling**: Different behavior when devices are offline
- **Mode switching**: Auto/manual mode indicators and switching
- **Schedule management**: Schedules continue to work when devices come back online
- **Event logging**: Comprehensive logging of all device events

**Key Features**:
- Auto/manual mode switching with confirmation dialogs
- Schedule-based device control
- Real-time device state monitoring
- Comprehensive event logging

### 6. Test Component

**Location**: `src/components/OfflineTest.tsx`

- **Interactive testing**: Simulate offline/online states
- **Notification testing**: Test different notification types
- **Alarm testing**: Test mute/unmute functionality
- **Visual feedback**: Real-time status display

## Technical Implementation

### Architecture

1. **Hook-based design**: All functionality is encapsulated in reusable hooks
2. **Firebase integration**: Real-time data synchronization with Firebase
3. **TypeScript**: Full type safety and IntelliSense support
4. **Component isolation**: Each feature is self-contained and testable

### Key Technologies

- **React Hooks**: Custom hooks for state management
- **Firebase Realtime Database**: Real-time data synchronization
- **Web Audio API**: Alarm sound generation
- **Browser Notifications API**: Native notification support
- **TypeScript**: Type safety and better development experience

### Data Flow

1. **Device heartbeat**: Devices send heartbeat signals to Firebase
2. **Offline detection**: Hook monitors heartbeat timestamps
3. **Alert generation**: Power failures trigger notifications
4. **User feedback**: Visual and audio alerts inform users
5. **Auto recovery**: Devices restore when power returns

## Usage Examples

### Basic Offline Detection

```typescript
import { useOfflineDetection } from "@/lib/useOfflineDetection";

function MyComponent() {
  const { isOffline, timeAgo } = useOfflineDetection(deviceLastSeen);
  
  return (
    <div>
      <span>Status: {isOffline ? "Offline" : "Online"}</span>
      <span>Last seen: {timeAgo}</span>
    </div>
  );
}
```

### Notifications

```typescript
import { useNotifications } from "@/lib/useNotifications";

function MyComponent() {
  const { addNotification, muteAlarm, unmuteAlarm } = useNotifications();
  
  const handlePowerFailure = () => {
    addNotification("Power failure detected", "error");
  };
  
  return (
    <div>
      <button onClick={handlePowerFailure}>Test Alert</button>
      <button onClick={muteAlarm}>Mute</button>
      <button onClick={unmuteAlarm}>Unmute</button>
    </div>
  );
}
```

## Benefits

1. **Proactive monitoring**: Users are immediately notified of issues
2. **Automatic recovery**: Systems restore themselves when power returns
3. **Rich user experience**: Multiple notification methods (visual, audio, browser)
4. **Scalable architecture**: Easy to extend and maintain
5. **Real-time updates**: Instant feedback on device status

## Future Enhancements

1. **SMS notifications**: Add SMS alerts for critical failures
2. **Email alerts**: Email notifications for extended outages
3. **Historical data**: Track and display offline history
4. **Predictive alerts**: Warn of potential power issues
5. **Multi-device coordination**: Coordinate responses across multiple devices

## Testing

The system includes a comprehensive test component (`OfflineTest.tsx`) that allows developers to:

- Simulate offline/online states
- Test notification functionality
- Verify alarm sounds and mute functionality
- Monitor real-time status updates

This ensures the system works correctly before deployment.