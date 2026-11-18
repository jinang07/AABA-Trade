import { createFileRoute, Link, useNavigate, redirect } from "@tanstack/react-router";

import { useQueryClient } from "@tanstack/react-query";

import { useState, useEffect } from "react";

import { toast } from "sonner";

import { djangoApi } from "@/lib/api";

import { Button } from "@/components/ui/button";

import { Input } from "@/components/ui/input";

import { Label } from "@/components/ui/label";

import { Textarea } from "@/components/ui/textarea";

import { BrandLockup } from "@/components/aaba/Brand";

import { INDUSTRIES } from "@/lib/aaba";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

import { cn } from "@/lib/utils";
import { requestPushPermissionAndRegister } from "@/lib/push-notifications";
import { Capacitor } from "@capacitor/core";

import { Eye, EyeOff, Phone, MessageSquare, ArrowLeft, Mail, CheckCircle2 } from "lucide-react";

type Search = { mode?: "signin" | "signup" | "forgot"; role?: "buyer" | "supplier" };

export const Route = createFileRoute("/auth")({
  validateSearch: (search: Record<string, unknown>): Search => ({
    mode:
      search["mode"] === "signup" ? "signup" : search["mode"] === "forgot" ? "forgot" : "signin",

    role: search["role"] === "supplier" ? "supplier" : "buyer",
  }),

  beforeLoad: async () => {
    const { data } = await djangoApi.auth.getUser();

    if (data.user) {
      throw redirect({ to: "/workspace" });
    }
  },

  head: () => ({
    meta: [
      { title: "Sign in — AABA trade platform" },

      {
        name: "description",

        content:
          "Sign in or create an AABA account as an Indian exporter or an African / Arab importer.",
      },

      { property: "og:title", content: "Sign in — AABA trade platform" },

      {
        property: "og:description",

        content: "Access your AABA buyer or supplier workspace.",
      },
    ],
  }),

  component: AuthPage,
});

