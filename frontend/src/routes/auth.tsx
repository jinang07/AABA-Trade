import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { djangoApi } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { BrandLockup } from "@/components/aaba/Brand";
import { cn } from "@/lib/utils";
import { Eye, EyeOff } from "lucide-react";

type Search = { mode?: "signin" | "signup"; role?: "buyer" | "supplier" };

export const Route = createFileRoute("/auth")({
  validateSearch: (search: Record<string, unknown>): Search => ({
    mode: search["mode"] === "signup" ? "signup" : "signin",
    role: search["role"] === "supplier" ? "supplier" : "buyer",
  }),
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
  const [mode, setMode] = useState<"signin" | "signup">(search.mode ?? "signin");
  const [role, setRole] = useState<"buyer" | "supplier">(search.role ?? "buyer");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [company, setCompany] = useState("");
  const [contact, setContact] = useState("");
  const [country, setCountry] = useState("");
  const [city, setCity] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      if (mode === "signin") {
        const { error } = await djangoApi.auth.signInWithPassword({ email, password });
        if (error) throw error;
        sessionStorage.setItem("aaba_just_logged_in", "true");
        navigate({ to: "/workspace" });
        return;
      }

      const { error } = await djangoApi.auth.signUp({
        email,
        password,
        role,
        company_name: company,
        contact_name: contact,
        country,
        city,
      });
      if (error) throw error;
      sessionStorage.setItem("aaba_just_logged_in", "true");
      toast.success("Welcome to AABA");
      navigate({ to: "/workspace" });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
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

      <div className="flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-md">
          <div className="lg:hidden">
            <BrandLockup />
          </div>
          <h2 className="mt-6 font-display text-2xl font-bold">
            {mode === "signin" ? "Sign in to AABA" : "Create your AABA account"}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {mode === "signin"
              ? "Access your buyer or supplier workspace."
              : "Tell us who you are so we can set up the right workspace."}
          </p>

          <form onSubmit={submit} className="mt-8 space-y-4">
            {mode === "signup" && (
              <>
                <div className="grid grid-cols-2 gap-3">
                  {(["buyer", "supplier"] as const).map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setRole(r)}
                      className={cn(
                        "rounded-xl border p-4 text-left transition-all",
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
                <div className="space-y-2">
                  <Label htmlFor="company">Company name</Label>
                  <Input
                    id="company"
                    value={company}
                    onChange={(e) => setCompany(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="contact">Contact person</Label>
                  <Input
                    id="contact"
                    value={contact}
                    onChange={(e) => setContact(e.target.value)}
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-2">
                    <Label htmlFor="country">Country</Label>
                    <Input
                      id="country"
                      value={country}
                      onChange={(e) => setCountry(e.target.value)}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="city">City</Label>
                    <Input id="city" value={city} onChange={(e) => setCity(e.target.value)} />
                  </div>
                </div>
              </>
            )}

            <div className="space-y-2">
              <Label htmlFor="email">Work email</Label>
              <Input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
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

            <Button type="submit" className="w-full" size="lg" disabled={busy}>
              {busy ? "Please wait…" : mode === "signin" ? "Sign in" : "Create account"}
            </Button>
          </form>

          <p className="mt-6 text-sm text-muted-foreground">
            {mode === "signin" ? "New to AABA?" : "Already a member?"}{" "}
            <button
              type="button"
              className="font-semibold text-primary hover:underline"
              onClick={() => setMode(mode === "signin" ? "signup" : "signin")}
            >
              {mode === "signin" ? "Create an account" : "Sign in instead"}
            </button>
          </p>
          <p className="mt-2 text-sm">
            <Link to="/" className="text-muted-foreground hover:underline">
              ← Back to home
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
