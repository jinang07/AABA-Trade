import { useState, useEffect } from "react";
import aabaLogo from "@/assets/aaba-logo.webp";
import { cn } from "@/lib/utils";
import { Capacitor } from "@capacitor/core";
import { SplashScreen } from "@capacitor/splash-screen";

interface AppSplashScreenProps {
  /**
   * If true, renders as an inline full-page container (e.g. inside WorkspaceShell)
   * If false, renders as a fixed overlay over the entire screen on fresh app start
   */
  inline?: boolean;
  /**
   * Optional custom status message at bottom
   */
  message?: string;
  /**
   * Minimum time in milliseconds to display the splash screen on fresh start (default: 1500ms)
   */
  minDuration?: number;
  /**
   * Callback invoked when the splash screen has completed its fade-out
   */
  onFinish?: () => void;
  /**
   * External loading signal. If provided, splash screen will wait until isLoading is false AND minDuration has elapsed
   */
  isLoading?: boolean;
}

export function AppSplashScreen({
  inline = false,
  message = "AUTHENTICATING",
  minDuration = 1400,
  onFinish,
  isLoading = false,
}: AppSplashScreenProps) {
  const [isFadingOut, setIsFadingOut] = useState(false);

  useEffect(() => {
    if (typeof window !== "undefined" && Capacitor.isNativePlatform()) {
      SplashScreen.hide().catch(() => {});
    }
  }, []);

  useEffect(() => {
    if (inline) return;

    const startTime = Date.now();
    let finishTimeout: any = null;
    let fadeTimeout: any = null;

    const checkCompletion = () => {
      const elapsed = Date.now() - startTime;
      const remaining = Math.max(0, minDuration - elapsed);

      finishTimeout = setTimeout(() => {
        if (!isLoading) {
          setIsFadingOut(true);
          fadeTimeout = setTimeout(() => {
            onFinish?.();
          }, 380);
        } else {
          const poll = setInterval(() => {
            if (!isLoading) {
              clearInterval(poll);
              setIsFadingOut(true);
              setTimeout(() => {
                onFinish?.();
              }, 380);
            }
          }, 100);
        }
      }, remaining);
    };

    checkCompletion();

    return () => {
      if (finishTimeout) clearTimeout(finishTimeout);
      if (fadeTimeout) clearTimeout(fadeTimeout);
    };
  }, [minDuration, isLoading, inline, onFinish]);

  const containerClasses = inline
    ? "min-h-screen w-full flex flex-col items-center justify-between p-6 text-center select-none bg-white"
    : cn(
        "fixed inset-0 z-[999999] flex flex-col items-center justify-between p-6 text-center select-none bg-white transition-opacity duration-380 ease-out",
        isFadingOut ? "opacity-0 pointer-events-none" : "opacity-100",
      );

  return (
    <div
      className={containerClasses}
      style={{
        background: "linear-gradient(180deg, #ffffff 0%, #f8fafc 100%)",
        paddingTop: "calc(env(safe-area-inset-top, 0px) + 2rem)",
        paddingBottom: "calc(env(safe-area-inset-bottom, 0px) + 2.5rem)",
      }}
      aria-live="polite"
      aria-busy={!isFadingOut}
    >
      {/* Top placeholder for balance */}
      <div className="h-6 w-full" />

      {/* Main Center Content */}
      <div className="flex flex-col items-center w-full max-w-sm px-4">
        {/* Rounded White Card with Logo */}
        <div className="w-64 sm:w-72 h-36 sm:h-40 rounded-[28px] bg-white shadow-[0_16px_40px_rgba(15,23,42,0.08)] ring-1 ring-slate-100/80 flex items-center justify-center p-6 mb-7 sm:mb-9 transition-transform duration-500 ease-out">
          <img
            src={aabaLogo}
            alt="Afro Arab Business Association"
            className="w-full h-full object-contain filter drop-shadow-2xs"
          />
        </div>

        {/* Brand Heading */}
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-wide text-[#173a6a] uppercase">
          AFRO ARAB
        </h1>

        {/* Separator Row: Orange Line — BUSINESS ASSOCIATION — Orange Line */}
        <div className="flex items-center justify-center gap-3 w-full max-w-xs mt-3.5">
          <span className="h-[2px] w-9 sm:w-11 bg-[#e58a22] rounded-full shrink-0" />
          <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.24em] text-[#556987] whitespace-nowrap">
            BUSINESS ASSOCIATION
          </span>
          <span className="h-[2px] w-9 sm:w-11 bg-[#e58a22] rounded-full shrink-0" />
        </div>

        {/* Global Tagline */}
        <p className="mt-8 sm:mt-10 text-[10px] sm:text-[11px] font-medium italic uppercase tracking-[0.24em] text-[#94a3b8]">
          CONNECTING OPPORTUNITIES GLOBALLY
        </p>
      </div>

      {/* Bottom Status / Authenticating */}
      <div className="flex items-center justify-center gap-2 text-[10px] sm:text-[11px] font-semibold uppercase tracking-[0.22em] text-[#94a3b8]">
        <span>{message}</span>
        <span className="inline-flex gap-1 items-center pb-0.5">
          <span className="size-1 rounded-full bg-[#173a6a] animate-bounce [animation-delay:-0.3s]" />
          <span className="size-1 rounded-full bg-[#173a6a] animate-bounce [animation-delay:-0.15s]" />
          <span className="size-1 rounded-full bg-[#173a6a] animate-bounce" />
        </span>
      </div>
    </div>
  );
}
