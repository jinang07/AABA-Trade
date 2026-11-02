import { createFileRoute, Link } from "@tanstack/react-router";
import { BrandLockup } from "@/components/aaba/Brand";
import { Button } from "@/components/ui/button";
import { ArrowLeft, ShieldCheck, Mail, Phone, Lock, FileText, Smartphone } from "lucide-react";

export const Route = createFileRoute("/privacy-policy")({
  head: () => ({
    meta: [
      { title: "Privacy Policy — Afro Arab Business Association (AABA)" },
      {
        name: "description",
        content:
          "Privacy Policy for Afro Arab Business Association (AABA) mobile app and web platform, outlining our data collection, security, push notification, and payment practices.",
      },
      { property: "og:title", content: "Privacy Policy — AABA" },
    ],
  }),
  component: PrivacyPolicy,
});

function PrivacyPolicy() {
  const lastUpdated = "October 25, 2026";

  return (
    <div className="min-h-screen bg-background page-enter-smooth">
      {/* Header */}
      <header
        className="hero-navy border-b border-white/10"
        style={{ paddingTop: "calc(env(safe-area-inset-top, 0px) + 0.75rem)" }}
      >
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 sm:px-6 py-4">
          <Link to="/" className="shrink-0">
            <BrandLockup light />
          </Link>
          <Button asChild variant="ghost" size="sm" className="text-navy-foreground hover:bg-white/10 gap-1.5 text-xs">
            <Link to="/">
              <ArrowLeft className="size-4" />
              Back
            </Link>
          </Button>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-4xl px-4 sm:px-6 py-8 sm:py-12">
        <div className="rounded-2xl border border-border/80 bg-card p-6 sm:p-10 shadow-xs space-y-8 text-foreground">
          {/* Title Header */}
          <div className="border-b border-border/60 pb-6 space-y-2">
            <div className="inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
              <ShieldCheck className="size-3.5" />
              Official Legal Document
            </div>
            <h1 className="text-2xl sm:text-3xl font-display font-bold tracking-tight text-foreground">
              Privacy Policy
            </h1>
            <p className="text-xs sm:text-sm text-muted-foreground">
              Afro Arab Business Association (AABA) · Effective Date: {lastUpdated}
            </p>
          </div>

          {/* Section 1: Introduction */}
          <section className="space-y-3">
            <h2 className="text-lg font-semibold flex items-center gap-2 text-foreground">
              <FileText className="size-5 text-primary" />
              1. Introduction & Overview
            </h2>
            <p className="text-sm leading-relaxed text-muted-foreground">
              Welcome to the <strong>Afro Arab Business Association ("AABA", "we", "us", or "our")</strong>. We operate the AABA Trade mobile application and cross-border B2B trade marketplace connecting verified exporters in India with importers and enterprise buyers across Africa and the Arab world.
            </p>
            <p className="text-sm leading-relaxed text-muted-foreground">
              This Privacy Policy explains how we collect, store, use, and protect your personal and corporate information when you use our mobile application on Android and our web portal. By accessing or using AABA, you consent to the data practices described in this policy.
            </p>
          </section>

          {/* Section 2: Information We Collect */}
          <section className="space-y-3">
            <h2 className="text-lg font-semibold flex items-center gap-2 text-foreground">
              <Lock className="size-5 text-primary" />
              2. Information We Collect
            </h2>
            <p className="text-sm text-muted-foreground">
              To provide cross-border verified B2B trade capabilities, we collect the following types of information:
            </p>
            <ul className="list-disc list-inside space-y-2 text-sm text-muted-foreground pl-2">
              <li>
                <strong className="text-foreground">Account & Business Identity:</strong> Company legal name, contact person name, corporate email address, password (stored strictly as salted cryptographic hashes), company address, city, country, and overview.
              </li>
              <li>
                <strong className="text-foreground">Direct Communication Details:</strong> Phone number and WhatsApp contact numbers to enable verified buyer-supplier inquiry exchanges.
              </li>
              <li>
                <strong className="text-foreground">Trade Data:</strong> Requests for Quotation (RFQs), target pricing, delivery timelines, incoterms (FOB, CIF, etc.), supplier catalog listings, product photos, quotes, and counter-offers.
              </li>
              <li>
                <strong className="text-foreground">Device Identifiers & Push Tokens:</strong> Firebase Cloud Messaging (FCM) device registration tokens to send real-time push notifications regarding trade alerts, quotation updates, and account security.
              </li>
              <li>
                <strong className="text-foreground">Payment Information:</strong> For premium membership tiers, payments are processed directly by our RBI-licensed payment gateway partners (such as Razorpay). We never collect or store your raw debit/credit card numbers or UPI MPINs on our servers.
              </li>
            </ul>
          </section>

          {/* Section 3: Push Notifications */}
          <section className="space-y-3">
            <h2 className="text-lg font-semibold flex items-center gap-2 text-foreground">
              <Smartphone className="size-5 text-primary" />
              3. Push Notifications & Permissions
            </h2>
            <p className="text-sm leading-relaxed text-muted-foreground">
              Our Android app requests the <code>POST_NOTIFICATIONS</code> permission (on Android 13+) to deliver critical business alerts, such as:
            </p>
            <ul className="list-disc list-inside space-y-1.5 text-sm text-muted-foreground pl-2">
              <li>Instant alerts when a supplier submits a quotation for your RFQ.</li>
              <li>Alerts when a buyer requests a quotation for your catalog products.</li>
              <li>Direct trade negotiation updates and deal finalization confirmations.</li>
            </ul>
            <p className="text-sm leading-relaxed text-muted-foreground">
              You can grant, modify, or revoke push notification permissions at any time through your Android device settings (Settings &gt; Apps &gt; AABA Trade &gt; Notifications).
            </p>
          </section>

          {/* Section 4: Third-Party Services */}
          <section className="space-y-3">
            <h2 className="text-lg font-semibold text-foreground">
              4. Third-Party Service Providers
            </h2>
            <p className="text-sm text-muted-foreground">
              We work with trusted third-party cloud infrastructure and service providers that comply with global security and privacy standards:
            </p>
            <ul className="list-disc list-inside space-y-1.5 text-sm text-muted-foreground pl-2">
              <li><strong>Google Firebase (FCM):</strong> Cloud messaging infrastructure for secure device token management and push alert delivery.</li>
              <li><strong>Razorpay:</strong> PCI-DSS compliant payment processing for platform subscription plans and trade verification fees.</li>
              <li><strong>Cloud Hosting & PostgreSQL:</strong> Encrypted databases and secure cloud API endpoints running with SSL/TLS encryption.</li>
            </ul>
          </section>

          {/* Section 5: Data Security */}
          <section className="space-y-3">
            <h2 className="text-lg font-semibold text-foreground">
              5. Data Protection & Security
            </h2>
            <p className="text-sm leading-relaxed text-muted-foreground">
              We employ industry-standard technical and organizational security measures, including HTTPS/TLS encryption in transit, PBKDF2/Argon2 password hashing, token-based API authentication, and strict database access controls. While no electronic transmission is 100% immune from risks, we continuously monitor and patch vulnerabilities.
            </p>
          </section>

          {/* Section 6: User Rights & Account Deletion */}
          <section className="space-y-3">
            <h2 className="text-lg font-semibold text-foreground">
              6. Your Rights & Account Deletion
            </h2>
            <p className="text-sm leading-relaxed text-muted-foreground">
              You have the right to access, correct, export, or request the permanent deletion of your account and personal data.
            </p>
            <p className="text-sm leading-relaxed text-muted-foreground">
              To request account deletion or data removal, you can reach out via your in-app profile settings or contact our Data Protection Officer at <a href="mailto:afroarab9999@gmail.com" className="text-primary hover:underline font-medium">afroarab9999@gmail.com</a>. Upon verification, your account and associated tokens will be permanently purged within 30 days.
            </p>
          </section>

          {/* Section 7: Contact Us */}
          <section className="space-y-3 border-t border-border/60 pt-6">
            <h2 className="text-lg font-semibold flex items-center gap-2 text-foreground">
              <Mail className="size-5 text-primary" />
              7. Contact Information
            </h2>
            <p className="text-sm text-muted-foreground">
              If you have any questions or feedback regarding this Privacy Policy, please contact:
            </p>
            <div className="rounded-xl bg-muted/50 p-4 space-y-1.5 text-xs sm:text-sm text-muted-foreground">
              <p className="font-sans font-bold text-foreground">Afro Arab Business Association (AABA)</p>
              <p>Email: <a href="mailto:afroarab9999@gmail.com" className="text-primary hover:underline font-mono">afroarab9999@gmail.com</a></p>
              <p>Phone / WhatsApp: <a href="tel:9316804404" className="text-primary hover:underline font-mono">+91 9316804404</a></p>
              <p>Platform: AABA Trade Mobile &amp; Web Platform</p>
            </div>
          </section>
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-border bg-card/50 py-6 text-center text-xs text-muted-foreground">
        <p>&copy; {new Date().getFullYear()} Afro Arab Business Association. All rights reserved.</p>
      </footer>
    </div>
  );
}
