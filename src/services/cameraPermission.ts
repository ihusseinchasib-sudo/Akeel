// Camera Permission and Persistence Service for Akeel

const STORAGE_KEY_GRANTED = 'akeel_camera_permission_granted';
const STORAGE_KEY_REMEMBER = 'akeel_camera_remember_forever';

export type CameraStatus = 'granted' | 'prompt' | 'denied' | 'unknown';

/**
 * Check if the app is currently running inside an iframe (e.g. AI Studio preview)
 */
export function isRunningInIframe(): boolean {
  try {
    return window.self !== window.top;
  } catch (e) {
    return true;
  }
}

/**
 * Get direct standalone URL of the application
 */
export function getDirectAppUrl(): string {
  try {
    return window.location.href;
  } catch (e) {
    return '';
  }
}

/**
 * Check local storage to see if user has previously activated and remembered camera permission
 */
export function isCameraRemembered(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY_REMEMBER) === 'true';
  } catch (e) {
    return false;
  }
}

/**
 * Save camera permission status in persistent storage
 */
export function saveCameraPermissionGranted(): void {
  try {
    localStorage.setItem(STORAGE_KEY_GRANTED, 'true');
    localStorage.setItem(STORAGE_KEY_REMEMBER, 'true');
  } catch (e) {
    // ignore
  }
}

/**
 * Query the browser's native Permissions API if available
 */
export async function queryBrowserCameraPermission(): Promise<CameraStatus> {
  if (typeof navigator === 'undefined' || !navigator.permissions || !navigator.permissions.query) {
    return isCameraRemembered() ? 'granted' : 'unknown';
  }

  try {
    // Note: 'camera' as PermissionName is standard in modern Chromium/Firefox
    const result = await navigator.permissions.query({ name: 'camera' as PermissionName });
    if (result.state === 'granted') {
      saveCameraPermissionGranted();
      return 'granted';
    } else if (result.state === 'denied') {
      return 'denied';
    } else {
      // In 'prompt' state, check if we previously remembered it
      return isCameraRemembered() ? 'granted' : 'prompt';
    }
  } catch (err) {
    // Some browsers (like Safari) may throw on name: 'camera'
    return isCameraRemembered() ? 'granted' : 'unknown';
  }
}

/**
 * Actively request camera permission and persist it permanently
 */
export async function requestAndRememberCamera(): Promise<{ success: boolean; error?: string }> {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    return { success: false, error: 'الكاميرا غير مدعومة على هذا المتصفح' };
  }

  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: {
        facingMode: { ideal: 'environment' },
        width: { ideal: 1280 },
        height: { ideal: 720 },
      },
      audio: false,
    });

    // Permission granted! Save to storage
    saveCameraPermissionGranted();

    // Release the test tracks immediately so the camera LED/indicator doesn't stay on
    stream.getTracks().forEach((track) => {
      try {
        track.stop();
      } catch (e) {
        // ignore
      }
    });

    return { success: true };
  } catch (err: any) {
    console.warn('Camera request error:', err);
    return {
      success: false,
      error: err?.name === 'NotAllowedError' ? 'تم رفض الإذن من المتصفح' : 'تعذر فتح الكاميرا',
    };
  }
}

/**
 * Open app in new standalone tab to allow permanent browser storage without iframe constraints
 */
export function openAppInStandaloneTab(): void {
  try {
    const url = window.location.href;
    const newWindow = window.open(url, '_blank', 'noopener,noreferrer');
    if (!newWindow) {
      // If popup blocked, navigate top window if possible
      window.location.assign(url);
    }
  } catch (e) {
    // fallback
    window.location.href = window.location.href;
  }
}
