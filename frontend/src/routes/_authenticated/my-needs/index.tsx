import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { djangoApi } from "@/lib/api";
import { useProfile } from "@/lib/auth";
import { money, shortDate, daysLeft } from "@/lib/aaba";
import type { RFQRequest } from "@/lib/django-types";
import { StatusPill, TierBadge } from "@/components/aaba/Brand";
import { Button } from "@/components/ui/button";
import { CurrentPlanModal } from "@/components/aaba/CurrentPlanModal";
import { EditRequirementModal } from "@/components/aaba/EditRequirementModal";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  FileText,
  Plus,
  ArrowRight,
  Inbox,
  Clock,
  Sparkles,
  Layers,
  MapPin,
  Tag,
  ShieldCheck,
  Award,
  Pencil,
  Trash2,
} from "lucide-react";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/my-needs/")({
  head: () => ({
    meta: [
      { title: "My Requirements — AABA" },
      { name: "description", content: "All RFQs you posted and the quotes they attracted." },
      { property: "og:title", content: "My Requirements — AABA" },
      { property: "og:description", content: "All RFQs you posted and the quotes they attracted." },
    ],
  }),
  component: MyNeeds,
});

function MyNeeds() {
  const { data: profile } = useProfile();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState<"all" | "open" | "fulfilled">("all");
  const [planModalOpen, setPlanModalOpen] = useState(false);
  const [editingRfq, setEditingRfq] = useState<RFQRequest | null>(null);
  const [deletingRfq, setDeletingRfq] = useState<RFQRequest | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  async function handleDeleteRfq() {
    if (!deletingRfq) return;
    setIsDeleting(true);
    try {
      const { error } = await djangoApi
        .from("rfq_requests")
        .delete()
        .eq("id", deletingRfq.id);

      if (error) throw error;

      toast.success("Requirement deleted successfully");
      setDeletingRfq(null);
      await queryClient.invalidateQueries({ queryKey: ["my-needs"] });
      await queryClient.invalidateQueries({ queryKey: ["buyer-requirements"] });
      await queryClient.invalidateQueries({ queryKey: ["overview"] });
      await queryClient.invalidateQueries({ queryKey: ["live-rfqs"] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to delete requirement.");
    } finally {
      setIsDeleting(false);
    }
  }

  const { data, isLoading } = useQuery({
    enabled: !!profile,
    queryKey: ["my-needs", profile?.id],
    queryFn: async () => {
      if (!profile) return { rfqs: [], quotes: [] };
      const { data: rfqs, error: rfqErr } = await djangoApi
        .from("rfq_requests")
        .select("*")
        .eq("buyer_id", profile.id)
        .order("created_at", { ascending: false });

      if (rfqErr) {
        console.error("Failed to load RFQs:", rfqErr);
      }

      const { data: quotes, error: quoteErr } = await djangoApi
        .from("rfq_quotes")
        .select("id, rfq_id, unit_price, status");

      if (quoteErr) {
        console.error("Failed to load quotes:", quoteErr);
      }

      return {
        rfqs: rfqs ?? [],
        quotes: quotes ?? [],
      };
    },
  });

  const rfqs = data?.rfqs ?? [];
  const quotes = data?.quotes ?? [];

  const filteredRfqs = rfqs.filter((r) => {
    if (filter === "open") return r.status === "open";
    if (filter === "fulfilled") return r.status === "fulfilled" || r.status === "closed";
    return true;
  });

  const totalQuotesCount = quotes.filter((q) =>
    rfqs.some((r) => r.id === q.rfq_id)
  ).length;

  return (
    <div className="space-y-6">
      {/* Header with Navigation and Quick Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-2 border-b border-border/60">
        <div>
          <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded-full bg-primary/10 text-primary text-xs font-semibold mb-2">
            <FileText className="size-3.5" />
            <span>Buyer Command Center</span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
            My Posted Requirements
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Manage your RFQs, monitor live exporter quotations, and compare bids side by side.
          </p>
        </div>
        <div className="flex items-center gap-2.5 shrink-0">
          <Button
            asChild
            className="bg-primary text-primary-foreground hover:bg-primary/90 font-semibold shadow-sm gap-2"
          >
            <Link to="/post-rfq">
              <Plus className="size-4" />
              <span>Post New RFQ</span>
            </Link>
          </Button>
        </div>
      </div>

      {profile?.role === "supplier" && (
        <div className="surface p-4 rounded-xl border border-primary/30 bg-primary/5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="size-9 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
              <Inbox className="size-5" />
            </div>
            <div>
              <p className="text-sm font-bold text-foreground">You are logged in as an Exporter / Supplier</p>
              <p className="text-xs text-muted-foreground">Looking to view active buying requirements and quote on them? Head over to Live RFQs.</p>
            </div>
          </div>
          <Button asChild size="sm" className="gap-2 shrink-0">
            <Link to="/live-rfqs">
              <Inbox className="size-3.5" />
              <span>Browse Live Requirements</span>
            </Link>
          </Button>
        </div>
      )}

      {/* Gold Shield Status & Importance for Buyers */}
      {profile?.role === "buyer" && (
        <div className="surface rounded-xl border border-amber-500/35 bg-gradient-to-r from-amber-500/10 via-amber-500/5 to-transparent p-4 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-2xs">
          <div className="flex items-start gap-3">
            <div className="flex size-9 items-center justify-center rounded-lg bg-amber-500 text-slate-950 shrink-0 mt-0.5 shadow-xs">
              <ShieldCheck className="size-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                  {rfqs.length >= 3 ? "Gold Shield Importer Active" : `Gold Shield Progress: ${Math.min(3, rfqs.length)}/3 RFQs`}
                </span>
                <TierBadge tier={rfqs.length >= 3 ? "gold" : "verified"} onClick={() => setPlanModalOpen(true)} />
              </div>
              <h3 className="font-display text-sm sm:text-base font-bold text-foreground mt-0.5">
                {rfqs.length >= 3
                  ? "Your Buying Requirements Enjoy Maximum Exporter Priority"
                  : "Why Unlock Gold Shield on AABA?"}
              </h3>
              <p className="text-xs text-muted-foreground mt-1 leading-relaxed max-w-2xl">
                {rfqs.length >= 3
                  ? "As a Gold Shield buyer, your RFQs are featured with top visibility across exporter feeds, attracting 3x faster bids and the lowest wholesale FOB/CIF pricing."
                  : `Gold Shield buyers get 3x faster quotations, top-of-feed placement, and preferential wholesale FOB rates from verified Indian manufacturers. Post ${Math.max(0, 3 - rfqs.length)} more requirement to activate!`}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0 self-start md:self-center">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setPlanModalOpen(true)}
              className="text-xs font-semibold cursor-pointer gap-1.5 border-amber-500/40 text-amber-700 dark:text-amber-400 hover:bg-amber-500/10"
            >
              <Award className="size-3.5" />
              <span>Why Gold Shield?</span>
            </Button>
            {rfqs.length < 3 && (
              <Button asChild size="sm" className="bg-primary text-primary-foreground font-semibold text-xs gap-1.5">
                <Link to="/post-rfq">
                  <Plus className="size-3.5" />
                  <span>Post RFQ ({rfqs.length}/3)</span>
                </Link>
              </Button>
            )}
          </div>
        </div>
      )}

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-4">
        <div className="surface p-4 rounded-xl border border-border/60">
          <div className="flex items-center justify-between text-muted-foreground mb-1">
            <span className="text-xs font-medium">Total RFQs</span>
            <Layers className="size-4 text-primary" />
          </div>
          <p className="font-display text-2xl font-bold text-foreground">{rfqs.length}</p>
          <span className="text-[11px] text-muted-foreground">Active & fulfilled</span>
        </div>

        <div className="surface p-4 rounded-xl border border-border/60">
          <div className="flex items-center justify-between text-muted-foreground mb-1">
            <span className="text-xs font-medium">Open Demand</span>
            <Clock className="size-4 text-emerald-500" />
          </div>
          <p className="font-display text-2xl font-bold text-emerald-600 dark:text-emerald-400">
            {rfqs.filter((r) => r.status === "open").length}
          </p>
          <span className="text-[11px] text-muted-foreground">Awaiting or reviewing quotes</span>
        </div>

        <div className="surface p-4 rounded-xl border border-border/60 col-span-2 sm:col-span-1">
          <div className="flex items-center justify-between text-muted-foreground mb-1">
            <span className="text-xs font-medium">Quotes Received</span>
            <Inbox className="size-4 text-amber-500" />
          </div>
          <p className="font-display text-2xl font-bold text-amber-600 dark:text-amber-400">
            {totalQuotesCount}
          </p>
          <span className="text-[11px] text-muted-foreground">From verified exporters</span>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-2 border-b border-border/60 pb-2">
        <button
          onClick={() => setFilter("all")}
          className={cn(
            "px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer",
            filter === "all"
              ? "bg-primary text-primary-foreground shadow-xs"
              : "text-muted-foreground hover:bg-muted"
          )}
        >
          All ({rfqs.length})
        </button>
        <button
          onClick={() => setFilter("open")}
          className={cn(
            "px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer",
            filter === "open"
              ? "bg-primary text-primary-foreground shadow-xs"
              : "text-muted-foreground hover:bg-muted"
          )}
        >
          Open ({rfqs.filter((r) => r.status === "open").length})
        </button>
        <button
          onClick={() => setFilter("fulfilled")}
          className={cn(
            "px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer",
            filter === "fulfilled"
              ? "bg-primary text-primary-foreground shadow-xs"
              : "text-muted-foreground hover:bg-muted"
          )}
        >
          Fulfilled ({rfqs.filter((r) => r.status === "fulfilled" || r.status === "closed").length})
        </button>
      </div>

      {/* Loading Skeleton */}
      {isLoading && (
        <div className="space-y-4">
          {[1, 2].map((i) => (
            <div key={i} className="surface p-5 rounded-xl animate-pulse space-y-3">
              <div className="h-5 bg-muted rounded w-1/3" />
              <div className="h-4 bg-muted rounded w-1/2" />
              <div className="h-4 bg-muted rounded w-1/4" />
            </div>
          ))}
        </div>
      )}

      {/* RFQ List */}
      {!isLoading && (
        <div className="space-y-4">
          {filteredRfqs.map((r) => {
            const rfqQuotes = quotes.filter((q) => q.rfq_id === r.id);
            const quoteCount = rfqQuotes.length;
            const hasAccepted = rfqQuotes.some(
              (q) => q.status === "accepted" || q.status === "contract_issued"
            );

            return (
              <Link
                key={r.id}
                to="/my-needs/$rfqId"
                params={{ rfqId: r.id }}
                className="surface block p-5 rounded-xl border border-border/70 hover:border-primary/50 transition-all hover:shadow-md group"
              >
                <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                  <div className="space-y-1.5 flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <StatusPill status={r.status} />
                      {hasAccepted && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 bg-emerald-500/15 border border-emerald-500/30 px-2 py-0.5 rounded-full">
                          <Sparkles className="size-3" />
                          <span>Deal Accepted</span>
                        </span>
                      )}
                    </div>

                    <h3 className="font-display text-base sm:text-lg font-bold text-foreground group-hover:text-primary transition-colors break-words [overflow-wrap:anywhere] leading-snug">
                      {r.product_title}
                    </h3>

                    <div className="flex items-center gap-3 text-xs text-muted-foreground flex-wrap pt-0.5">
                      <span className="font-medium text-foreground">
                        {r.quantity} {r.unit}
                      </span>
                      <span>•</span>
                      <span className="inline-flex items-center gap-1">
                        <Tag className="size-3" />
                        <span>HS {r.hs_code || "General"}</span>
                      </span>
                      <span>•</span>
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="size-3" />
                        <span>
                          {r.incoterm} {r.destination_port ? `· ${r.destination_port}` : "· GCC / Arab port"}
                        </span>
                      </span>
                    </div>

                    {r.product_description && (
                      <p className="text-xs text-muted-foreground/90 line-clamp-2 pt-1">
                        {r.product_description}
                      </p>
                    )}
                  </div>

                  <div className="flex sm:flex-col items-center sm:items-end justify-between sm:justify-center gap-2 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-border/40">
                    <div className="text-left sm:text-right">
                      <span className="text-[11px] text-muted-foreground block">
                        Quotes Received
                      </span>
                      <span
                        className={cn(
                          "inline-flex items-center gap-1.5 font-bold text-sm px-2.5 py-0.5 rounded-full border",
                          quoteCount > 0
                            ? "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/30"
                            : "bg-muted text-muted-foreground border-border/60"
                        )}
                      >
                        <Inbox className="size-3.5" />
                        <span>{quoteCount} {quoteCount === 1 ? "quote" : "quotes"}</span>
                      </span>
                    </div>

                    <div className="inline-flex items-center text-xs font-semibold text-primary group-hover:translate-x-0.5 transition-transform">
                      <span>View & Compare</span>
                      <ArrowRight className="size-3.5 ml-1" />
                    </div>
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-border/50 flex flex-wrap items-center justify-between text-xs text-muted-foreground gap-3">
                  <div className="flex items-center gap-4 flex-wrap">
                    {r.target_price && (
                      <span>
                        <span className="text-muted-foreground">Target Price: </span>
                        <span className="font-semibold text-foreground">
                          {money(r.target_price, r.currency || "USD")} / {r.unit}
                        </span>
                      </span>
                    )}
                    {r.decision_deadline && (
                      <span className="inline-flex items-center gap-1">
                        <Clock className="size-3 text-muted-foreground" />
                        <span>Decision by: </span>
                        <span className="font-semibold text-foreground">
                          {shortDate(r.decision_deadline)} ({daysLeft(r.decision_deadline)}d left)
                        </span>
                      </span>
                    )}
                    <span className="text-[11px] text-muted-foreground">
                      Posted on {shortDate(r.created_at)}
                    </span>
                  </div>

                  <div className="flex items-center gap-2" onClick={(e) => { e.preventDefault(); e.stopPropagation(); }}>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        setEditingRfq(r);
                      }}
                      className="h-7 px-2.5 text-xs font-semibold gap-1.5 border-border hover:bg-primary/10 hover:text-primary hover:border-primary/40 cursor-pointer"
                    >
                      <Pencil className="size-3" />
                      <span>Edit</span>
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        setDeletingRfq(r);
                      }}
                      className="h-7 px-2.5 text-xs font-semibold gap-1.5 border-destructive/30 text-destructive hover:bg-destructive/10 hover:border-destructive/60 cursor-pointer"
                    >
                      <Trash2 className="size-3" />
                      <span>Delete</span>
                    </Button>
                  </div>
                </div>
              </Link>
            );
          })}

          {filteredRfqs.length === 0 && (
            <div className="surface p-10 rounded-xl border border-dashed border-border text-center space-y-4">
              <div className="size-12 rounded-full bg-primary/10 text-primary flex items-center justify-center mx-auto">
                <FileText className="size-6" />
              </div>
              <div className="space-y-1">
                <h3 className="font-display text-lg font-bold">No posted requirements found</h3>
                <p className="text-sm text-muted-foreground max-w-md mx-auto">
                  {filter === "all"
                    ? "You haven't posted any requirements yet. Post your first RFQ to receive competitive FOB/CIF quotations from verified exporters."
                    : `No ${filter} requirements match your filter.`}
                </p>
              </div>
              <Button asChild className="gap-2">
                <Link to="/post-rfq">
                  <Plus className="size-4" />
                  <span>Post Your First Requirement</span>
                </Link>
              </Button>
            </div>
          )}
        </div>
      )}

      {profile && (
        <CurrentPlanModal
          open={planModalOpen}
          onOpenChange={setPlanModalOpen}
          profile={profile}
          trustTier={rfqs.length >= 3 ? "gold" : "verified"}
          buyerRfqCount={rfqs.length}
        />
      )}

      {/* Edit Requirement Modal */}
      <EditRequirementModal
        open={Boolean(editingRfq)}
        onOpenChange={(open) => !open && setEditingRfq(null)}
        rfq={editingRfq}
        onSuccess={() => {
          queryClient.invalidateQueries({ queryKey: ["my-needs"] });
          queryClient.invalidateQueries({ queryKey: ["buyer-requirements"] });
          queryClient.invalidateQueries({ queryKey: ["overview"] });
        }}
      />

      {/* Delete Confirmation Dialog */}
      <Dialog open={Boolean(deletingRfq)} onOpenChange={(open) => !open && setDeletingRfq(null)}>
        <DialogContent className="max-w-md p-6">
          <DialogHeader className="space-y-2 text-left">
            <div className="size-10 rounded-full bg-destructive/10 text-destructive flex items-center justify-center">
              <Trash2 className="size-5" />
            </div>
            <DialogTitle className="font-display text-lg font-bold">
              Delete Requirement?
            </DialogTitle>
            <DialogDescription className="text-xs sm:text-sm text-muted-foreground">
              Are you sure you want to delete{" "}
              <span className="font-semibold text-foreground">
                "{deletingRfq?.product_title}"
              </span>
              ? This will permanently remove this buying requirement and all associated exporter quotations. This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <div className="flex items-center justify-end gap-2 pt-4 border-t border-border mt-4">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={isDeleting}
              onClick={() => setDeletingRfq(null)}
              className="cursor-pointer"
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              disabled={isDeleting}
              onClick={handleDeleteRfq}
              className="gap-1.5 font-semibold cursor-pointer"
            >
              {isDeleting ? "Deleting..." : "Delete Requirement"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
