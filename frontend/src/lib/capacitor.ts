import { Capacitor } from "@capacitor/core";
import { StatusBar, Style } from "@capacitor/status-bar";
import { SplashScreen } from "@capacitor/splash-screen";
import { Haptics, ImpactStyle, NotificationType } from "@capacitor/haptics";
import { Keyboard } from "@capacitor/keyboard";

export const isNative = Capacitor.isNativePlatform();
export const getPlatform = () => Capacitor.getPlatform();

/**
 * Initialize native device features (status bar, splash screen, keyboard)
 */
export async function initNativeFeatures() {
  if (!isNative) return;

  try {
    // Configure status bar
    await StatusBar.setStyle({ style: Style.Dark });
    await StatusBar.setBackgroundColor({ color: "#061834" });

    // Hide splash screen smoothly after app is mounted
    setTimeout(async () => {
      await SplashScreen.hide({ fadeOutDuration: 300 });
    }, 500);

    // Set keyboard accessory bar behavior
    if (Capacitor.getPlatform() === "ios") {
      await Keyboard.setAccessoryBarVisible({ isVisible: true });
    }
  } catch (err) {
    console.warn("Native initialization skipped/failed:", err);
  }
}

/**
 * Trigger light haptic feedback on button clicks or interactions
 */
export async function triggerHaptic(
  type: "light" | "medium" | "heavy" | "success" | "warning" | "error" = "light",
) {
  if (!isNative) return;

  try {
    if (type === "light") {
      await Haptics.impact({ style: ImpactStyle.Light });
    } else if (type === "medium") {
      await Haptics.impact({ style: ImpactStyle.Medium });
    } else if (type === "heavy") {
      await Haptics.impact({ style: ImpactStyle.Heavy });
    } else if (type === "success") {
      await Haptics.notification({ type: NotificationType.Success });
    } else if (type === "warning") {
      await Haptics.notification({ type: NotificationType.Warning });
    } else if (type === "error") {
      await Haptics.notification({ type: NotificationType.Error });
    }
  } catch {
    // Haptics unavailable on web/simulator without error
  }
}
