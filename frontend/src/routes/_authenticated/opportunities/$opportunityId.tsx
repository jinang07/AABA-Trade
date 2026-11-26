import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { djangoApi } from "@/lib/api";
import { money, shortDate } from "@/lib/aaba";
import { useProfile } from "@/lib/auth";
import { SubscriptionModal } from "@/components/aaba/SubscriptionModal";
import { Button } from "@/components/ui/button";
import {
  Globe2,
  Building2,
  Calendar,
  DollarSign,
  FileText,
  ExternalLink,
  Eye,
  Download,
  Mail,
  ShieldCheck,
  CheckCircle2,
  Lock,
  Crown,
  Sparkles,
  ArrowLeft,
} from "lucide-react";
import { cn } from "@/lib/utils";

export const Route = createFileRoute(
  "/_authenticated/opportunities/$opportunityId",
)({
  head: () => ({
    meta: [
      { title: "Opportunity Brief — AABA" },
      {
        name: "description",
        content: "Detailed procurement brief, specifications, attached PDFs and bidding links.",
      },
    ],
  }),
  component: OpportunityDetail,
  errorComponent: () => (
    <div className="surface p-8 text-center space-y-3">
      <p className="text-sm font-semibold text-destructive">
        This trade opportunity could not be found or loaded.
      </p>
      <Button asChild variant="outline" size="sm">
        <Link to="/opportunities">← Return to Opportunities</Link>
      </Button>
    </div>
  ),
});

function resolveMediaUrl(url: string | null | undefined): string {
  if (!url) return "";
  const trimmed = url.trim();
  if (!/^(https?:\/\/|\/)/i.test(trimmed)) {
    return "";
  }
  if (trimmed.includes(":8000/media/")) {
    return "/media/" + trimmed.split(":8000/media/")[1];
  }
  return trimmed;
}

