import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { djangoApi } from "@/lib/api";
import { shortDate } from "@/lib/aaba";
import { useProfile } from "@/lib/auth";
import { SubscriptionModal } from "@/components/aaba/SubscriptionModal";
import { Button } from "@/components/ui/button";
import {
  BookOpen,
  ArrowLeft,
  Eye,
  FileText,
  Download,
  ExternalLink,
  CheckCircle2,
  Lock,
  Crown,
  ShieldCheck,
  Calendar,
  Globe2,
} from "lucide-react";
import { cn } from "@/lib/utils";

export const Route = createFileRoute(
  "/_authenticated/knowledge/$articleId",
)({
  head: () => ({
    meta: [
      { title: "Compliance Guide — AABA Knowledge Hub" },
      {
        name: "description",
        content: "Step-by-step trade compliance guide, official circulars, and PDF handbooks.",
      },
    ],
  }),
  component: KnowledgeDetail,
  errorComponent: () => (
    <div className="surface p-8 text-center space-y-3">
      <p className="text-sm font-semibold text-destructive">
        This compliance guide could not be found or loaded.
      </p>
      <Button asChild variant="outline" size="sm">
        <Link to="/knowledge">← Return to Knowledge Hub</Link>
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

function KnowledgeDetail() {
  const { articleId } = Route.useParams();
  const { data: profile } = useProfile();
  const [subModalOpen, setSubModalOpen] = useState(false);

  const isSubscribed = Boolean(profile?.is_subscribed);
  const isSupplier = profile?.role === "supplier";

  const { data: article, isLoading } = useQuery({
    queryKey: ["knowledge-detail", articleId],
    queryFn: async () => {
      const { data, error } = await djangoApi
        .from("knowledge_articles")
        .select("*")
        .eq("id", articleId)
        .maybeSingle();
      if (error) throw error;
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

  if (!article) {
    return (
      <div className="max-w-3xl surface p-8 text-center space-y-4">
        <h2 className="font-display text-xl font-bold">Article Not Found</h2>
        <p className="text-sm text-muted-foreground">
          The requested compliance guide does not exist or has been moved.
        </p>
        <Button asChild>
          <Link to="/knowledge">Browse Knowledge Hub</Link>
        </Button>
      </div>
    );
  }

  const isLocked = isSupplier && !isSubscribed;

  return (
    <div className="max-w-4xl space-y-6">
      {/* Top Navigation */}
      <div>
        <Link
          to="/knowledge"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground transition-colors"
        >
          <ArrowLeft className="size-3.5" />
          <span>All Compliance Guides</span>
        </Link>
      </div>

      {/* Main Article Header */}
      <div className="surface p-6 sm:p-8 space-y-5 border-l-4 border-l-teal">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="rounded-full bg-teal/15 border border-teal/30 px-3 py-1 text-xs font-bold text-teal uppercase tracking-wider">
              {article.category}
            </span>
            {article.region && (
              <span className="rounded-full bg-saffron/15 border border-saffron/30 px-3 py-1 text-xs font-semibold text-saffron">
                {article.region}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Calendar className="size-3.5" />
            <span>Published {shortDate(article.created_at)}</span>
          </div>
        </div>

        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-foreground leading-tight break-words">
            {article.title}
          </h1>
          <p className="mt-3 text-sm sm:text-base text-muted-foreground leading-relaxed break-words">
            {article.summary}
          </p>
        </div>
      </div>

      {/* Key Compliance Checklist / Takeaways */}
      {article.key_takeaways && (
        <div className="surface p-6 sm:p-7 space-y-3 bg-gradient-to-br from-card via-card to-teal/[0.04] border border-teal/30 min-w-0">
          <h2 className="font-display text-base sm:text-lg font-bold flex items-center gap-2 text-foreground">
            <ShieldCheck className="size-5 text-teal shrink-0" />
            <span>Key Takeaways & Regulatory Checklist</span>
          </h2>
          <div className="text-xs sm:text-sm leading-relaxed text-foreground whitespace-pre-line font-medium break-words">
            {article.key_takeaways}
          </div>
        </div>
      )}

      {/* Main Body Content: Unlocked vs Gated */}
      <div className="surface p-6 sm:p-8 space-y-6 min-w-0">
        <h2 className="font-display text-lg font-bold flex items-center gap-2">
          <BookOpen className="size-5 text-primary shrink-0" />
          <span>Step-by-Step Operating Procedures</span>
        </h2>

        {!isLocked ? (
          <div className="text-sm sm:text-base leading-relaxed text-foreground whitespace-pre-line prose dark:prose-invert max-w-none break-words">
            {article.body || "Detailed procedure steps will be updated shortly."}
          </div>
        ) : (
          <div className="rounded-xl bg-amber-500/10 border border-amber-500/30 p-6 text-center space-y-4 min-w-0">
            <div className="flex size-12 items-center justify-center rounded-full bg-saffron/20 text-saffron mx-auto">
              <Lock className="size-6" />
            </div>
            <div className="space-y-1 max-w-md mx-auto">
              <h3 className="font-display text-lg font-bold text-foreground break-words">
                Complete Compliance Guide Locked
              </h3>
              <p className="text-xs text-muted-foreground leading-relaxed break-words">
                Upgrade to AABA Pro to unlock the full step-by-step documentation, DGFT filing instructions, and certified customs checklists.
              </p>
            </div>
            <Button
              size="lg"
              onClick={() => setSubModalOpen(true)}
              className="bg-saffron text-navy-dark hover:bg-saffron/90 font-bold text-xs h-10 px-6 cursor-pointer shadow-xs"
            >
              <Crown className="size-4 mr-2 fill-current" />
              Unlock All Compliance Guides
            </Button>
          </div>
        )}
      </div>

      {/* Official PDF Handbooks & External Authority Circulars */}
      <div className="surface p-6 sm:p-7 space-y-4 min-w-0 overflow-hidden">
        <div className="flex flex-wrap items-center justify-between border-b border-border/60 pb-3 gap-2">
          <h2 className="font-display text-lg font-semibold flex items-start sm:items-center gap-2 min-w-0">
            <Download className="size-5 text-primary shrink-0 mt-0.5 sm:mt-0" />
            <span className="leading-snug break-words">Downloadable Documents & Official Reference Links</span>
          </h2>
          <span className="text-xs text-muted-foreground shrink-0">
            {article.documents && article.documents.length > 0
              ? `${article.documents.length} Document${article.documents.length > 1 ? 's' : ''} Attached`
              : 'Verified Regulatory Reference'}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 min-w-0">
          {/* Documents list */}
          {(article.documents && article.documents.length > 0
            ? article.documents
            : article.pdf_url
            ? [
                {
                  id: 'primary',
                  title: article.pdf_name || 'Official-Compliance-Handbook.pdf',
                  file_url: article.pdf_url,
                  file_name: article.pdf_name || 'Official-Compliance-Handbook.pdf',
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
                {!isLocked && doc.file_url ? (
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
                      download={doc.file_name || "handbook.pdf"}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 text-xs font-semibold py-2 px-3 transition-colors text-center cursor-pointer shadow-2xs"
                      title="Download PDF document"
                    >
                      <Download className="size-3.5 shrink-0" />
                      <span>Download</span>
                    </a>
                  </div>
                ) : isLocked ? (
                  <Button
                    size="sm"
                    onClick={() => setSubModalOpen(true)}
                    className="w-full bg-saffron text-navy-dark hover:bg-saffron/90 font-bold text-xs cursor-pointer shadow-xs"
                  >
                    <Lock className="size-3.5 mr-1.5" />
                    Unlock Handbook PDF (Pro)
                  </Button>
                ) : (
                  <div className="inline-flex items-center gap-1.5 text-xs text-muted-foreground py-1">
                    <CheckCircle2 className="size-3.5 text-emerald-500 shrink-0" />
                    <span>Full guide text available online above</span>
                  </div>
                )}
              </div>
            </div>
          ))}

          {/* External Authority Portal */}
          {article.source_url && (
            <div className="rounded-xl border border-border/80 bg-card p-4 flex flex-col justify-between space-y-3 min-w-0 overflow-hidden shadow-2xs">
              <div className="flex items-start gap-3 min-w-0">
                <div className="flex size-10 items-center justify-center rounded-lg bg-primary/10 text-primary shrink-0">
                  <Globe2 className="size-5" />
                </div>
                <div className="min-w-0 flex-1 overflow-hidden">
                  <p className="text-[11px] uppercase tracking-wider font-bold text-muted-foreground">Government Portal</p>
                  <p className="text-sm font-bold text-foreground break-all line-clamp-2 mt-0.5" title={!isLocked ? (article.source_url || 'Official Authority') : '[Locked — Pro Members Only]'}>
                    {!isLocked ? (article.source_url || 'Official Authority') : '[Locked — Pro Members Only]'}
                  </p>
                  <p className="text-[11px] text-muted-foreground mt-1 break-words">
                    Official regulatory website and digital portal
                  </p>
                </div>
              </div>

              <div className="pt-2">
                {!isLocked ? (
                  <a
                    href={article.source_url}
                    target="_blank"
                    rel="noreferrer"
                    className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 text-xs font-bold py-2 px-3 transition-colors shadow-xs text-center break-words"
                  >
                    <span>Open Official Authority Circular</span>
                    <ExternalLink className="size-3.5 shrink-0" />
                  </a>
                ) : (
                  <Button
                    size="sm"
                    onClick={() => setSubModalOpen(true)}
                    className="w-full bg-saffron text-navy-dark hover:bg-saffron/90 font-bold text-xs cursor-pointer shadow-xs"
                  >
                    <Crown className="size-3.5 mr-1.5 fill-current" />
                    Unlock Authority Portal Link (Pro)
                  </Button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Subscription modal */}
      <SubscriptionModal open={subModalOpen} onOpenChange={setSubModalOpen} defaultPlan="annual" />
    </div>
  );
}
