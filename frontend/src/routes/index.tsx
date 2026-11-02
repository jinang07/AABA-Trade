import { createFileRoute, Link, useNavigate, redirect } from "@tanstack/react-router";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { BrandLockup } from "@/components/aaba/Brand";
import { djangoApi } from "@/lib/api";

export const Route = createFileRoute("/")({
  beforeLoad: async () => {
    const { data } = await djangoApi.auth.getUser();
    if (data?.user) {
      throw redirect({ to: "/workspace" });
    }
  },
  head: () => ({
    meta: [
      { title: "AABA — Cross-border B2B trade, India · Africa · Arab world" },
      {
        name: "description",
        content:
          "Post RFQs, compare FOB/CIF quotes from verified Indian exporters, track shipments milestone by milestone and stay compliant with SASO, CEPA and e-BRC.",
      },
      { property: "og:title", content: "AABA — Cross-border B2B trade gateway" },
      {
        property: "og:description",
        content:
          "Verified Indian exporters meet African and Arab importers: RFQs, quotes, shipment tracking and trade compliance in one platform.",
      },
    ],
  }),
  component: Gateway,
});

const pillars = [
  {
    title: "Your Gateway to Global Trade",
    body: "Afro Arab connects businesses across India, Africa and the Arab world, helping them explore international markets and build valuable trade relationships.",
  },
  {
    title: "Connecting Buyers & Sellers",
    body: "Discover buyer requirements, showcase your products and connect with relevant business opportunities through a dedicated international trade platform.",
  },
  {
    title: "Discover Global Trade Opportunities",
    body: "Explore market insights, export knowledge and international business opportunities to identify new markets and expand your business beyond borders.",
  },
  {
    title: "Your Trade Journey, Supported",
    body: "From business introductions to export documentation, document legalisation and visa invitation assistance, Afro Arab helps you navigate the practical steps of international trade.",
  },
];

function Gateway() {
  const navigate = useNavigate();

  useEffect(() => {
    if (typeof window !== "undefined") {
      const token = localStorage.getItem("aaba_django_token") || localStorage.getItem("aaba_auth_token");
      if (token) {
        navigate({ to: "/workspace", replace: true });
      }
    }
  }, [navigate]);

  return (
    <div className="min-h-screen bg-background page-enter-smooth">
      <header
        className="hero-navy"
        style={{
          paddingTop: "calc(env(safe-area-inset-top, 0px) + 0.75rem)",
        }}
      >
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 sm:px-6 py-3.5 sm:py-5">
          <BrandLockup light />
          <div className="flex items-center gap-2">
            <Button asChild variant="ghost" className="text-navy-foreground hover:bg-white/10">
              <Link to="/auth" search={{ mode: "signin" }}>
                Sign in
              </Link>
            </Button>
            <Button
              asChild
              className="bg-saffron text-saffron-foreground hover:bg-saffron/90 font-semibold"
            >
              <Link to="/auth" search={{ mode: "signup" }}>
                Join AABA
              </Link>
            </Button>
          </div>
        </div>

        <div className="mx-auto max-w-4xl px-6 pt-12 pb-24 text-center">
          <span className="inline-flex rounded-full border border-white/20 bg-white/10 px-3.5 py-1 text-xs font-semibold tracking-wide text-navy-foreground uppercase">
            India · Africa · Arab world
          </span>
          <h1 className="mt-6 text-4xl leading-tight font-bold text-navy-foreground sm:text-5xl lg:text-6xl">
            Cross-border trade, run end to end.
          </h1>
          <p className="mx-auto mt-5 max-w-2xl text-base text-subtle sm:text-lg">
            AABA connects verified Indian exporters with African and Arab importers — from the first
            RFQ to the bill of lading, the SWIFT confirmation and the e-BRC filing.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
            <Button
              asChild
              size="lg"
              className="bg-primary text-primary-foreground hover:bg-primary/90 shadow-md"
            >
              <Link to="/auth" search={{ mode: "signup", role: "buyer" }}>
                I'm an importer
              </Link>
            </Button>
            <Button
              asChild
              size="lg"
              className="bg-saffron text-saffron-foreground hover:bg-saffron/90 shadow-md"
            >
              <Link to="/auth" search={{ mode: "signup", role: "supplier" }}>
                I'm an exporter
              </Link>
            </Button>
          </div>

          <div className="mt-14 grid grid-cols-2 gap-4 border-t border-white/10 pt-8 sm:grid-cols-4 text-left">
            <div>
              <p className="text-xs uppercase tracking-wider text-subtle">Trade Corridor</p>
              <p className="mt-1 font-display text-base font-bold text-navy-foreground sm:text-lg">
                India ⇄ GCC & Africa
              </p>
            </div>
            <div>
              <p className="text-xs uppercase tracking-wider text-subtle">RFQ Privacy</p>
              <p className="mt-1 font-display text-base font-bold text-navy-foreground sm:text-lg">
                Masked Bidding
              </p>
            </div>
            <div>
              <p className="text-xs uppercase tracking-wider text-subtle">Compliance</p>
              <p className="mt-1 font-display text-base font-bold text-navy-foreground sm:text-lg">
                SASO & CEPA Ready
              </p>
            </div>
            <div>
              <p className="text-xs uppercase tracking-wider text-subtle">Realisation</p>
              <p className="mt-1 font-display text-base font-bold text-navy-foreground sm:text-lg">
                SWIFT & e-BRC
              </p>
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-16">
        <section className="grid gap-5 sm:grid-cols-2">
          {pillars.map((p) => (
            <article key={p.title} className="surface p-6">
              <h2 className="font-display text-lg font-semibold">{p.title}</h2>
              <p className="mt-2 text-sm text-muted-foreground">{p.body}</p>
            </article>
          ))}
        </section>
      </main>

      <footer className="border-t border-border bg-card">
        <div className="mx-auto flex max-w-6xl flex-col sm:flex-row items-start sm:items-center justify-between gap-4 px-6 py-8 text-sm text-muted-foreground">
          <div>
            <BrandLockup />
            <p className="mt-2 text-xs text-muted-foreground">
              Empowering cross-border B2B trade between India, Africa and the Arab world.
            </p>
          </div>
          <div className="flex items-center gap-6 text-xs">
            <Link to="/privacy-policy" className="hover:text-foreground transition-colors underline underline-offset-4">
              Privacy Policy
            </Link>
            <Link to="/auth" search={{ mode: "signin" }} className="hover:text-foreground transition-colors">
              Sign in
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