function OpportunityDetail() {
  const { opportunityId } = Route.useParams();
  const { data: profile } = useProfile();
  const [subModalOpen, setSubModalOpen] = useState(false);

  const isSubscribed = Boolean(profile?.is_subscribed);
  const isSupplier = profile?.role === "supplier";

  const { data: opp, isLoading } = useQuery({
    queryKey: ["opportunity-detail", opportunityId],
    queryFn: async () => {
      const { data, error } = await djangoApi
        .from("arab_opportunities")
        .select("*")
        .eq("id", opportunityId)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  const { data: firstOpp } = useQuery({
    queryKey: ["first-opportunity-preview"],
    queryFn: async () => {
      const { data, error } = await djangoApi
        .from("arab_opportunities")
        .select("id")
        .order("deadline")
        .limit(1)
        .maybeSingle();
      if (error) return null;
      return data;
    },
  });

  if (isLoading) {
    return (
      <div className="max-w-4xl space-y-6 animate-pulse">
        <div className="h-6 w-36 bg-muted rounded-md" />
        <div className="surface p-8 space-y-4">
          <div className="h-8 w-3/4 bg-muted rounded-md" />
          <div className="h-4 w-1/2 bg-muted rounded-md" />
        </div>
      </div>
    );
  }

  if (!opp) {
    return (
      <div className="max-w-3xl surface p-8 text-center space-y-4">
        <h2 className="font-display text-xl font-bold">Trade Opportunity Not Found</h2>
        <p className="text-sm text-muted-foreground">
          The requested trade opportunity may have expired or been archived.
        </p>
        <Button asChild>
          <Link to="/opportunities">Browse Active Opportunities</Link>
        </Button>
      </div>
    );
  }

  // Free preview check
  const isGated = isSupplier && !isSubscribed;
  const isSampleUnlocked = Boolean(isGated && firstOpp && firstOpp.id === opp.id);
  const isFullyLocked = Boolean(isGated && !isSampleUnlocked);
  const isLocked = isGated;

  return (
    <div className="max-w-5xl space-y-6">
      {/* Top Breadcrumb navigation */}
      <div>
        <Link
          to="/opportunities"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground transition-colors"
        >
          <ArrowLeft className="size-3.5" />
          <span>All Trade Opportunities</span>
        </Link>
      </div>

      {/* Main Opportunity Header Banner */}
      <div className="surface p-6 sm:p-8 space-y-5 border-l-4 border-l-saffron min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <span className="rounded-full bg-saffron/15 border border-saffron/30 px-3 py-1 text-xs font-bold text-saffron uppercase tracking-wider shrink-0">
              {opp.sector || "General Trade"}
            </span>
            <span className="rounded-full bg-teal/15 border border-teal/30 px-3 py-1 text-xs font-semibold text-teal shrink-0">
              {opp.country || "GCC & Africa"}
            </span>
          </div>

          {isFullyLocked ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-saffron/15 border border-saffron/30 px-3 py-1 text-xs font-bold text-saffron shrink-0">
              <Lock className="size-3" /> Pro Exclusive
            </span>
          ) : isSampleUnlocked ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 px-3 py-1 text-xs font-bold text-emerald-600 dark:text-emerald-400 shrink-0">
              <Eye className="size-3" /> Free Preview
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 px-3 py-1 text-xs font-bold text-emerald-600 dark:text-emerald-400 shrink-0">
              <span className="size-2 rounded-full bg-emerald-500 animate-ping" />
              {opp.status || "Active Tender"}
            </span>
          )}
        </div>

        <div className="min-w-0">
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-foreground leading-tight break-words">
            {opp.title}
          </h1>
          <p className="mt-2 text-xs sm:text-sm text-muted-foreground break-words">
            Official procurement notice published on AABA Trade Exchange
          </p>
        </div>

        {/* Quick Highlights Metric Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4 border-t border-border/60">
          <div className="rounded-xl border border-border/60 bg-muted/30 p-3.5 min-w-0">
            <p className="text-[11px] uppercase tracking-wider text-muted-foreground font-semibold flex items-center gap-1">
              <DollarSign className="size-3.5 text-primary shrink-0" /> Budget Value
            </p>
            <p className="mt-1 font-display text-lg font-bold text-foreground break-words">
              {money(opp.value_usd, "USD")}
            </p>
          </div>

          <div className="rounded-xl border border-border/60 bg-muted/30 p-3.5 min-w-0">
            <p className="text-[11px] uppercase tracking-wider text-muted-foreground font-semibold flex items-center gap-1">
              <Calendar className="size-3.5 text-saffron shrink-0" /> Submission Deadline
            </p>
            <p className="mt-1 font-display text-sm sm:text-base font-bold text-foreground break-words">
              {shortDate(opp.deadline)}
            </p>
          </div>

          <div className="rounded-xl border border-border/60 bg-muted/30 p-3.5 min-w-0">
            <p className="text-[11px] uppercase tracking-wider text-muted-foreground font-semibold flex items-center gap-1">
              <Globe2 className="size-3.5 text-teal shrink-0" /> Destination
            </p>
            <p className="mt-1 font-display text-sm sm:text-base font-bold text-foreground break-words truncate" title={opp.country || "GCC"}>
              {opp.country || "GCC"}
            </p>
          </div>

          <div className="rounded-xl border border-border/60 bg-muted/30 p-3.5 min-w-0">
            <p className="text-[11px] uppercase tracking-wider text-muted-foreground font-semibold flex items-center gap-1">
              <Building2 className="size-3.5 text-primary shrink-0" /> Authority
            </p>
            <p className="mt-1 font-display text-xs sm:text-sm font-bold text-foreground break-words truncate" title={!isLocked ? (opp.buyer_entity ?? undefined) : "[Pro Only]"}>
              {!isLocked ? opp.buyer_entity : "[Pro Only]"}
            </p>
          </div>
        </div>
      </div>

      {/* Buyer / Sponsoring Authority Card */}
      <div className="surface p-6 sm:p-7 relative overflow-hidden min-w-0">
        <div className="flex items-center justify-between border-b border-border/60 pb-3 gap-2">
          <h2 className="font-display text-lg font-semibold flex items-start sm:items-center gap-2 min-w-0">
            <Building2 className="size-5 text-primary shrink-0 mt-0.5 sm:mt-0" />
            <span className="leading-snug break-words">Buyer & Procuring Authority</span>
          </h2>
          {isLocked && (
            <span className="inline-flex items-center gap-1 rounded-full bg-saffron/15 border border-saffron/30 px-2.5 py-0.5 text-xs font-bold text-saffron shrink-0">
              <Lock className="size-3" /> Pro Exclusive
            </span>
          )}
        </div>

        <div className="mt-4 min-w-0">
          {!isLocked ? (
            <div className="grid sm:grid-cols-3 gap-4">
              <div className="rounded-lg border border-border/60 bg-muted/20 p-3.5 min-w-0">
                <p className="text-xs text-muted-foreground">Organization</p>
                <p className="mt-1 font-semibold text-foreground text-sm break-words">{opp.buyer_entity}</p>
              </div>
              <div className="rounded-lg border border-border/60 bg-muted/20 p-3.5 min-w-0">
                <p className="text-xs text-muted-foreground">Country</p>
                <p className="mt-1 font-semibold text-foreground text-sm break-words">{opp.country}</p>
              </div>
              <div className="rounded-lg border border-border/60 bg-muted/20 p-3.5 min-w-0 overflow-hidden">
                <p className="text-xs text-muted-foreground">Procurement Contact</p>
                <div className="mt-1 font-semibold text-primary text-sm min-w-0">
                  {opp.contact_email ? (
                    <a
                      href={`mailto:${opp.contact_email}`}
                      className="hover:underline flex items-start gap-1.5 break-all text-xs sm:text-sm text-primary"
                      title={opp.contact_email}
                    >
                      <Mail className="size-3.5 shrink-0 mt-0.5" />
                      <span className="break-all">{opp.contact_email}</span>
                    </a>
                  ) : (
                    <span className="text-muted-foreground text-xs">Direct portal application</span>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div className="rounded-xl bg-amber-500/10 border border-amber-500/30 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 min-w-0">
              <div className="space-y-1 min-w-0">
                <p className="text-sm font-bold text-foreground flex items-center gap-2">
                  <Lock className="size-4 text-saffron shrink-0" />
                  Buyer Identity & Contact Dossier Locked
                </p>
                <p className="text-xs text-muted-foreground break-words">
                  Upgrade to AABA Pro to reveal the official purchasing ministry, nodal officers, and direct bidding channels.
                </p>
              </div>
              <Button
                size="sm"
                onClick={() => setSubModalOpen(true)}
                className="bg-saffron text-navy-dark hover:bg-saffron/90 font-bold text-xs shrink-0 cursor-pointer shadow-xs"
              >
                <Crown className="size-3.5 mr-1.5 fill-current" />
                Unlock Buyer Details
              </Button>
            </div>
          )}
        </div>
      </div>

      {/* Scope of Supply & Project Overview */}
      <div className="surface p-6 sm:p-7 space-y-4 min-w-0">
        <div className="flex items-center justify-between border-b border-border/60 pb-3 gap-2">
          <h2 className="font-display text-lg font-semibold flex items-start sm:items-center gap-2 min-w-0">
            <FileText className="size-5 text-saffron shrink-0 mt-0.5 sm:mt-0" />
            <span className="leading-snug break-words">Project Overview & Scope of Supply</span>
          </h2>
          {isFullyLocked && (
            <span className="inline-flex items-center gap-1 rounded-full bg-saffron/15 border border-saffron/30 px-2.5 py-0.5 text-xs font-bold text-saffron shrink-0">
              <Lock className="size-3" /> Pro Exclusive
            </span>
          )}
        </div>
        {!isFullyLocked ? (
          <div className="rounded-xl border border-border/60 bg-muted/20 p-4 sm:p-5 text-sm sm:text-base leading-relaxed text-foreground whitespace-pre-line break-words">
            {opp.description || "No project overview available."}
          </div>
        ) : (
          <div className="rounded-xl bg-amber-500/10 border border-amber-500/30 p-6 text-center space-y-4 min-w-0">
            <div className="flex size-12 items-center justify-center rounded-full bg-saffron/20 text-saffron mx-auto">
              <Lock className="size-6" />
            </div>
            <div className="space-y-1.5 max-w-md mx-auto">
              <h3 className="font-display text-lg font-bold text-foreground break-words">
                Scope of Supply Reserved for Pro Members
              </h3>
              <p className="text-xs text-muted-foreground leading-relaxed break-words">
                {(opp.description || "").slice(0, 80)}… [Full scope & documents reserved for Pro members]
              </p>
              <p className="text-xs text-muted-foreground leading-relaxed pt-1 break-words">
                Upgrade to AABA Pro to access the complete procurement volume, itemized BOQ, target unit pricing, and packaging schedules.
              </p>
            </div>
            <Button
              size="lg"
              onClick={() => setSubModalOpen(true)}
              className="bg-saffron text-navy-dark hover:bg-saffron/90 font-bold text-xs h-10 px-6 cursor-pointer shadow-xs"
            >
              <Crown className="size-4 mr-2 fill-current" />
              Unlock Full Scope & BOQ
            </Button>
          </div>
        )}
      </div>

      {/* Technical Specifications & Eligibility Requirements */}
      {opp.requirements && (
        <div className="surface p-6 sm:p-7 space-y-4 min-w-0">
          <div className="flex items-center justify-between border-b border-border/60 pb-3 gap-2">
            <h2 className="font-display text-lg font-semibold flex items-start sm:items-center gap-2 min-w-0">
              <ShieldCheck className="size-5 text-teal shrink-0 mt-0.5 sm:mt-0" />
              <span className="leading-snug break-words">Technical Specifications & Exporter Eligibility</span>
            </h2>
            {isFullyLocked && (
              <span className="inline-flex items-center gap-1 rounded-full bg-saffron/15 border border-saffron/30 px-2.5 py-0.5 text-xs font-bold text-saffron shrink-0">
                <Lock className="size-3" /> Pro Exclusive
              </span>
            )}
          </div>
          {!isFullyLocked ? (
            <div className="rounded-xl border border-teal/30 bg-teal/[0.03] p-4 sm:p-5 text-sm leading-relaxed text-foreground whitespace-pre-line break-words">
              {opp.requirements}
            </div>
          ) : (
            <div className="rounded-xl bg-teal-500/10 border border-teal-500/30 p-5 text-center space-y-3 min-w-0">
              <div className="space-y-1 max-w-md mx-auto">
                <p className="text-sm font-bold text-foreground">
                  Quality Standards & Lab Certifications Locked
                </p>
                <p className="text-xs text-muted-foreground">
                  Official testing standards, CEPA origin requirements, SASO Saber certifications, and delivery port requirements are reserved for Pro members.
                </p>
              </div>
              <Button
                size="sm"
                onClick={() => setSubModalOpen(true)}
                className="bg-teal text-white hover:bg-teal/90 font-bold text-xs cursor-pointer shadow-xs"
              >
                <Crown className="size-3.5 mr-1.5 fill-current" />
                Unlock Technical Specifications
              </Button>
            </div>
          )}
        </div>
      )}

      {/* Official Tender Documents / PDF Dossier & Portals */}
      <div className="surface p-6 sm:p-7 space-y-5 min-w-0 overflow-hidden">
        <div className="flex flex-wrap items-center justify-between border-b border-border/60 pb-3 gap-2">
          <h2 className="font-display text-lg font-semibold flex items-start sm:items-center gap-2 min-w-0">
            <Download className="size-5 text-primary shrink-0 mt-0.5 sm:mt-0" />
            <span className="leading-snug break-words">Official Tender Dossier & Attached Documents</span>
          </h2>
          <span className="text-xs text-muted-foreground shrink-0">
            {opp.documents && opp.documents.length > 0
              ? `${opp.documents.length} Document${opp.documents.length > 1 ? 's' : ''} Attached`
              : 'Verified Official Procurement'}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 min-w-0">
          {/* Attached Documents List */}
          {(opp.documents && opp.documents.length > 0
            ? opp.documents
            : opp.pdf_url
            ? [
                {
                  id: 'primary',
                  title: opp.pdf_name || `${opp.title.slice(0, 30)}-Tender.pdf`,
                  file_url: opp.pdf_url,
                  file_name: opp.pdf_name || 'Tender-Dossier.pdf',
                  file_size: '',
                  is_external: false,
                },
              ]
            : []
          ).map((doc, docIdx) => (
            <div
              key={doc.id || docIdx}
              className="rounded-xl border border-border/80 bg-card p-4 flex flex-col justify-between space-y-3 min-w-0 overflow-hidden shadow-2xs"
            >
              <div className="flex items-start gap-3 min-w-0">
                <div className="flex size-10 items-center justify-center rounded-lg bg-red-500/10 text-red-500 shrink-0">
                  <FileText className="size-5" />
                </div>
                <div className="min-w-0 flex-1 overflow-hidden">
                  <p className="text-[11px] uppercase tracking-wider font-bold text-muted-foreground flex items-center gap-1.5">
                    <span>Document #{docIdx + 1}</span>
                    {doc.file_size ? (
                      <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-medium text-foreground">
                        {doc.file_size}
                      </span>
                    ) : null}
                  </p>
                  <p className="text-sm font-bold text-foreground break-words line-clamp-2 mt-0.5" title={doc.title}>
                    {doc.title}
                  </p>
                  {doc.file_name && doc.file_name !== doc.title ? (
                    <p className="text-[11px] text-muted-foreground mt-0.5 break-all truncate font-mono">
                      {doc.file_name}
                    </p>
                  ) : null}
                </div>
              </div>

              <div className="pt-2">
                {!isGated && doc.file_url ? (
                  <div className="flex items-center gap-2">
                    <a
                      href={resolveMediaUrl(doc.file_url)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-primary/10 text-primary hover:bg-primary/20 text-xs font-semibold py-2 px-3 transition-colors text-center cursor-pointer"
                      title="Open and view PDF in a new browser tab"
                    >
                      <Eye className="size-3.5 shrink-0" />
                      <span>View PDF ↗</span>
                    </a>
                    <a
                      href={resolveMediaUrl(doc.file_url)}
                      target="_blank"
                      rel="noopener noreferrer"
                      download={doc.file_name || "document.pdf"}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 text-xs font-semibold py-2 px-3 transition-colors text-center cursor-pointer shadow-2xs"
                      title="Download document to computer"
                    >
                      <Download className="size-3.5 shrink-0" />
                      <span>Download</span>
                    </a>
                  </div>
                ) : isGated ? (
                  <Button
                    size="sm"
                    onClick={() => setSubModalOpen(true)}
                    className="w-full bg-saffron text-navy-dark hover:bg-saffron/90 font-bold text-xs cursor-pointer shadow-xs"
                  >
                    <Lock className="size-3.5 mr-1.5" />
                    Unlock PDF Document (Pro)
                  </Button>
                ) : (
                  <div className="inline-flex items-center gap-1.5 text-xs text-muted-foreground py-1">
                    <CheckCircle2 className="size-3.5 text-emerald-500 shrink-0" />
                    <span>Specs detailed in online brief above</span>
                  </div>
                )}
              </div>
            </div>
          ))}

          {/* Official Tender Source & Submission Portal */}
          {(opp.source_url || opp.submission_portal) && (
            <div className="rounded-xl border border-border/80 bg-card p-4 flex flex-col justify-between space-y-3 min-w-0 overflow-hidden shadow-2xs">
              <div className="flex items-start gap-3 min-w-0">
                <div className="flex size-10 items-center justify-center rounded-lg bg-primary/10 text-primary shrink-0">
                  <ExternalLink className="size-5" />
                </div>
                <div className="min-w-0 flex-1 overflow-hidden">
                  <p className="text-[11px] uppercase tracking-wider font-bold text-muted-foreground">Government / Buyer Portal</p>
                  <p className="text-sm font-bold text-foreground break-all line-clamp-2 mt-0.5" title={!isGated ? (opp.submission_portal || opp.source_url || 'Direct E-Tendering') : '[Locked — Pro Members Only]'}>
                    {!isGated ? (opp.submission_portal || opp.source_url || 'Direct E-Tendering') : '[Locked — Pro Members Only]'}
                  </p>
                  <p className="text-[11px] text-muted-foreground mt-1 break-words">
                    Official portal for bid submissions and RFQ queries
                  </p>
                </div>
              </div>

              <div className="pt-2">
                {!isGated ? (
                  <a
                    href={opp.source_url || opp.submission_portal || '#'}
                    target="_blank"
                    rel="noreferrer"
                    className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 text-xs font-bold py-2 px-3 transition-colors shadow-xs text-center break-words"
                  >
                    <span>Open Official Tender Link</span>
                    <ExternalLink className="size-3.5 shrink-0" />
                  </a>
                ) : (
                  <Button
                    size="sm"
                    onClick={() => setSubModalOpen(true)}
                    className="w-full bg-saffron text-navy-dark hover:bg-saffron/90 font-bold text-xs cursor-pointer shadow-xs"
                  >
                    <Crown className="size-3.5 mr-1.5 fill-current" />
                    Unlock Official Bidding Link (Pro)
                  </Button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Bottom CTA & Assistance Banner */}
      <div className="surface p-6 sm:p-8 bg-gradient-to-r from-card via-card to-saffron/10 border border-saffron/30 rounded-2xl flex flex-col sm:flex-row items-center justify-between gap-5">
        <div className="space-y-1 text-center sm:text-left">
          <h3 className="font-display text-lg font-bold">Need Bidding or Certification Support?</h3>
          <p className="text-xs sm:text-sm text-muted-foreground max-w-xl">
            AABA trade facilitators assist verified Indian exporters with SASO Saber testing, CEPA Certificate of Origin, and container freight quotes.
          </p>
        </div>
        <Button asChild className="bg-saffron text-navy-dark hover:bg-saffron/90 font-bold text-xs shrink-0 h-10 px-5 shadow-xs">
          <Link to="/workspace">Go to Workspace</Link>
        </Button>
      </div>

      {/* Subscription modal */}
      <SubscriptionModal open={subModalOpen} onOpenChange={setSubModalOpen} defaultPlan="annual" />
    </div>
  );
}
