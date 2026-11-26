import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { djangoApi } from "@/lib/api";
import { useProfile } from "@/lib/auth";
import { money, shortDate, getTrustTier } from "@/lib/aaba";
import { StatusPill, TierBadge } from "@/components/aaba/Brand";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  ArrowLeft,
  Phone,
  MessageCircle,
  Mail,
  Building,
  UserCheck,
  CheckCircle2,
  Clock,
  Sparkles,
  Copy,
  ExternalLink,
  ShieldCheck,
  AlertCircle,
  Bot,
  Handshake,
  Star,
  Pencil,
  Trash2,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { LeadQualificationDeskModal } from "@/components/aaba/LeadQualificationDeskModal";
import { RateSupplierModal } from "@/components/aaba/RateSupplierModal";
import { EditRequirementModal } from "@/components/aaba/EditRequirementModal";

function getSafeTelHref(phone: string | null | undefined): string {
  if (!phone) return "#";
  const sanitized = phone.replace(/[^0-9+]/g, "");
  return sanitized ? `tel:${sanitized}` : "#";
}

function getSafeWhatsAppHref(phone: string | null | undefined): string {
  if (!phone) return "#";
  const sanitized = phone.replace(/[^0-9]/g, "");
  return sanitized ? `https://wa.me/${sanitized}` : "#";
}

export const Route = createFileRoute("/_authenticated/my-needs/$rfqId")({
  head: () => ({
    meta: [
      { title: "Compare quotes — AABA" },
      { name: "description", content: "Compare exporter quotes and award the contract." },
      { property: "og:title", content: "Compare quotes — AABA" },
      { property: "og:description", content: "Compare exporter quotes and award the contract." },
    ],
  }),
  component: CompareQuotes,
  errorComponent: () => (
    <p className="text-sm text-destructive">This requirement could not be loaded.</p>
  ),
});

