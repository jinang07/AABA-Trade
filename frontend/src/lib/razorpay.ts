import { djangoApi } from "@/lib/api";
import { Capacitor } from "@capacitor/core";
import { toast } from "sonner";
import type { QueryClient } from "@tanstack/react-query";

export function loadRazorpayScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if (typeof window === "undefined") return resolve(false);
    if ((window as any).Razorpay) return resolve(true);

    let done = false;
    const finish = (ok: boolean) => {
      if (done) return;
      done = true;
      resolve(ok && Boolean((window as any).Razorpay));
    };

    const timer = setTimeout(() => {
      finish(Boolean((window as any).Razorpay));
    }, 3500);

    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://checkout.razorpay.com/v1/checkout.js"]',
    );
    if (existing) {
      if ((window as any).Razorpay) {
        clearTimeout(timer);
        return finish(true);
      }
      existing.addEventListener("load", () => {
        clearTimeout(timer);
        finish(true);
      });
      existing.addEventListener("error", () => {
        clearTimeout(timer);
        finish(false);
      });
      return;
    }

    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => {
      clearTimeout(timer);
      finish(true);
    };
    script.onerror = () => {
      clearTimeout(timer);
      finish(false);
    };
    document.head.appendChild(script);
  });
}

export interface LaunchPaymentOptions {
  plan: "single" | "annual";
  rfqId?: string;
  rfqTitle?: string;
  profile: any;
  queryClient: QueryClient;
  onSuccess?: () => void;
  onPaymentLinkSent?: () => void;
  onDismiss?: () => void;
  onError?: (err: any) => void;
}

export async function launchRazorpayPayment({
  plan,
  rfqId,
  rfqTitle,
  profile,
  queryClient,
  onSuccess,
  onPaymentLinkSent,
  onDismiss,
  onError,
}: LaunchPaymentOptions): Promise<boolean> {
  try {
    // On Android/iOS native apps, use IndiaMART-style B2B Payment Link via Email & SMS
    // instead of in-app Razorpay checkout (Play Store & App Store policy compliance).
    if (Capacitor.isNativePlatform()) {
      const linkRes = await djangoApi.payments.createPaymentLink({
        plan,
        rfq_id: rfqId,
      });

      if (linkRes.error || !linkRes.payment_link_id) {
        throw new Error(linkRes.error || "Failed to send payment link.");
      }

      const targets = [linkRes.sent_to_email, linkRes.sent_to_phone].filter(Boolean).join(" & ");
      toast.success("Payment Link Sent!", {
        description: targets
          ? `Sent to ${targets}. Complete the payment from your Email or SMS to activate automatically.`
          : "Payment link sent to your registered contact. Your plan will activate automatically once paid.",
        duration: 7000,
      });

      onPaymentLinkSent?.();
      onDismiss?.();
      return true;
    }

    // 1. Create order on backend via Razorpay integration (Web)
    const orderRes = await djangoApi.payments.createOrder({
      plan,
      rfq_id: rfqId,
    });

    if (orderRes.error || !orderRes.order_id) {
      throw new Error(orderRes.error || "Failed to initialize payment order.");
    }

    // 2. Ensure Razorpay checkout script is loaded
    await loadRazorpayScript();
    const RazorpayCtor = (window as any).Razorpay;

    if (!RazorpayCtor) {
      // Offline / sandbox fallback
      toast.info("Processing test payment in Sandbox mode…");
      const verifyRes = await djangoApi.payments.verifyPayment({
        razorpay_order_id: orderRes.order_id,
        razorpay_payment_id: "pay_test_sandbox_" + Math.random().toString(36).substring(2, 9),
        plan,
        rfq_id: rfqId,
      });

      if (verifyRes.error) {
        throw new Error(verifyRes.error);
      }

      await queryClient.invalidateQueries();
      onSuccess?.();
      return true;
    }

    // 3. Open Razorpay Checkout
    return new Promise((resolve) => {
      const options = {
        key: orderRes.key_id,
        amount: orderRes.amount,
        currency: orderRes.currency || "INR",
        name: "Afro Arab Business Association",
        description:
          plan === "annual"
            ? "AABA Pro Annual Subscription (1 Year)"
            : `Single Lead Unlock Pass (${rfqTitle || "Requirement"})`,
        order_id: orderRes.order_id,
        prefill: {
          name: profile?.contact_name || profile?.company_name || "AABA Member",
          email: profile?.email || "billing@aaba.com",
          contact: (profile?.phone && profile.phone.trim().length >= 10) ? profile.phone.trim() : "9876543210",
        },
        method: {
          upi: true,
          card: true,
          netbanking: true,
          wallet: true,
          emi: true,
          paylater: true,
        },
        notes: {
          plan,
          rfq_id: rfqId || "",
          webview_intent: "true",
        },
        webview_intent: true,
        theme: {
          color: "#0f172a", // AABA Navy
        },
        handler: async function (rpResponse: any) {
          try {
            const verifyRes = await djangoApi.payments.verifyPayment({
              razorpay_order_id: rpResponse.razorpay_order_id,
              razorpay_payment_id: rpResponse.razorpay_payment_id,
              razorpay_signature: rpResponse.razorpay_signature,
              plan,
              rfq_id: rfqId,
            });

            if (verifyRes.error) {
              toast.error(verifyRes.error || "Payment verification failed.");
              resolve(false);
              return;
            }

            await queryClient.invalidateQueries();
            onSuccess?.();
            resolve(true);
          } catch (err: any) {
            toast.error(err.message || "Payment verification failed.");
            onError?.(err);
            resolve(false);
          }
        },
        modal: {
          ondismiss: function () {
            toast.info("Payment cancelled.");
            onDismiss?.();
            resolve(false);
          },
        },
      };

      const rzpInstance = new RazorpayCtor(options);
      rzpInstance.on("payment.failed", function (failRes: any) {
        toast.error(failRes.error?.description || "Payment failed. Please try again.");
        onError?.(failRes.error);
        resolve(false);
      });
      rzpInstance.open();
    });
  } catch (err: any) {
    toast.error(err.message || "Failed to initiate payment.");
    onError?.(err);
    return false;
  }
}
