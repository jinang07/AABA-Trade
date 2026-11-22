import { useEffect, useState } from "react";
import { Capacitor } from "@capacitor/core";
import { toast } from "sonner";
import { useProfile } from "@/lib/auth";
import {
  getPushPermissionStatus,
  requestPushPermissionAndRegister,
} from "@/lib/push-notifications";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { BellRing, ShieldCheck, Zap, ArrowRight, X } from "lucide-react";

const DISMISS_KEY = "aaba_push_prompt_dismissed_until";

export function NotificationPromptModal() {
  const { data: profile } = useProfile();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    // 1. Only show for authenticated users
    if (!profile?.id) {
      setOpen(false);
      return;
    }

    // 2. Only show on native mobile devices (Android / iOS)
    if (!Capacitor.isNativePlatform()) {
      return;
    }

    // Check if user just logged in or registered in this session
    const justLoggedIn = typeof window !== "undefined" && sessionStorage.getItem("aaba_just_logged_in") === "true";

    // 3. Check if user already dismissed recently (unless they just freshly logged in or registered)
    if (!justLoggedIn) {
      try {
        const dismissedUntil = localStorage.getItem(DISMISS_KEY);
        if (dismissedUntil && Number(dismissedUntil) > Date.now()) {
          return;
        }
      } catch {
        // Ignore localStorage errors
      }
    }

    // 4. Check if permission is already granted or denied
    let timer: any;
    getPushPermissionStatus().then((status) => {
      if (status === "prompt") {
        if (justLoggedIn) {
          sessionStorage.removeItem("aaba_just_logged_in");
        }
        // Delay slightly after login/registration so the user lands comfortably on their screen
        timer = setTimeout(() => {
          setOpen(true);
        }, 800);
      }
    });

    return () => {
      if (timer) clearTimeout(timer);
    };
  }, [profile?.id]);

  async function handleEnable() {
    setLoading(true);
    try {
      const granted = await requestPushPermissionAndRegister();
      if (granted) {
        setOpen(false);
        toast.success("Real-time Deal Alerts Activated!", {
          description: "You will now receive instant push updates for RFQs, quotations, and counter offers.",
        });
      } else {
        setOpen(false);
        toast.info("Notifications not enabled", {
          description: "You can turn them on anytime in your device settings.",
        });
      }
    } catch (err: any) {
      toast.error(err?.message || "Could not enable notifications");
    } finally {
      setLoading(false);
    }
  }

  function handleDismiss() {
    try {
      // Don't ask again for 7 days
      const sevenDays = Date.now() + 7 * 24 * 60 * 60 * 1000;
      localStorage.setItem(DISMISS_KEY, String(sevenDays));
    } catch {
      // Ignore
    }
    setOpen(false);
  }

  if (!open || !profile) return null;

  const isSupplier = profile.role === "supplier";

  return (
    <Dialog open={open} onOpenChange={(val) => !val && handleDismiss()}>
      <DialogContent className="max-w-md border-border bg-card text-card-foreground p-6 shadow-2xl rounded-2xl">
        <DialogHeader className="space-y-3 text-center sm:text-left">
          <div className="mx-auto sm:mx-0 flex size-14 items-center justify-center rounded-2xl bg-saffron/15 text-saffron border border-saffron/30 shadow-inner">
            <BellRing className="size-7 animate-bounce" />
          </div>

          <DialogTitle className="text-xl font-bold tracking-tight text-foreground">
            Stay Updated on Trade Deals
          </DialogTitle>

          <DialogDescription className="text-sm text-muted-foreground leading-relaxed">
            {isSupplier
              ? "Never miss a high-value export lead. Receive immediate alerts when African & Arab importers post RFQs matching your products, counter terms, or finalize deals."
              : "Never miss a supplier quotation. Get instant alerts when vetted Indian manufacturers submit FOB/CIF quotes or counter your delivery terms."}
          </DialogDescription>
        </DialogHeader>

        <div className="my-2 space-y-2.5 rounded-xl bg-muted/40 p-3.5 border border-border/60 text-xs">
          <div className="flex items-center gap-2 text-foreground font-medium">
            <Zap className="size-4 text-saffron shrink-0" />
            <span>Instant alerts for new quotes & counter proposals</span>
          </div>
          <div className="flex items-center gap-2 text-foreground font-medium">
            <ShieldCheck className="size-4 text-emerald-500 shrink-0" />
            <span>Deal finalization & contact unmasking notifications</span>
          </div>
        </div>

        <div className="mt-4 flex flex-col gap-2.5 sm:flex-row-reverse sm:justify-end">
          <Button
            type="button"
            onClick={handleEnable}
            disabled={loading}
            className="w-full sm:w-auto bg-saffron text-saffron-foreground hover:bg-saffron/90 font-bold shadow-md cursor-pointer"
          >
            {loading ? "Activating…" : "Enable Push Alerts"}
            {!loading && <ArrowRight className="ml-1.5 size-4" />}
          </Button>

          <Button
            type="button"
            variant="ghost"
            onClick={handleDismiss}
            disabled={loading}
            className="w-full sm:w-auto text-muted-foreground hover:text-foreground cursor-pointer"
          >
            Maybe Later
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
