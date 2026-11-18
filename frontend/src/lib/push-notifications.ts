import { Capacitor } from "@capacitor/core";
import {
  PushNotifications,
  type ActionPerformed,
  type PushNotificationSchema,
  type Token,
} from "@capacitor/push-notifications";
import { Haptics, NotificationType } from "@capacitor/haptics";
import { toast } from "sonner";
import { djangoApi } from "./api";

export const NOTIFICATION_CHANNEL_ID = "aaba_trade_alerts_v2";

let listenersRegistered = false;

/**
 * Synthesizes an audible trade notification alert sound via Web Audio API.
 * Works across desktop, mobile browser, and native Capacitor WebView.
 */
export function playNotificationSound() {
  if (typeof window === "undefined") return;
  try {
    const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioContextClass) return;
    const ctx = new AudioContextClass();
    if (ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = "sine";
    osc.frequency.setValueAtTime(587.33, ctx.currentTime); // D5
    osc.frequency.setValueAtTime(880, ctx.currentTime + 0.12); // A5

    gain.gain.setValueAtTime(0.3, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.4);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start();
    osc.stop(ctx.currentTime + 0.4);
  } catch {
    // Ignore audio context restriction errors
  }
}

/**
 * Triggers native haptic vibration pulse on mobile device.
 */
export async function triggerHapticAlert() {
  if (!Capacitor.isNativePlatform()) return;
  try {
    await Haptics.notification({ type: NotificationType.Success });
  } catch {
    // Ignore
  }
}

/**
 * Configure Android Push Notification Channel with HIGH IMPORTANCE
 * High importance is strictly required on Android 8+ for notifications to
 * pop up as a heads-up banner over other apps when the app is in background or closed.
 *
 * NOTE: Do NOT pass `sound: "default"`. Capacitor looks for `res/raw/default` when `sound` is provided.
 * Leaving `sound` omitted allows Android OS to assign the phone's actual default notification ringtone.
 */
export async function setupPushNotificationChannel() {
  if (!Capacitor.isNativePlatform() || Capacitor.getPlatform() !== "android") {
    return;
  }

  try {
    // Delete legacy channel with broken sound configuration if it exists
    try {
      await PushNotifications.deleteChannel({ id: "aaba_trade_alerts" });
    } catch {
      // Ignore cleanup error if channel does not exist
    }

    // Create fresh channel. Without `sound` specified, Android uses Settings.System.DEFAULT_NOTIFICATION_URI
    await PushNotifications.createChannel({
      id: NOTIFICATION_CHANNEL_ID,
      name: "AABA Trade Alerts",
      description: "Critical notifications for RFQs, quotations, counter-offers, and deal acceptance",
      importance: 5, // IMPORTANCE_HIGH (Heads-up pop-up alert + sound)
      visibility: 1, // VISIBILITY_PUBLIC
      vibration: true,
      lights: true,
      lightColor: "#D4AF37", // Gold brand accent
    });
    console.log("[PushNotifications] Channel created successfully with default sound:", NOTIFICATION_CHANNEL_ID);
  } catch (err) {
    console.warn("[PushNotifications] Failed to create notification channel:", err);
  }
}

/**
 * Check current push notification permission status without prompting the user.
 */
export async function getPushPermissionStatus(): Promise<"granted" | "denied" | "prompt"> {
  if (!Capacitor.isNativePlatform()) return "denied";
  try {
    const permStatus = await PushNotifications.checkPermissions();
    if (permStatus.receive === "granted") return "granted";
    if (permStatus.receive === "denied") return "denied";
    return "prompt";
  } catch {
    return "denied";
  }
}

/**
 * Synchronize the device's FCM push token to the backend profile.
 * Call this whenever user logs in, opens app, or grants push permission.
 */
