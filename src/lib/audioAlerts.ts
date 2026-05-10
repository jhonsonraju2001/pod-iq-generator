// Centralized audio alert system

let sirenAudio: HTMLAudioElement | null = null;
let deviceAlertAudio: HTMLAudioElement | null = null;
let warningAudio: HTMLAudioElement | null = null;
let silenceAudio: HTMLAudioElement | null = null;
let audioUnlocked = false;

const initAudio = () => {
  if (typeof window === "undefined") return;
  if (!sirenAudio) {
    sirenAudio = new Audio('/power_alarm.wav');
    sirenAudio.loop = true;
  }
  if (!deviceAlertAudio) {
    deviceAlertAudio = new Audio('/device_alarm.wav');
  }
  if (!warningAudio) {
    warningAudio = new Audio('/warning_beep.wav');
  }
  if (!silenceAudio) {
    silenceAudio = new Audio('/silence.wav');
    silenceAudio.loop = true;
  }
};

export const initAudioUnlock = () => {
  if (audioUnlocked || typeof window === "undefined") return;

  const unlock = () => {
    initAudio();
    if (sirenAudio) {
      sirenAudio.play().then(() => {
        sirenAudio!.pause();
        sirenAudio!.currentTime = 0;
      }).catch(() => {});
    }
    if (silenceAudio) {
      // Playing a continuous silent audio track prevents iOS/Android WebViews
      // from sleeping when the app is minimized into the background.
      silenceAudio.play().catch(() => {});
    }
    audioUnlocked = true;
    window.removeEventListener("click", unlock);
    window.removeEventListener("touchstart", unlock);
    window.removeEventListener("keydown", unlock);
    console.log("[AudioAlerts] Audio unlocked and background keep-alive started");
  };

  window.addEventListener("click", unlock, { once: false });
  window.addEventListener("touchstart", unlock, { once: false });
  window.addEventListener("keydown", unlock, { once: false });
};

export const isAudioUnlocked = () => audioUnlocked;

/** Soft chime — for restored/reconnected events */
export const playChimeSound = () => {
  initAudio();
  if (warningAudio) {
    warningAudio.currentTime = 0;
    warningAudio.play().catch(() => {});
  }
};

/** 2-second beep for power restoration */
export const playPowerRestoredLongBeep = () => {
  playChimeSound();
};

/** Alert beep — for power off, wifi disconnect */
export const playAlertBeep = () => {
  initAudio();
  if (deviceAlertAudio) {
    deviceAlertAudio.currentTime = 0;
    deviceAlertAudio.play().catch(() => {});
  }
};

/** Loud danger siren — loops until stopped */
const activeSirenPonds = new Set<string>();

export const startDangerSiren = (pondId: string = "default") => {
  activeSirenPonds.add(pondId);
  initAudio();
  if (sirenAudio && sirenAudio.paused) {
    sirenAudio.play().catch(() => {});
  }

  // Continuous vibration
  if ("vibrate" in navigator) {
    navigator.vibrate([500, 200, 500, 200, 500, 200, 500, 200, 500]);
    // Optionally we can keep vibrating via interval, but the audio loops.
  }
};

/** Stop the looping danger siren for a specific pond */
export const stopDangerSiren = (pondId: string = "default") => {
  activeSirenPonds.delete(pondId);
  
  if (activeSirenPonds.size === 0) {
    if (sirenAudio) {
      sirenAudio.pause();
      sirenAudio.currentTime = 0;
    }
    if ("vibrate" in navigator) {
      navigator.vibrate(0);
    }
  }
};

/** Short vibration for normal alerts */
export const vibrateShort = () => {
  if ("vibrate" in navigator) navigator.vibrate(200);
};

/** Continuous vibration pattern */
export const vibrateContinuous = () => {
  if ("vibrate" in navigator) navigator.vibrate([500, 200, 500, 200, 500, 200, 500]);
};

export const isSirenPlaying = () => {
  return sirenAudio ? !sirenAudio.paused : false;
};
