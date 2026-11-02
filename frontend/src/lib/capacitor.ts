import { Capacitor } from "@capacitor/core";
import { StatusBar, Style } from "@capacitor/status-bar";
import { SplashScreen } from "@capacitor/splash-screen";
import { Haptics, ImpactStyle, NotificationType } from "@capacitor/haptics";
import { Keyboard } from "@capacitor/keyboard";
import { App } from "@capacitor/app";
import { toast } from "sonner";

export const isNative = Capacitor.isNativePlatform();
export const getPlatform = () => Capacitor.getPlatform();

let lastBackPressTime = 0;

/**
 * Initialize native device features (status bar, splash screen, keyboard, back button)
 */
export async function initNativeFeatures() {
  if (!isNative) return;

  try {
    // Configure status bar
    try {
      await StatusBar.setOverlaysWebView({ overlay: false });
    } catch {
      // Handled gracefully via CSS safe-area-inset-top
    }
    await StatusBar.setStyle({ style: Style.Dark });
    await StatusBar.setBackgroundColor({ color: "#061834" });

    // Hide splash screen smoothly after app is mounted
    setTimeout(async () => {
      await SplashScreen.hide();
    }, 500);

    // Set keyboard accessory bar behavior
    if (Capacitor.getPlatform() === "ios") {
      await Keyboard.setAccessoryBarVisible({ isVisible: true });
    }

    // Handle Android system back button / gesture
    if (Capacitor.getPlatform() === "android") {
      App.addListener("backButton", ({ canGoBack }) => {
        // 1. If an open modal or dialog is present, close the topmost one
        const modalCloseButtons = document.querySelectorAll<HTMLButtonElement>(
          '[role="dialog"] button[aria-label="Close"], [role="alertdialog"] button[aria-label="Close"], [data-state="open"] button.close-modal'
        );
        if (modalCloseButtons.length > 0) {
          modalCloseButtons[modalCloseButtons.length - 1].click();
          return;
        }

        const currentPath = window.location.pathname.replace(/\/$/, "");
        const isRootScreen =
          currentPath === "" ||
          currentPath === "/workspace" ||
          currentPath === "/index.html";

        // 2. If we are on a secondary/detail screen or history exists, navigate backward
        if (!isRootScreen && (canGoBack || window.history.length > 1)) {
          window.history.back();
          return;
        }

        // 3. If on root screen, require a double press within 2 seconds to exit
        const now = Date.now();
        if (now - lastBackPressTime < 2000) {
          App.exitApp();
        } else {
          lastBackPressTime = now;
          toast("Press back again to exit", { duration: 1800 });
        }
      });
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