export async function syncDeviceFcmToken(): Promise<boolean> {
  if (typeof window === "undefined") return false;

  const cachedToken = localStorage.getItem("aaba_fcm_token");
  if (cachedToken) {
    try {
      await djangoApi.auth.updateFcmToken(cachedToken);
      console.log("[PushNotifications] Synced cached FCM token to backend");
      return true;
    } catch (err) {
      console.warn("[PushNotifications] Could not sync cached token:", err);
    }
  }

  if (Capacitor.isNativePlatform()) {
    try {
      const status = await getPushPermissionStatus();
      if (status === "granted") {
        await PushNotifications.register();
      }
    } catch (err) {
      console.warn("[PushNotifications] Register check error:", err);
    }
  }

  return false;
}

/**
 * Register push notification listeners (foreground alerts, notification click routing).
 * DOES NOT prompt the user for permission.
 */
export async function setupPushNotificationListeners(onNavigate?: (path: string) => void) {
  if (!Capacitor.isNativePlatform()) return;
  if (listenersRegistered) return;
  listenersRegistered = true;

  try {
    await setupPushNotificationChannel();

    // 1. Listen for device token registration
    await PushNotifications.addListener("registration", async (token: Token) => {
      console.log("[PushNotifications] FCM Registration Token received:", token.value);
      if (typeof window !== "undefined") {
        localStorage.setItem("aaba_fcm_token", token.value);
        window.dispatchEvent(new CustomEvent("aaba_fcm_token_received", { detail: token.value }));
      }
      try {
        await djangoApi.auth.updateFcmToken(token.value);
      } catch (err) {
        console.warn("[PushNotifications] Notice: token saved locally, will sync when user logs in:", err);
      }
    });

    // 2. Handle registration errors
    await PushNotifications.addListener("registrationError", (error: unknown) => {
      console.error("[PushNotifications] Error on registration:", JSON.stringify(error));
    });

    // 3. Handle foreground push notification reception (Pop-up on phone while using app!)
    await PushNotifications.addListener(
      "pushNotificationReceived",
      async (notification: PushNotificationSchema) => {
        console.log("[PushNotifications] Notification received in foreground:", notification);
        playNotificationSound();
        await triggerHapticAlert();

        const title = notification.title || "AABA Trade Alert";
        const body = notification.body || "You have a new trade notification.";
        const targetLink = notification.data?.link || notification.data?.url || "/notifications";

        toast.info(title, {
          action: {
            label: "View",
            onClick: () => {
              if (onNavigate && targetLink) {
                onNavigate(targetLink);
              } else if (typeof window !== "undefined") {
                window.location.href = targetLink;
              }
            },
          },
          duration: 5000,
        });
      },
    );

    // 4. Handle notification click / tap action (User tapped the status bar pop-up)
    await PushNotifications.addListener(
      "pushNotificationActionPerformed",
      (action: ActionPerformed) => {
        console.log("[PushNotifications] Notification tapped by user:", action);
        const data = action.notification.data;
        const targetLink = data?.link || data?.url;
        if (targetLink && typeof targetLink === "string" && onNavigate) {
          onNavigate(targetLink);
        }
      },
    );

    // If already granted in a previous session, silently register with FCM
    const status = await getPushPermissionStatus();
    if (status === "granted") {
      await PushNotifications.register();
    }
  } catch (err) {
    console.error("[PushNotifications] Listener setup error:", err);
  }
}

/**
 * Request OS push notification permission explicitly when the user clicks 'Enable' in our custom UI.
 * Returns true if granted.
 */
export async function requestPushPermissionAndRegister(): Promise<boolean> {
  if (!Capacitor.isNativePlatform()) return false;

  try {
    const permStatus = await PushNotifications.requestPermissions();
    if (permStatus.receive === "granted") {
      await PushNotifications.register();
      // Silently sync immediately
      setTimeout(() => {
        syncDeviceFcmToken();
      }, 500);
      return true;
    }
    return false;
  } catch (err) {
    console.error("[PushNotifications] Permission request error:", err);
    return false;
  }
}

/** Legacy alias */
export const initPushNotifications = setupPushNotificationListeners;