function CompareQuotes() {
  const { rfqId } = Route.useParams();
  const { data: profile } = useProfile();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [celebrationQuote, setCelebrationQuote] = useState<any | null>(null);
  const [tradeDeskOpen, setTradeDeskOpen] = useState(false);
  const [selectedQuoteForDesk, setSelectedQuoteForDesk] = useState<any | null>(null);
  const [rateModalOpen, setRateModalOpen] = useState(false);
  const [rateSupplierTarget, setRateSupplierTarget] = useState<{
    supplierId: string;
    supplierName: string;
    rfqId?: string;
  } | null>(null);

  const { data } = useQuery({
    queryKey: ["rfq-detail", rfqId],
    queryFn: async () => {
      const { data: rfq } = await djangoApi
        .from("rfq_requests")
        .select("*")
        .eq("id", rfqId)
        .maybeSingle();
      const { data: quotes } = await djangoApi
        .from("rfq_quotes")
        .select("*, supplier:profiles!rfq_quotes_supplier_id_fkey(*)")
        .eq("rfq_id", rfqId)
        .order("unit_price", { ascending: true });
      return { rfq, quotes: quotes ?? [] };
    },
  });

  const rfq = data?.rfq;
  const quotes = data?.quotes ?? [];
  const acceptedQuote = quotes.find((q) => q.status === "accepted");
  const isFulfilled =
    rfq?.status === "fulfilled" || rfq?.status === "fulfillment" || Boolean(acceptedQuote);

  const [editModalOpen, setEditModalOpen] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const isOwner = Boolean(
    profile &&
      rfq &&
      (rfq.buyer_id === profile.id ||
        (rfq as any).buyer?.id === profile.id ||
        profile.role === "admin")
  );

  async function handleDeleteRfq() {
    if (!rfq) return;
    setIsDeleting(true);
    try {
      const { error } = await djangoApi
        .from("rfq_requests")
        .delete()
        .eq("id", rfq.id);

      if (error) throw error;

      toast.success("Requirement deleted successfully");
      setDeleteConfirmOpen(false);
      await queryClient.invalidateQueries({ queryKey: ["my-needs"] });
      await queryClient.invalidateQueries({ queryKey: ["buyer-requirements"] });
      await queryClient.invalidateQueries({ queryKey: ["overview"] });
      await queryClient.invalidateQueries({ queryKey: ["live-rfqs"] });
      navigate({ to: "/my-needs" });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to delete requirement.");
    } finally {
      setIsDeleting(false);
    }
  }

  async function accept(quote: (typeof quotes)[number]) {
    if (!profile || !rfq) return;

    if (quote.active_negotiation?.is_negotiating) {
      toast.error("Negotiation in progress", {
        description: "Counter-offer is pending. Deal cannot be closed until terms are mutually accepted in the Trade Desk.",
      });
      setSelectedQuoteForDesk(quote);
      setTradeDeskOpen(true);
      return;
    }

    try {
      if (quote.active_negotiation?.is_agreed && quote.active_negotiation?.id) {
        // Finalize through trade desk so mutual agreed pricing and terms are recorded
        await djangoApi.leadDesks.finalizeDeal(quote.active_negotiation.id);
      } else {
        const now = new Date().toISOString();
        await djangoApi.from("rfq_quotes").update({ status: "accepted" }).eq("id", quote.id);
        await djangoApi
          .from("rfq_requests")
          .update({
            status: "fulfilled",
            fulfilled_at: now,
            closed_deal_quote_id: quote.id,
          })
          .eq("id", rfq.id);
      }

      // Invalidate queries to get refreshed data
      await queryClient.invalidateQueries();

      // Show celebratory modal with supplier contact details
      setCelebrationQuote(quote);
      toast.success("Quote accepted & requirement marked as fulfilled!", {
        description: `Supplier contact number unmasked: ${quote.supplier?.phone || "Available below"}`,
      });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not accept quote");
    }
  }

  function copyToClipboard(text: string | null | undefined, label: string) {
    if (!text) return;
    navigator.clipboard.writeText(text);
    toast.success(`${label} copied to clipboard!`);
  }

  if (!rfq) return <p className="text-sm text-muted-foreground">Loading requirement…</p>;

  return (
    <div className="w-full max-w-4xl space-y-6 min-w-0">
      <button
        type="button"
        onClick={() => {
          if (window.history.length > 1) {
            window.history.back();
          } else {
            navigate({ to: "/my-needs" });
          }
        }}
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground transition-colors py-1.5 px-3 rounded-lg bg-muted/60 hover:bg-muted cursor-pointer"
      >
        <ArrowLeft className="size-3.5" />
        <span>Back to My Requirements</span>
      </button>

      {/* Requirement Details Surface */}
      <div className="surface p-4 sm:p-6 min-w-0">
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 min-w-0">
          <div className="min-w-0 w-full flex-1">
            <div className="flex items-center justify-between sm:justify-start gap-2 flex-wrap mb-2.5">
              <StatusPill status={rfq.status} />
              {isOwner && (
                <div className="flex sm:hidden items-center gap-1.5 ml-auto">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setEditModalOpen(true)}
                    className="h-7 px-2.5 text-xs font-semibold gap-1 border-border hover:bg-primary/10 hover:text-primary hover:border-primary/40 cursor-pointer"
                  >
                    <Pencil className="size-3" />
                    <span>Edit</span>
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setDeleteConfirmOpen(true)}
                    className="h-7 px-2.5 text-xs font-semibold gap-1 border-destructive/30 text-destructive hover:bg-destructive/10 hover:border-destructive/60 cursor-pointer"
                  >
                    <Trash2 className="size-3" />
                    <span>Delete</span>
                  </Button>
                </div>
              )}
            </div>
            <h1 className="font-display text-xl sm:text-2xl font-bold break-words [overflow-wrap:anywhere] leading-snug text-foreground">
              {rfq.product_title}
            </h1>
            <p className="mt-1.5 text-xs sm:text-sm text-muted-foreground break-words leading-relaxed">
              {rfq.quantity} {rfq.unit} · HS {rfq.hs_code || "—"} · {rfq.incoterm}{" "}
              {rfq.destination_port ? `${rfq.destination_port} · ` : ""}Delivery:{" "}
              {rfq.delivery_timeline || "Within 30 days"}
            </p>
          </div>
          {isOwner && (
            <div className="hidden sm:flex items-center gap-1.5 shrink-0 pt-0.5">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setEditModalOpen(true)}
                className="h-8 px-2.5 text-xs font-semibold gap-1.5 border-border hover:bg-primary/10 hover:text-primary hover:border-primary/40 cursor-pointer"
              >
                <Pencil className="size-3.5" />
                <span>Edit</span>
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setDeleteConfirmOpen(true)}
                className="h-8 px-2.5 text-xs font-semibold gap-1.5 border-destructive/30 text-destructive hover:bg-destructive/10 hover:border-destructive/60 cursor-pointer"
              >
                <Trash2 className="size-3.5" />
                <span>Delete</span>
              </Button>
            </div>
          )}
        </div>
        {rfq.product_description && (
          <p className="mt-4 text-sm leading-relaxed break-words whitespace-pre-line">
            {rfq.product_description}
          </p>
        )}
        {rfq.quality_specs && (
          <p className="mt-2 text-sm text-muted-foreground leading-relaxed break-words whitespace-pre-line">
            Specs: {rfq.quality_specs}
          </p>
        )}
        <p className="mt-4 text-sm text-muted-foreground break-words">
          Target {money(rfq.target_price, rfq.currency)} · decision by{" "}
          {shortDate(rfq.decision_deadline)}
        </p>
      </div>

      {/* Requirement Fulfilled & Deal Closed Notice (Visible when fulfilled) */}
      {isFulfilled && (
        <div className="rounded-2xl border-2 border-emerald-500/40 bg-gradient-to-br from-emerald-500/10 via-card to-card p-5 sm:p-6 shadow-md space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="flex size-9 items-center justify-center rounded-xl bg-emerald-500/20 text-emerald-600 dark:text-emerald-400">
                <CheckCircle2 className="size-5" />
              </span>
              <div>
                <h2 className="font-display text-lg font-bold text-foreground">
                  Requirement Marked as Fulfilled · Deal Closed!
                </h2>
                <p className="text-xs text-muted-foreground">
                  Contract awarded to{" "}
                  <span className="font-semibold text-foreground">
                    {acceptedQuote?.supplier?.company_name ||
                      rfq.closed_deal_info?.supplier_company_name ||
                      "winning exporter"}
                  </span>
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 px-3 py-1 text-xs font-bold text-emerald-700 dark:text-emerald-300">
                <Sparkles className="size-3.5" /> Deal Closed at{" "}
                {money(
                  acceptedQuote?.unit_price ?? rfq.closed_deal_info?.unit_price,
                  acceptedQuote?.currency ?? rfq.closed_deal_info?.currency,
                )}{" "}
                {acceptedQuote?.price_incoterm ?? rfq.closed_deal_info?.price_incoterm}
              </span>
            </div>
          </div>

          <div className="rounded-xl border border-border/80 bg-background/80 p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2 text-muted-foreground">
              <Clock className="size-4 text-amber-500 shrink-0" />
              <span>
                <b>Marketplace 2-Day Policy:</b> This closed requirement remains visible with the
                closing deal quote to all suppliers for 2 days to maintain market transparency, and
                will be automatically removed afterwards.
              </span>
            </div>
            {rfq.removal_countdown && (
              <span className="font-bold text-amber-600 dark:text-amber-400 bg-amber-500/10 border border-amber-500/20 px-2.5 py-0.5 rounded-full whitespace-nowrap">
                {rfq.removal_countdown.formatted}
              </span>
            )}
          </div>
        </div>
      )}

      {/* Quotes Section */}
      <div className="space-y-4 min-w-0">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-xl font-semibold">
            Quotes received ({quotes.length})
          </h2>
          {isFulfilled && (
            <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
              ✓ Deal closed with supplier below
            </span>
          )}
        </div>

        <div className="grid gap-4 lg:grid-cols-2 min-w-0">
          {quotes.map((q) => {
            const isWinner = q.status === "accepted";
            const supplier = q.supplier;
            const isNegotiating = Boolean(q.active_negotiation?.is_negotiating);
            const isAgreed = Boolean(q.active_negotiation?.is_agreed);

            return (
              <article
                key={q.id}
                className={cn(
                  "surface p-5 flex flex-col justify-between min-w-0 overflow-hidden transition-all",
                  isWinner &&
                    "border-2 border-emerald-500/60 bg-gradient-to-br from-emerald-500/[0.04] via-card to-card ring-1 ring-emerald-500/20 shadow-md",
                  !isWinner && isFulfilled && "opacity-60 bg-muted/20 border-border/60",
                )}
              >
                <div className="min-w-0">
                  {/* Top Bar on Quote Card */}
                  <div className="flex items-start justify-between gap-3 min-w-0">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <p className="font-display font-semibold break-words">
                          {supplier?.company_name}
                        </p>
                        {isWinner && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                            <CheckCircle2 className="size-3" /> Awarded Deal
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground break-words mt-0.5">
                        {supplier?.city}, {supplier?.country}
                      </p>
                    </div>
                    <div className="shrink-0">
                      <TierBadge tier={getTrustTier(supplier)} />
                    </div>
                  </div>

                  {/* Pricing and Terms Grid */}
                  <div className="mt-4 grid grid-cols-2 gap-3 text-sm min-w-0">
                    <div className="min-w-0">
                      <p className="text-muted-foreground text-xs">Unit price</p>
                      <p
                        className={cn(
                          "font-display text-base sm:text-lg font-bold break-words",
                          isWinner ? "text-emerald-600 dark:text-emerald-400" : "text-foreground",
                        )}
                      >
                        {money(q.unit_price, q.currency)} {q.price_incoterm}
                      </p>
                    </div>
                    <div className="min-w-0">
                      <p className="text-muted-foreground text-xs">Total value</p>
                      <p className="font-semibold break-words">
                        {money(
                          q.unit_price && rfq?.quantity
                            ? Number(q.unit_price) * Number(rfq.quantity)
                            : q.total_value,
                          q.currency
                        )}
                      </p>
                    </div>
                    <div className="min-w-0">
                      <p className="text-muted-foreground text-xs">Port of loading</p>
                      <p className="font-semibold break-words">{q.port_of_loading ?? "—"}</p>
                    </div>
                    <div className="min-w-0">
                      <p className="text-muted-foreground text-xs">Production</p>
                      <p className="font-semibold break-words">{q.production_days ?? "—"} days</p>
                    </div>
                    <div className="min-w-0">
                      <p className="text-muted-foreground text-xs">Sample</p>
                      <p className="font-semibold capitalize break-words">{q.sample_offer}</p>
                    </div>
                    <div className="min-w-0">
                      <p className="text-muted-foreground text-xs">Status</p>
                      <StatusPill status={q.status} />
                    </div>
                  </div>

                  {q.notes && (
                    <p className="mt-3 text-xs text-muted-foreground leading-relaxed break-words whitespace-pre-line border-t border-border/40 pt-2">
                      Note: {q.notes}
                    </p>
                  )}

                  {/* Active Negotiation Status Banner */}
                  {q.active_negotiation && !isWinner && !isFulfilled && (
                    <div className="mt-3 rounded-xl border border-amber-500/35 bg-amber-500/10 p-3 space-y-1">
                      <div className="flex flex-wrap items-center justify-between gap-1.5 text-xs font-bold text-amber-800 dark:text-amber-300">
                        <span className="flex items-center gap-1.5">
                          <Bot className="size-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                          {isNegotiating
                            ? q.active_negotiation.counter_status === "pending"
                              ? q.active_negotiation.last_counter_by === "buyer"
                                ? "Pending Counter Target Price (Awaiting Exporter)"
                                : "Counter Proposal Received from Exporter"
                              : "Active Trade Desk Negotiation"
                            : "Terms Mutually Agreed in Trade Desk"}
                        </span>
                        {q.active_negotiation.agreed_price ? (
                          <span className="text-emerald-600 dark:text-emerald-400 font-bold">
                            Agreed: {money(q.active_negotiation.agreed_price, q.active_negotiation.agreed_currency || q.currency)}
                          </span>
                        ) : q.active_negotiation.last_counter_price ? (
                          <span className="font-bold text-amber-700 dark:text-amber-300">
                            Counter: {money(q.active_negotiation.last_counter_price, q.active_negotiation.last_counter_currency || q.currency)}
                          </span>
                        ) : null}
                      </div>
                      <p className="text-[11px] text-muted-foreground leading-relaxed">
                        {isNegotiating
                          ? "Deal cannot be closed until both parties reach mutual acceptance on counter terms."
                          : "Both parties agreed! Deal can now be finalized at the mutually agreed price."}
                      </p>
                    </div>
                  )}

                  {/* WINNING SUPPLIER CONTACT DETAILS - Displayed directly to Buyer */}
                  {isWinner && (
                    <div className="mt-5 rounded-xl border-2 border-emerald-500/30 bg-emerald-500/[0.06] p-4 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="flex items-center gap-1.5 text-xs font-bold text-emerald-800 dark:text-emerald-300 uppercase tracking-wide">
                          <UserCheck className="size-4 text-emerald-600 dark:text-emerald-400" />
                          Supplier Contact Information
                        </span>
                        <span className="text-[10px] font-semibold text-emerald-600 bg-emerald-500/15 px-2 py-0.5 rounded-full">
                          Contact Unmasked
                        </span>
                      </div>

                      <div className="grid gap-2.5 sm:grid-cols-2 text-xs">
                        {/* Contact Person */}
                        <div className="rounded-lg bg-background/80 border border-border/60 p-2.5">
                          <p className="text-[11px] text-muted-foreground flex items-center gap-1">
                            <UserCheck className="size-3 text-muted-foreground" /> Contact Person
                          </p>
                          <p className="font-semibold text-foreground text-sm mt-0.5 truncate">
                            {supplier?.contact_name || "Authorized Representative"}
                          </p>
                        </div>

                        {/* Phone Number */}
                        <div className="rounded-lg bg-background/80 border border-border/60 p-2.5">
                          <div className="flex items-center justify-between">
                            <p className="text-[11px] text-muted-foreground flex items-center gap-1">
                              <Phone className="size-3 text-emerald-600" /> Phone Number
                            </p>
                            {supplier?.phone && (
                              <button
                                type="button"
                                onClick={() => copyToClipboard(supplier.phone, "Phone number")}
                                className="text-muted-foreground hover:text-foreground cursor-pointer"
                                title="Copy phone"
                              >
                                <Copy className="size-3" />
                              </button>
                            )}
                          </div>
                          <p className="font-bold text-foreground text-sm mt-0.5 truncate">
                            {supplier?.phone || "Phone not provided"}
                          </p>
                        </div>

                        {/* WhatsApp Number */}
                        <div className="rounded-lg bg-background/80 border border-border/60 p-2.5">
                          <div className="flex items-center justify-between">
                            <p className="text-[11px] text-muted-foreground flex items-center gap-1">
                              <MessageCircle className="size-3 text-emerald-500" /> WhatsApp Direct
                            </p>
                            {supplier?.whatsapp && (
                              <button
                                type="button"
                                onClick={() => copyToClipboard(supplier.whatsapp, "WhatsApp number")}
                                className="text-muted-foreground hover:text-foreground cursor-pointer"
                                title="Copy WhatsApp"
                              >
                                <Copy className="size-3" />
                              </button>
                            )}
                          </div>
                          <p className="font-bold text-foreground text-sm mt-0.5 truncate">
                            {supplier?.whatsapp || supplier?.phone || "WhatsApp not provided"}
                          </p>
                        </div>

                        {/* Email Address */}
                        <div className="rounded-lg bg-background/80 border border-border/60 p-2.5">
                          <div className="flex items-center justify-between">
                            <p className="text-[11px] text-muted-foreground flex items-center gap-1">
                              <Mail className="size-3 text-primary" /> Official Email
                            </p>
                            {supplier?.email && (
                              <button
                                type="button"
                                onClick={() => copyToClipboard(supplier.email, "Email")}
                                className="text-muted-foreground hover:text-foreground cursor-pointer"
                                title="Copy Email"
                              >
                                <Copy className="size-3" />
                              </button>
                            )}
                          </div>
                          <p className="font-semibold text-foreground text-sm mt-0.5 truncate">
                            {supplier?.email || "Email not provided"}
                          </p>
                        </div>
                      </div>

                      {/* Direct Action Buttons: Call, WhatsApp, Email */}
                      <div className="flex flex-wrap gap-2 pt-1">
                        {supplier?.phone && (
                          <Button asChild size="sm" className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs h-8">
                            <a href={`tel:${supplier.phone.replace(/[^0-9+]/g, "")}`}>
                              <Phone className="mr-1.5 size-3.5" /> Call Supplier
                            </a>
                          </Button>
                        )}
                        {(supplier?.whatsapp || supplier?.phone) && (
                          <Button asChild size="sm" variant="outline" className="border-emerald-600 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/10 text-xs h-8">
                            <a
                              href={`https://wa.me/${((supplier?.whatsapp || supplier?.phone) ?? "").replace(/[^0-9]/g, "")}`}
                              target="_blank"
                              rel="noreferrer"
                            >
                              <MessageCircle className="mr-1.5 size-3.5 text-emerald-500" /> WhatsApp
                            </a>
                          </Button>
                        )}
                        {supplier?.email && (
                          <Button asChild size="sm" variant="secondary" className="text-xs h-8">
                            <a href={`mailto:${supplier.email}`}>
                              <Mail className="mr-1.5 size-3.5" /> Send Email
                            </a>
                          </Button>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {/* Footer Buttons */}
                <div className="mt-5 flex flex-wrap items-center gap-2 pt-3 border-t border-border/40 min-w-0">
                  {isWinner ? (
                    <Button disabled className="bg-emerald-600 text-white shrink-0">
                      ✓ Deal Awarded
                    </Button>
                  ) : isFulfilled ? (
                    <Button disabled variant="outline" className="shrink-0 opacity-70">
                      Deal Closed (Other Supplier)
                    </Button>
                  ) : isNegotiating ? (
                    /* HIDE THE ACCEPT BUTTON WHILE NEGOTIATION IS GOING ON */
                    <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-800 dark:text-amber-300 text-xs font-semibold shrink-0">
                      <Clock className="size-3.5 text-amber-600 dark:text-amber-400 animate-pulse" />
                      <span>
                        {q.active_negotiation?.counter_status === "pending"
                          ? q.active_negotiation.last_counter_by === "buyer"
                            ? "Awaiting Exporter Acceptance"
                            : "Counter Received (Review in Desk)"
                          : "Negotiation in Progress"}
                      </span>
                    </div>
                  ) : isAgreed ? (
                    /* Mutually agreed terms reached: allow accepting the negotiated deal! */
                    <Button
                      onClick={() => accept(q)}
                      className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold gap-1.5 shrink-0 shadow-sm cursor-pointer"
                    >
                      <Handshake className="size-4" />
                      Accept Agreed Deal (
                      {money(
                        q.active_negotiation?.agreed_price ?? q.unit_price,
                        q.active_negotiation?.agreed_currency ?? q.currency
                      )}
                      )
                    </Button>
                  ) : (
                    <Button onClick={() => accept(q)} className="shrink-0 cursor-pointer">
                      Accept quote
                    </Button>
                  )}
                  {!isWinner && !isFulfilled && (
                    <Button
                      variant="outline"
                      className={cn(
                        "shrink-0 font-medium cursor-pointer transition-all",
                        isNegotiating
                          ? "border-amber-500/50 bg-amber-500/10 text-amber-900 dark:text-amber-200 hover:bg-amber-500/20 font-bold"
                          : "border-primary/40 text-primary hover:bg-primary/10"
                      )}
                      onClick={() => {
                        setSelectedQuoteForDesk(q);
                        setTradeDeskOpen(true);
                      }}
                    >
                      <Bot className="size-4 mr-1.5 text-primary" /> Trade Desk & Negotiation
                    </Button>
                  )}
                  <Button asChild variant="secondary" className="shrink-0">
                    <Link to="/suppliers/$supplierId" params={{ supplierId: q.supplier_id }}>
                      View exporter profile
                    </Link>
                  </Button>
                </div>
              </article>
            );
          })}

          {quotes.length === 0 && (
            <p className="text-sm text-muted-foreground">
              No quotes yet — exporters are reviewing your requirement.
            </p>
          )}
        </div>
      </div>

      {/* Celebratory Dialog upon Accepting Quote */}
      <Dialog
        open={Boolean(celebrationQuote)}
        onOpenChange={(open) => !open && setCelebrationQuote(null)}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <div className="mx-auto flex size-12 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-600 mb-2">
              <CheckCircle2 className="size-6" />
            </div>
            <DialogTitle className="text-center font-display text-xl font-bold">
              Quote Accepted & Deal Closed!
            </DialogTitle>
            <DialogDescription className="text-center text-xs">
              This requirement has been marked as <b>Fulfilled</b>. Here is the supplier's contact
              information to coordinate delivery and contract signing.
            </DialogDescription>
          </DialogHeader>

          {celebrationQuote && (
            <div className="space-y-4 pt-2">
              <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/[0.08] p-4 text-center">
                <p className="font-display font-bold text-base text-foreground">
                  {celebrationQuote.supplier?.company_name}
                </p>
                <p className="text-xs text-muted-foreground">
                  {celebrationQuote.supplier?.contact_name || "Authorized Representative"} ·{" "}
                  {celebrationQuote.supplier?.city}, {celebrationQuote.supplier?.country}
                </p>
                <div className="mt-2 text-sm font-bold text-emerald-700 dark:text-emerald-300">
                  {money(celebrationQuote.unit_price, celebrationQuote.currency)}{" "}
                  {celebrationQuote.price_incoterm}
                </div>
              </div>

              {/* Direct Contact Details */}
              <div className="space-y-2 rounded-xl border border-border bg-muted/40 p-3.5 text-xs">
                <div className="flex items-center justify-between py-1 border-b border-border/50">
                  <span className="text-muted-foreground flex items-center gap-1.5">
                    <Phone className="size-3.5 text-emerald-600" /> Phone:
                  </span>
                  <span className="font-bold text-foreground">
                    {celebrationQuote.supplier?.phone || "Not provided"}
                  </span>
                </div>
                <div className="flex items-center justify-between py-1 border-b border-border/50">
                  <span className="text-muted-foreground flex items-center gap-1.5">
                    <MessageCircle className="size-3.5 text-emerald-500" /> WhatsApp:
                  </span>
                  <span className="font-bold text-foreground">
                    {celebrationQuote.supplier?.whatsapp ||
                      celebrationQuote.supplier?.phone ||
                      "Not provided"}
                  </span>
                </div>
                <div className="flex items-center justify-between py-1">
                  <span className="text-muted-foreground flex items-center gap-1.5">
                    <Mail className="size-3.5 text-primary" /> Email:
                  </span>
                  <span className="font-medium text-foreground">
                    {celebrationQuote.supplier?.email || "Not provided"}
                  </span>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-col gap-2 pt-1">
                <Button
                  className="w-full bg-amber-600 hover:bg-amber-700 text-white font-semibold text-xs h-9 gap-1.5 shadow-sm cursor-pointer"
                  onClick={() => {
                    const sId = celebrationQuote.supplier?.id || celebrationQuote.supplier_id;
                    const sName = celebrationQuote.supplier?.company_name || "Exporter";
                    setCelebrationQuote(null);
                    if (sId) {
                      setRateSupplierTarget({ supplierId: sId, supplierName: sName, rfqId: rfq.id });
                      setRateModalOpen(true);
                    }
                  }}
                >
                  <Star className="size-3.5 fill-current" />
                  <span>Rate Exporter & Award Trust Stars</span>
                </Button>

                <div className="flex flex-wrap gap-2">
                  {celebrationQuote.supplier?.phone && (
                    <Button asChild className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white text-xs">
                      <a href={getSafeTelHref(celebrationQuote.supplier.phone)}>
                        <Phone className="mr-1.5 size-3.5" /> Call Supplier
                      </a>
                    </Button>
                  )}
                  {(celebrationQuote.supplier?.whatsapp || celebrationQuote.supplier?.phone) && (
                    <Button asChild variant="outline" className="flex-1 border-emerald-600 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/10 text-xs">
                      <a
                        href={getSafeWhatsAppHref(celebrationQuote.supplier.whatsapp || celebrationQuote.supplier.phone)}
                        target="_blank"
                        rel="noreferrer"
                      >
                        <MessageCircle className="mr-1.5 size-3.5 text-emerald-500" /> WhatsApp
                      </a>
                    </Button>
                  )}
                </div>

                <Button
                  variant="ghost"
                  className="w-full text-xs h-8 text-muted-foreground"
                  onClick={() => setCelebrationQuote(null)}
                >
                  Close
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Automated Lead Qualification Desk */}
      {selectedQuoteForDesk && rfq && (
        <LeadQualificationDeskModal
          open={tradeDeskOpen}
          onOpenChange={(open) => {
            setTradeDeskOpen(open);
            if (!open) {
              queryClient.invalidateQueries({ queryKey: ["rfq-detail", rfqId] });
            }
          }}
          rfqId={rfq.id}
          supplierId={selectedQuoteForDesk.supplier_id || selectedQuoteForDesk.supplier?.id}
          quoteId={selectedQuoteForDesk.id}
          rfqTitle={rfq.product_title}
          onDealFinalized={() => {
            queryClient.invalidateQueries();
          }}
        />
      )}

      {/* Rate Exporter Modal */}
      {rateSupplierTarget && (
        <RateSupplierModal
          open={rateModalOpen}
          onOpenChange={setRateModalOpen}
          supplierId={rateSupplierTarget.supplierId}
          supplierName={rateSupplierTarget.supplierName}
          rfqId={rateSupplierTarget.rfqId}
          onSuccess={() => {
            queryClient.invalidateQueries();
          }}
        />
      )}

      {/* Edit Requirement Modal */}
      {rfq && (
        <EditRequirementModal
          open={editModalOpen}
          onOpenChange={setEditModalOpen}
          rfq={rfq}
          onSuccess={() => {
            queryClient.invalidateQueries({ queryKey: ["rfq-detail", rfqId] });
            queryClient.invalidateQueries({ queryKey: ["my-needs"] });
            queryClient.invalidateQueries({ queryKey: ["buyer-requirements"] });
            queryClient.invalidateQueries({ queryKey: ["overview"] });
          }}
        />
      )}

      {/* Delete Confirmation Dialog */}
      <Dialog open={deleteConfirmOpen} onOpenChange={setDeleteConfirmOpen}>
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
                "{rfq?.product_title}"
              </span>
              ? This will permanently remove this buying requirement and all received quotes. This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <div className="flex items-center justify-end gap-2 pt-4 border-t border-border mt-4">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={isDeleting}
              onClick={() => setDeleteConfirmOpen(false)}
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
