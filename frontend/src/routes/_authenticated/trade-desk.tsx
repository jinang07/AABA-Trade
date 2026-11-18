import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, useEffect } from "react";
import { djangoApi } from "@/lib/api";
import { useProfile } from "@/lib/auth";
import { money, shortDate } from "@/lib/aaba";
import { Button } from "@/components/ui/button";
import { LeadQualificationDeskModal } from "@/components/aaba/LeadQualificationDeskModal";
import {
  Bot,
  ShieldCheck,
  Building,
  Handshake,
  MessageSquare,
  Clock,
  ArrowRight,
  Sparkles,
  Package,
  Star,
  CheckCircle2,
  DollarSign,
  AlertCircle,
  Inbox,
  Filter,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface TradeDeskSearchParams {
  deskId?: string;
  rfqId?: string;
}

export const Route = createFileRoute("/_authenticated/trade-desk")({
  validateSearch: (search: Record<string, unknown>): TradeDeskSearchParams => {
    return {
      deskId: typeof search.deskId === "string" ? search.deskId : undefined,
      rfqId: typeof search.rfqId === "string" ? search.rfqId : undefined,
    };
  },
  head: () => ({
    meta: [
      { title: "Trade Desk & Negotiation — AABA" },
      {
        name: "description",
        content: "Automated Lead Qualification, parameter negotiation, and shielded trade inquiries.",
      },
    ],
  }),
  component: TradeDeskPage,
});

function TradeDeskPage() {
  const { data: profile } = useProfile();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { deskId, rfqId } = Route.useSearch();
  const isBuyer = profile?.role === "buyer";

  // Selected desk for modal
  const [selectedDesk, setSelectedDesk] = useState<any | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [filterStatus, setFilterStatus] = useState<"all" | "negotiating" | "agreed">("all");

  // Fetch all trade desks for current user
  const { data: desks = [], isLoading, refetch } = useQuery({
    queryKey: ["all-user-trade-desks", profile?.id],
    queryFn: async () => {
      if (!profile?.id) return [];
      const { data, error } = await djangoApi
        .from("lead_desks")
        .select("*")
        .order("updated_at", { ascending: false });
      if (error) return [];
      return data ?? [];
    },
    enabled: Boolean(profile?.id),
    refetchInterval: 12000,
  });

  // Direct desk lookup if deskId is passed in search params (e.g. from notification)
  useQuery({
    queryKey: ["direct-desk-lookup", deskId],
    queryFn: async () => {
      if (!deskId) return null;
      const { data } = await djangoApi.from("lead_desks").select("*").eq("id", deskId).maybeSingle();
      if (data) {
        setSelectedDesk(data);
        setModalOpen(true);
      }
      return data;
    },
    enabled: Boolean(deskId && !selectedDesk),
  });

  // Auto-open desk when desks array loads
  useEffect(() => {
    if (deskId && desks.length > 0) {
      const match = desks.find((d: any) => d.id === deskId);
      if (match) {
        setSelectedDesk(match);
        setModalOpen(true);
      }
    } else if (rfqId && desks.length > 0) {
      const match = desks.find((d: any) => (d.rfq_id || d.rfq?.id || d.rfq) === rfqId);
      if (match) {
        setSelectedDesk(match);
        setModalOpen(true);
      }
    }
  }, [deskId, rfqId, desks]);

  const filteredDesks = desks.filter((d: any) => {
    if (filterStatus === "negotiating") return d.status !== "terms_agreed";
    if (filterStatus === "agreed") return d.status === "terms_agreed";
    return true;
  });

  function openDesk(desk: any) {
    setSelectedDesk(desk);
    setModalOpen(true);
  }

  function handleModalClose(open: boolean) {
    setModalOpen(open);
    if (!open) {
      setSelectedDesk(null);
      if (deskId || rfqId) {
        navigate({ search: {} as any });
      }
    }
  }

  return (
    <div className="w-full max-w-6xl space-y-6 min-w-0">
      {/* Top Banner */}
      <div className="surface p-4 sm:p-6 rounded-2xl border border-border/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 min-w-0">
        <div className="space-y-1 min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="flex size-7 sm:size-8 items-center justify-center rounded-xl bg-primary/10 text-primary shrink-0">
              <Bot className="size-4 sm:size-5" />
            </span>
            <h1 className="font-display text-lg sm:text-2xl font-bold tracking-tight text-foreground">
              Trade Desk & Negotiation
            </h1>
            <span className="text-[10px] sm:text-xs font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-500/15 border border-emerald-500/30 px-2 py-0.5 rounded-full flex items-center gap-1 whitespace-nowrap">
              <ShieldCheck className="size-3 sm:size-3.5" /> AABA Shield Active
            </span>
          </div>
          <p className="text-xs sm:text-sm text-muted-foreground max-w-2xl leading-relaxed">
            {isBuyer
              ? "Negotiate pricing, adjust delivery timelines, and verify compliance certifications with Indian exporters. Phone numbers and emails are masked to protect your privacy until mutual agreement."
              : "Review buyer counter-offers, propose production schedules, and finalize trade terms with verified GCC & African importers."}
          </p>
        </div>

        {/* Status filters */}
        <div className="flex items-center gap-1 bg-muted/50 p-1 rounded-xl border border-border/60 text-xs w-full sm:w-auto overflow-x-auto shrink-0">
          <button
            type="button"
            onClick={() => setFilterStatus("all")}
            className={cn(
              "px-2.5 py-1 sm:px-3 sm:py-1.5 rounded-lg font-semibold transition-all cursor-pointer text-[11px] sm:text-xs whitespace-nowrap flex-1 sm:flex-initial text-center",
              filterStatus === "all"
                ? "bg-background text-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            All ({desks.length})
          </button>
          <button
            type="button"
            onClick={() => setFilterStatus("negotiating")}
            className={cn(
              "px-2.5 py-1 sm:px-3 sm:py-1.5 rounded-lg font-semibold transition-all cursor-pointer text-[11px] sm:text-xs whitespace-nowrap flex-1 sm:flex-initial text-center",
              filterStatus === "negotiating"
                ? "bg-background text-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            Under Negotiation
          </button>
          <button
            type="button"
            onClick={() => setFilterStatus("agreed")}
            className={cn(
              "px-2.5 py-1 sm:px-3 sm:py-1.5 rounded-lg font-semibold transition-all cursor-pointer text-[11px] sm:text-xs whitespace-nowrap flex-1 sm:flex-initial text-center",
              filterStatus === "agreed"
                ? "bg-background text-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            Finalized Deals
          </button>
        </div>
      </div>

      {/* Main Trade Desk List */}
      <div className="space-y-4">
        {isLoading && (
          <div className="grid gap-4 md:grid-cols-2">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="surface p-5 sm:p-6 rounded-2xl animate-pulse space-y-4">
                <div className="flex items-center gap-3">
                  <div className="size-10 bg-muted rounded-full" />
                  <div className="space-y-1.5 flex-1">
                    <div className="h-4 bg-muted rounded w-1/3" />
                    <div className="h-3 bg-muted rounded w-1/2" />
                  </div>
                </div>
                <div className="h-4 bg-muted rounded w-4/5" />
              </div>
            ))}
          </div>
        )}

        {!isLoading && filteredDesks.length > 0 && (
          <div className="grid gap-4 md:grid-cols-2">
            {filteredDesks.map((d: any) => {
              const counterParty = isBuyer ? d.supplier : d.buyer;
              const isFinalized = d.status === "terms_agreed";

              return (
                <div
                  key={d.id}
                  className={cn(
                    "surface p-4 sm:p-5 rounded-xl sm:rounded-2xl border transition-all hover:border-primary/50 hover:shadow-sm space-y-3.5 flex flex-col justify-between min-w-0 overflow-hidden",
                    isFinalized
                      ? "border-emerald-500/40 bg-emerald-500/[0.02]"
                      : "border-border/80"
                  )}
                >
                  <div className="space-y-3 min-w-0">
                    <div className="flex items-start justify-between gap-2 min-w-0">
                      <div className="min-w-0 flex-1">
                        <span className="text-[10px] sm:text-[11px] font-semibold text-primary uppercase tracking-wider block truncate">
                          {d.rfq_product_title || "Requirement"}
                        </span>
                        <h2 className="font-display text-sm sm:text-base font-bold text-foreground mt-0.5 truncate">
                          {counterParty?.company_name || (isBuyer ? "Verified Exporter" : "Verified Importer")}
                        </h2>
                        <p className="text-[11px] sm:text-xs text-muted-foreground truncate">
                          {counterParty?.city ? `${counterParty.city}, ` : ""}{counterParty?.country || "International"}
                        </p>
                      </div>

                      <span
                        className={cn(
                          "px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-full text-[10px] sm:text-xs font-bold shrink-0 whitespace-nowrap",
                          isFinalized
                            ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30"
                            : d.counter_status === "pending"
                              ? "bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30"
                              : "bg-blue-500/15 text-blue-600 dark:text-blue-400 border border-blue-500/30"
                        )}
                      >
                        {isFinalized
                          ? "✓ Deal Finalized"
                          : d.counter_status === "pending"
                            ? "⚡ Counter Pending"
                            : "Negotiating"}
                      </span>
                    </div>

                    {/* Terms summary box */}
                    <div className="grid grid-cols-2 gap-2 bg-muted/40 rounded-xl p-2.5 sm:p-3 text-[11px] sm:text-xs min-w-0">
                      <div className="min-w-0">
                        <span className="text-[10px] sm:text-[11px] text-muted-foreground block truncate">Active Price:</span>
                        <p className="font-bold text-foreground mt-0.5 break-words">
                          {d.agreed_price ? `${d.agreed_currency || "USD"} ${d.agreed_price} (${d.agreed_incoterm || "FOB"})` : "Under Discussion"}
                        </p>
                        {d.counter_status === "pending" && (
                          <span className="text-[10px] text-amber-600 font-semibold block mt-0.5 truncate" title={d.last_counter_summary || `${d.last_counter_currency || "USD"} ${d.last_counter_price}`}>
                            Pending counter: {d.last_counter_summary || `${d.last_counter_currency || "USD"} ${d.last_counter_price}`}
                          </span>
                        )}
                      </div>
                      <div className="min-w-0">
                        <span className="text-[10px] sm:text-[11px] text-muted-foreground block truncate">Target Timeline:</span>
                        <p className="font-bold text-foreground mt-0.5 break-words">
                          {d.agreed_timeline_days ? `${d.agreed_timeline_days} days` : (d.rfq_delivery_timeline || "Standard")}
                        </p>
                      </div>
                    </div>

                    {/* Messages preview */}
                    <div className="flex items-center justify-between text-[11px] sm:text-xs text-muted-foreground pt-1 border-t border-border/40 min-w-0">
                      <span className="flex items-center gap-1.5 truncate mr-2">
                        <MessageSquare className="size-3.5 text-primary shrink-0" />
                        <span className="truncate">{d.messages?.length ?? 1} updates</span>
                      </span>
                      <span className="shrink-0">{shortDate(d.updated_at || d.created_at)}</span>
                    </div>
                  </div>

                  <Button
                    onClick={() => openDesk(d)}
                    className="w-full text-xs font-bold gap-1.5 bg-primary/10 text-primary border border-primary/30 hover:bg-primary/20 h-9"
                  >
                    <Bot className="size-4" />
                    <span>Open Trade Desk & Chat →</span>
                  </Button>
                </div>
              );
            })}
          </div>
        )}

        {/* Empty state when no active desks yet */}
        {!isLoading && filteredDesks.length === 0 && (
          <div className="surface p-8 sm:p-12 text-center rounded-2xl border border-border/80 space-y-4 max-w-xl mx-auto">
            <div className="size-14 rounded-2xl bg-primary/10 text-primary flex items-center justify-center mx-auto">
              <Bot className="size-7" />
            </div>
            <div className="space-y-1">
              <h2 className="font-display font-bold text-lg text-foreground">
                No Active Trade Negotiations Yet
              </h2>
              <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                {isBuyer
                  ? "When Indian exporters submit quotations on your requirements, you can open the Trade Desk to negotiate pricing, sample offers, and delivery terms."
                  : "Submit quotations on Live RFQs to initiate automated trade desks with verified African and Arab importers."}
              </p>
            </div>

            <div className="pt-2 flex flex-wrap justify-center gap-3">
              {isBuyer ? (
                <Button asChild className="gap-2">
                  <Link to="/post-rfq">Go to My Requirements / Post RFQ →</Link>
                </Button>
              ) : (
                <Button asChild className="gap-2">
                  <Link to="/live-rfqs">Browse Live RFQs & Submit Quotes →</Link>
                </Button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Embedded Lead Qualification Desk Modal */}
      {selectedDesk && (
        <LeadQualificationDeskModal
          open={modalOpen}
          onOpenChange={handleModalClose}
          rfqId={selectedDesk.rfq_id || selectedDesk.rfq?.id || selectedDesk.rfq}
          supplierId={selectedDesk.supplier_id || selectedDesk.supplier?.id}
          quoteId={selectedDesk.quote_id || selectedDesk.quote?.id}
          rfqTitle={selectedDesk.rfq_product_title}
          onDealFinalized={() => {
            refetch();
            queryClient.invalidateQueries();
          }}
        />
      )}
    </div>
  );
}