function AuthPage() {
  const search = Route.useSearch();

  const navigate = useNavigate();

  const queryClient = useQueryClient();

  const [mode, setMode] = useState<"signin" | "signup" | "forgot">(search.mode ?? "signin");

  const [role, setRole] = useState<"buyer" | "supplier">(search.role ?? "buyer");

  const [email, setEmail] = useState("");

  const [password, setPassword] = useState("");

  const [showPassword, setShowPassword] = useState(false);

  const [company, setCompany] = useState("");

  const [contact, setContact] = useState("");

  const [phone, setPhone] = useState("");

  const [whatsapp, setWhatsapp] = useState("");

  const [country, setCountry] = useState("");

  const [city, setCity] = useState("");

  const [industry, setIndustry] = useState<string>(INDUSTRIES[0]);

  const [customIndustry, setCustomIndustry] = useState("");

  const [about, setAbout] = useState("");

  const [busy, setBusy] = useState(false);

  // Forgot password flow state

  const [forgotStep, setForgotStep] = useState<1 | 2 | 3>(1);

  const [forgotEmail, setForgotEmail] = useState("");

  const [forgotOtp, setForgotOtp] = useState("");

  const [newPassword, setNewPassword] = useState("");

  const [confirmPassword, setConfirmPassword] = useState("");

  const [showNewPassword, setShowNewPassword] = useState(false);

  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [resendTimer, setResendTimer] = useState(0);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const token = localStorage.getItem("aaba_auth_token");

      if (token) {
        navigate({ to: "/workspace", replace: true });
      }
    }
  }, [navigate]);

  useEffect(() => {
    if (resendTimer <= 0) return;

    const timer = setInterval(() => {
      setResendTimer((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);

    return () => clearInterval(timer);
  }, [resendTimer]);

  async function handleRequestOtp(e?: React.FormEvent) {
    if (e) e.preventDefault();

    const cleanEmail = forgotEmail.trim().toLowerCase();

    if (!cleanEmail) {
      toast.error("Please enter your work email.");

      return;
    }

    setBusy(true);

    try {
      const res = await djangoApi.auth.requestPasswordResetOTP(cleanEmail);

      if (!res.success) {
        toast.error(res.error || "Failed to send OTP code.");

        return;
      }

      toast.success(res.message || "6-digit verification code sent to your email!");

      setForgotOtp("");

      setForgotStep(2);

      setResendTimer(60);
    } catch (err: any) {
      toast.error(err.message || "Failed to request OTP.");
    } finally {
      setBusy(false);
    }
  }

  async function handleVerifyOtp(e: React.FormEvent) {
    e.preventDefault();

    const cleanEmail = forgotEmail.trim().toLowerCase();

    const cleanOtp = forgotOtp.trim();

    if (cleanOtp.length !== 6) {
      toast.error("Please enter the complete 6-digit verification code.");

      return;
    }

    setBusy(true);

    try {
      const res = await djangoApi.auth.verifyPasswordResetOTP(cleanEmail, cleanOtp);

      if (!res.valid) {
        toast.error(res.error || "Invalid or expired verification code.");

        return;
      }

      toast.success("Verification code confirmed! Choose a new password.");

      setForgotStep(3);
    } catch (err: any) {
      toast.error(err.message || "Failed to verify code.");
    } finally {
      setBusy(false);
    }
  }

  async function handleResetPassword(e: React.FormEvent) {
    e.preventDefault();

    if (newPassword.length < 6) {
      toast.error("Password must be at least 6 characters long.");

      return;
    }

    if (newPassword !== confirmPassword) {
      toast.error("Passwords do not match.");

      return;
    }

    setBusy(true);

    const cleanEmail = forgotEmail.trim().toLowerCase();

    const cleanOtp = forgotOtp.trim();

    try {
      const res = await djangoApi.auth.resetPasswordWithOTP(cleanEmail, cleanOtp, newPassword);

      if (!res.success) {
        toast.error(res.error || "Failed to reset password.");

        return;
      }

      toast.success("Password successfully updated! Please sign in with your new password.");

      setEmail(cleanEmail);

      setPassword("");

      setForgotOtp("");

      setNewPassword("");

      setConfirmPassword("");

      setForgotStep(1);

      setMode("signin");
    } catch (err: any) {
      toast.error(err.message || "Failed to update password.");
    } finally {
      setBusy(false);
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();

    setBusy(true);

    const cleanEmail = email.trim().toLowerCase();

    try {
      if (mode === "signin") {
        const { data, error } = await djangoApi.auth.signInWithPassword({
          email: cleanEmail,
          password,
        });

        if (error) throw error;

        sessionStorage.setItem("aaba_just_logged_in", "true");
        if (Capacitor.isNativePlatform()) {
          requestPushPermissionAndRegister().catch(() => {});
        }

        if (data?.user) {
          queryClient.setQueryData(["auth-user"], data.user);
        }

        if (data?.profile) {
          queryClient.setQueryData(["profile"], data.profile);
        }

        await queryClient.invalidateQueries();

        navigate({ to: "/workspace", replace: true });

        return;
      }

      if (mode === "signup" && industry === "Others" && !customIndustry.trim()) {
        toast.error("Please specify your custom industry.");

        setBusy(false);

        return;
      }

      const finalIndustry =
        industry === "Others" && customIndustry.trim() ? customIndustry.trim() : industry;

      const { data, error } = await djangoApi.auth.signUp({
        email: cleanEmail,

        password,

        role,

        company_name: company.trim(),

        contact_name: contact.trim(),

        phone: phone.trim() || undefined,

        whatsapp: whatsapp.trim() || phone.trim() || undefined,

        country: country.trim() || undefined,

        city: city.trim() || undefined,

        about:
          about.trim() ||
          `Verified ${role === "buyer" ? "importer" : "exporter"} based in ${city || country || "international market"}.`,

        industry_categories: finalIndustry ? [finalIndustry] : [],
      });

      if (error) throw error;

      sessionStorage.setItem("aaba_just_logged_in", "true");
        if (Capacitor.isNativePlatform()) {
          requestPushPermissionAndRegister().catch(() => {});
        }

      if (data?.user) {
        queryClient.setQueryData(["auth-user"], data.user);
      }

      if (data?.profile) {
        queryClient.setQueryData(["profile"], data.profile);
      }

      await queryClient.invalidateQueries();

      toast.success("Welcome to AABA! Your business account is ready.");

      navigate({ to: "/workspace", replace: true });
    } catch (err: any) {
      const msg = err instanceof Error ? err.message : String(err || "Something went wrong");

      toast.error(msg);

      if (msg.toLowerCase().includes("already exists")) {
        setMode("signin");
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid min-h-screen lg:grid-cols-2 page-enter-smooth">
      <div className="hero-navy hidden flex-col justify-between p-10 lg:flex">
        <BrandLockup light />

        <div>
          <h1 className="max-w-md text-4xl font-bold text-navy-foreground">
            One workspace for the whole trade lifecycle.
          </h1>

          <p className="mt-4 max-w-md text-subtle">
            RFQs, FOB/CIF quotes, milestone shipment tracking, the document vault and GCC tender
            insights — built for exporters in India and importers across Africa and the Arab world.
          </p>
        </div>

        <p className="text-sm text-subtle">© AABA · Afro Arab Business Association</p>
      </div>

      <div
        className="flex items-center justify-center px-6 py-10 sm:py-12"

        style={{ paddingTop: "calc(env(safe-area-inset-top, 0px) + 1.25rem)" }}
      >
        <div className="w-full max-w-md">
          <div className="lg:hidden">
            <BrandLockup />
          </div>

          {mode === "forgot" ? (
            <div className="mt-6 space-y-4 animate-in fade-in duration-200">
              {forgotStep === 1 && (
                <>
                  <button
                    type="button"

                    onClick={() => setMode("signin")}

                    className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground cursor-pointer font-medium transition-colors"
                  >
                    <ArrowLeft className="size-3.5" /> Back to Sign in
                  </button>

                  <div className="space-y-1">
                    <h2 className="font-display text-2xl font-bold">Forgot password?</h2>

                    <p className="text-sm text-muted-foreground">
                      Enter your registered work email and we will send a 6-digit OTP code to verify
                      your identity.
                    </p>
                  </div>

                  <form onSubmit={handleRequestOtp} className="space-y-4 pt-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="forgot-email" className="text-xs font-semibold">
                        Work email *
                      </Label>

                      <div className="relative">
                        <Mail className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />

                        <Input
                          id="forgot-email"

                          type="email"

                          placeholder="name@company.com"

                          value={forgotEmail}

                          onChange={(e) => setForgotEmail(e.target.value)}

                          required

                          className="pl-9"
                        />
                      </div>
                    </div>

                    <Button
                      type="submit"
                      className="w-full"
                      size="lg"
                      disabled={busy || !forgotEmail.trim()}
                    >
                      {busy ? "Sending OTP code…" : "Send 6-Digit OTP"}
                    </Button>
                  </form>
                </>
              )}

              {forgotStep === 2 && (
                <>
                  <button
                    type="button"

                    onClick={() => setForgotStep(1)}

                    className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground cursor-pointer font-medium transition-colors"
                  >
                    <ArrowLeft className="size-3.5" /> Change email
                  </button>

                  <div className="space-y-1">
                    <h2 className="font-display text-2xl font-bold">Enter verification code</h2>

                    <p className="text-sm text-muted-foreground">
                      Enter the 6-digit code sent to{" "}
                      <strong className="text-foreground font-semibold">{forgotEmail}</strong>.
                    </p>
                  </div>

                  <form onSubmit={handleVerifyOtp} className="space-y-4 pt-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="forgot-otp" className="text-xs font-semibold">
                        6-digit verification code *
                      </Label>

                      <Input
                        id="forgot-otp"

                        type="text"

                        inputMode="numeric"

                        maxLength={6}

                        placeholder="123456"

                        value={forgotOtp}

                        onChange={(e) =>
                          setForgotOtp(e.target.value.replace(/\D/g, "").slice(0, 6))
                        }

                        required

                        className="text-center font-mono text-2xl tracking-[0.35em] h-12"

                        autoFocus
                      />

                      <p className="text-[11px] text-muted-foreground">
                        Code is valid for 10 minutes.
                      </p>

                      
                    </div>

                    <Button
                      type="submit"
                      className="w-full"
                      size="lg"
                      disabled={busy || forgotOtp.trim().length !== 6}
                    >
                      {busy ? "Verifying…" : "Verify OTP Code"}
                    </Button>

                    <div className="text-center pt-1">
                      <button
                        type="button"

                        onClick={() => handleRequestOtp()}

                        disabled={busy || resendTimer > 0}

                        className="text-xs text-primary hover:underline font-medium cursor-pointer disabled:opacity-50 disabled:no-underline"
                      >
                        {resendTimer > 0
                          ? `Resend code in ${resendTimer}s`
                          : "Didn't receive the code? Resend OTP"}
                      </button>
                    </div>
                  </form>
                </>
              )}

              {forgotStep === 3 && (
                <>
                  <div className="space-y-1">
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-600 text-xs font-semibold mb-1">
                      <CheckCircle2 className="size-3.5" /> Code verified
                    </div>

                    <h2 className="font-display text-2xl font-bold">Set new password</h2>

                    <p className="text-sm text-muted-foreground">
                      Choose a new strong password for your AABA account.
                    </p>
                  </div>

                  <form onSubmit={handleResetPassword} className="space-y-4 pt-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="new-password" className="text-xs font-semibold">
                        New password *
                      </Label>

                      <div className="relative">
                        <Input
                          id="new-password"

                          type={showNewPassword ? "text" : "password"}

                          value={newPassword}

                          onChange={(e) => setNewPassword(e.target.value)}

                          minLength={6}

                          placeholder="At least 6 characters"

                          required

                          className="pr-10"
                        />

                        <button
                          type="button"

                          onClick={() => setShowNewPassword((prev) => !prev)}

                          className="absolute right-0 top-0 h-full px-3 text-muted-foreground hover:text-foreground flex items-center justify-center cursor-pointer transition-colors"

                          tabIndex={-1}
                        >
                          {showNewPassword ? (
                            <EyeOff className="size-4" />
                          ) : (
                            <Eye className="size-4" />
                          )}
                        </button>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="confirm-password" className="text-xs font-semibold">
                        Confirm new password *
                      </Label>

                      <div className="relative">
                        <Input
                          id="confirm-password"

                          type={showConfirmPassword ? "text" : "password"}

                          value={confirmPassword}

                          onChange={(e) => setConfirmPassword(e.target.value)}

                          minLength={6}

                          placeholder="Re-enter new password"

                          required

                          className="pr-10"
                        />

                        <button
                          type="button"

                          onClick={() => setShowConfirmPassword((prev) => !prev)}

                          className="absolute right-0 top-0 h-full px-3 text-muted-foreground hover:text-foreground flex items-center justify-center cursor-pointer transition-colors"

                          tabIndex={-1}
                        >
                          {showConfirmPassword ? (
                            <EyeOff className="size-4" />
                          ) : (
                            <Eye className="size-4" />
                          )}
                        </button>
                      </div>
                    </div>

                    <Button
                      type="submit"
                      className="w-full"
                      size="lg"
                      disabled={busy || !newPassword || !confirmPassword}
                    >
                      {busy ? "Updating password…" : "Reset Password & Sign in"}
                    </Button>
                  </form>
                </>
              )}
            </div>
          ) : (
            <>
              <h2 className="mt-6 font-display text-2xl font-bold">
                {mode === "signin" ? "Sign in to AABA" : "Create your AABA account"}
              </h2>

              <p className="mt-1 text-sm text-muted-foreground">
                {mode === "signin"
                  ? "Access your buyer or supplier workspace."
                  : "Tell us who you are so we can set up the right workspace."}
              </p>

              <form onSubmit={submit} className="mt-6 space-y-4">
                {mode === "signup" && (
                  <>
                    <div className="grid grid-cols-2 gap-3">
                      {(["buyer", "supplier"] as const).map((r) => (
                        <button
                          key={r}

                          type="button"

                          onClick={() => setRole(r)}

                          className={cn(
                            "rounded-xl border p-3.5 text-left transition-all cursor-pointer",

                            role === r
                              ? r === "buyer"
                                ? "border-primary bg-primary/10 ring-1 ring-primary"
                                : "border-saffron bg-saffron/10 ring-1 ring-saffron"
                              : "border-border hover:bg-secondary",
                          )}
                        >
                          <span
                            className={cn(
                              "block font-display text-sm font-semibold",

                              role === r && (r === "buyer" ? "text-primary" : "text-saffron"),
                            )}
                          >
                            {r === "buyer" ? "Importer" : "Exporter"}
                          </span>

                          <span className="mt-1 block text-xs text-muted-foreground">
                            {r === "buyer" ? "Africa & Arab world" : "India"}
                          </span>
                        </button>
                      ))}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1.5">
                        <Label htmlFor="company" className="text-xs font-semibold">
                          Company name *
                        </Label>

                        <Input
                          id="company"

                          value={company}

                          onChange={(e) => setCompany(e.target.value)}

                          required
                        />
                      </div>

                      <div className="space-y-1.5">
                        <Label htmlFor="contact" className="text-xs font-semibold">
                          Contact person *
                        </Label>

                        <Input
                          id="contact"

                          value={contact}

                          onChange={(e) => setContact(e.target.value)}

                          required
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1.5">
                        <Label
                          htmlFor="phone"
                          className="text-xs font-semibold flex items-center gap-1"
                        >
                          <Phone className="size-3 text-primary" /> Phone number *
                        </Label>

                        <Input
                          id="phone"

                          value={phone}

                          onChange={(e) => setPhone(e.target.value)}

                          required
                        />
                      </div>

                      <div className="space-y-1.5">
                        <Label
                          htmlFor="whatsapp"
                          className="text-xs font-semibold flex items-center gap-1"
                        >
                          <MessageSquare className="size-3 text-emerald-500" /> WhatsApp
                        </Label>

                        <Input
                          id="whatsapp"

                          value={whatsapp}

                          onChange={(e) => setWhatsapp(e.target.value)}
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1.5">
                        <Label htmlFor="country" className="text-xs font-semibold">
                          Country *
                        </Label>

                        <Input
                          id="country"

                          value={country}

                          onChange={(e) => setCountry(e.target.value)}

                          required
                        />
                      </div>

                      <div className="space-y-1.5">
                        <Label htmlFor="city" className="text-xs font-semibold">
                          City *
                        </Label>

                        <Input
                          id="city"

                          value={city}

                          onChange={(e) => setCity(e.target.value)}

                          required
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="industry" className="text-xs font-semibold">
                        Primary Industry *
                      </Label>

                      <Select
                        value={industry}

                        onValueChange={(val) => {
                          setIndustry(val);

                          if (val !== "Others") {
                            setCustomIndustry("");
                          }
                        }}
                      >
                        <SelectTrigger id="industry" className="h-9 w-full bg-card">
                          <SelectValue placeholder="Select industry" />
                        </SelectTrigger>

                        <SelectContent>
                          {INDUSTRIES.map((ind) => (
                            <SelectItem key={ind} value={ind}>
                              {ind}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    {industry === "Others" && (
                      <div className="space-y-1.5 animate-in fade-in slide-in-from-top-1 duration-200">
                        <Label htmlFor="custom_industry" className="text-xs font-semibold">
                          Specify Custom Industry <span className="text-destructive">*</span>
                        </Label>

                        <Input
                          id="custom_industry"

                          placeholder="e.g. Leather Goods, Solar Panels, Handicrafts..."

                          value={customIndustry}

                          onChange={(e) => setCustomIndustry(e.target.value)}

                          required={industry === "Others"}
                        />

                        <p className="text-[11px] text-muted-foreground">
                          This industry will sync across your profile, product catalog, and live RFQ
                          matching.
                        </p>
                      </div>
                    )}
                  </>
                )}

                <div className="space-y-1.5">
                  <Label htmlFor="email" className="text-xs font-semibold">
                    Work email *
                  </Label>

                  <Input
                    id="email"

                    type="email"

                    value={email}

                    onChange={(e) => setEmail(e.target.value)}

                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="password" className="text-xs font-semibold">
                      Password *
                    </Label>
                    {mode === "signin" && (
                      <button
                        type="button"
                        onClick={() => {
                          setForgotEmail(email);
                          setForgotStep(1);
                          setMode("forgot");
                        }}
                        className="text-xs text-primary hover:underline font-semibold cursor-pointer transition-colors"
                      >
                        Forgot password?
                      </button>
                    )}
                  </div>

                  <div className="relative">
                    <Input
                      id="password"

                      type={showPassword ? "text" : "password"}

                      value={password}

                      onChange={(e) => setPassword(e.target.value)}

                      minLength={6}

                      required

                      className="pr-10"
                    />

                    <button
                      type="button"

                      onClick={() => setShowPassword((prev) => !prev)}

                      className="absolute right-0 top-0 h-full px-3 text-muted-foreground hover:text-foreground flex items-center justify-center cursor-pointer transition-colors"

                      aria-label={showPassword ? "Hide password" : "Show password"}

                      tabIndex={-1}
                    >
                      {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                    </button>
                  </div>
                </div>

                <Button type="submit" className="w-full mt-2" size="lg" disabled={busy}>
                  {busy
                    ? "Signing in…"
                    : mode === "signin"
                      ? "Sign in"
                      : "Create Account & Get Started"}
                </Button>

              </form>

              <p className="mt-6 text-sm text-muted-foreground text-center">
                {mode === "signin" ? "New to AABA?" : "Already a member?"}{" "}
                <button
                  type="button"
                  className="font-semibold text-primary hover:underline cursor-pointer"
                  onClick={() => setMode(mode === "signin" ? "signup" : "signin")}
                >
                  {mode === "signin" ? "Create an account" : "Sign in instead"}
                </button>
              </p>

              {mode === "signin" && (
                <p className="mt-2 text-center">
                  <button
                    type="button"
                    className="text-xs text-muted-foreground hover:text-primary transition-colors cursor-pointer"
                    onClick={() => {
                      setForgotEmail(email);
                      setForgotStep(1);
                      setMode("forgot");
                    }}
                  >
                    Forgot your password?{" "}
                    <span className="font-semibold text-primary underline">Reset with OTP</span>
                  </button>
                </p>
              )}
            </>
          )}

          <p className="mt-4 text-xs text-center text-muted-foreground">
            By continuing, you agree to our{" "}
            <Link to="/privacy-policy" className="underline hover:text-foreground">
              Privacy Policy
            </Link>
            .
          </p>

          <p className="mt-2 text-sm text-center">
            <Link to="/" className="text-muted-foreground hover:underline">
              ← Back to home
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
