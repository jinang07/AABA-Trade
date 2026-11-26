import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { money, shortDate } from "@/lib/aaba";
import type { RFQRequest, RFQQuote, Profile } from "@/lib/django-types";
import { StatusPill, TierBadge } from "@/components/aaba/Brand";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  ArrowLeftRight,
  Building2,
  CheckCircle2,
  Clock,
  Sparkles,
  ExternalLink,
  Award,
  Zap,
  Tag,
  Package,
  Bot,
  Handshake,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { LeadQualificationDeskModal } from "@/components/aaba/LeadQualificationDeskModal";

interface CompareQuotesModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  rfq: RFQRequest | null;
  quotes: (RFQQuote & { supplier?: Profile })[];
  onAcceptQuote: (quote: RFQQuote) => Promise<void>;
}

export function CompareQuotesModal({
  open,
  onOpenChange,
  rfq,
  quotes,
  onAcceptQuote,
}: CompareQuotesModalProps) {
  const [acceptingId, setAcceptingId] = useState<string | null>(null);
  const [deskOpen, setDeskOpen] = useState(false);
  const [selectedQuoteForDesk, setSelectedQuoteForDesk] = useState<RFQQuote | null>(null);

  if (!rfq) return null;

  // Find lowest price
  const prices = quotes
    .map((q) => Number(q.unit_price))
    .filter((p) => !isNaN(p) && p > 0);
  const minPrice = prices.length > 0 ? Math.min(...prices) : null;

  // Find shortest lead time
  const leadTimes = quotes
    .map((q) => Number(q.production_days))
    .filter((d) => !isNaN(d) && d > 0);
  const minLeadTime = leadTimes.length > 0 ? Math.min(...leadTimes) : null;

  async function handleAccept(quote: RFQQuote) {
    setAcceptingId(quote.id);
    try {
      await onAcceptQuote(quote);
    } finally {
      setAcceptingId(null);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] max-w-4xl overflow-y-auto p-4 sm:p-6 sm:max-h-[90vh]">
        <DialogHeader className="space-y-2 text-left">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 text-primary border border-primary/20 px-2.5 py-0.5 text-xs font-semibold">
              <ArrowLeftRight className="h-3.5 w-3.5" />
              Quotation Comparison
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-secondary text-secondary-foreground px-2.5 py-0.5 text-xs font-medium">
              {quotes.length} Exporter {quotes.length === 1 ? "Quote" : "Quotes"}
            </span>
          </div>
          <DialogTitle className="font-display text-xl sm:text-2xl font-bold">
            Compare Exporter Quotations
          </DialogTitle>
          <DialogDescription className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
            Review and compare quotes submitted by verified Indian manufacturers for{" "}
            <strong className="text-foreground">{rfq.product_title}</strong>.
          </DialogDescription>
        </DialogHeader>

        {/* RFQ Requirement Summary Card */}
        <div className="rounded-xl border border-border bg-muted/40 p-4 space-y-2 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold text-foreground text-sm">{rfq.product_title}</span>
            <StatusPill status={rfq.status} />
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 text-muted-foreground">
            <div>
              <span className="text-[11px] block">Order Quantity:</span>
              <strong className="text-foreground">
                {rfq.quantity} {rfq.unit}
              </strong>
            </div>
            <div>
              <span className="text-[11px] block">Target Budget:</span>
              <strong className="text-foreground">
                {money(rfq.target_price, rfq.currency)}
              </strong>
            </div>
            <div>
              <span className="text-[11px] block">Incoterm & Port:</span>
              <strong className="text-foreground">
                {rfq.incoterm} {rfq.destination_port ? `(${rfq.destination_port})` : ""}
              </strong>
            </div>
            <div>
              <span className="text-[11px] block">Required Timeline:</span>
              <strong className="text-foreground">
                {rfq.delivery_timeline || "Within 30 days"}
              </strong>
            </div>
          </div>
        </div>

        {/* Quotes Comparison Grid / Cards */}
        {quotes.length === 0 ? (
          <div className="text-center py-10 surface p-6 space-y-2">
            <Package className="size-10 text-muted-foreground mx-auto" />
            <p className="font-display font-semibold text-base">No Quotes Submitted Yet</p>
            <p className="text-xs text-muted-foreground max-w-md mx-auto">
              Verified Indian exporters are currently reviewing your requirement. Quotations usually arrive within 24 to 48 hours.
            </p>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 pt-2">
            {quotes.map((q, idx) => {
              const supplier = q.supplier;
              const isLowestPrice = minPrice !== null && Number(q.unit_price) === minPrice;
              const isFastest = minLeadTime !== null && Number(q.production_days) === minLeadTime;
              const isAccepted = q.status === "accepted";
              const isRfqFulfilled =
                rfq.status === "fulfilled" ||
                rfq.status === "fulfillment" ||
                quotes.some((item) => item.status === "accepted");
              const isNegotiating = Boolean(q.active_negotiation?.is_negotiating);
              const isAgreed = Boolean(q.active_negotiation?.is_agreed);

              return (
                <div
                  key={q.id || idx}
                  className={cn(
                    "surface relative rounded-xl p-4 flex flex-col justify-between transition-all border shadow-xs overflow-hidden",
                    isAccepted
                      ? "border-emerald-500/60 ring-2 ring-emerald-500/20 bg-emerald-500/5"
                      : isLowestPrice
                      ? "border-primary/50 ring-1 ring-primary/20"
                      : "border-border"
                  )}
                >
                  {/* Highlight Badges */}
                  <div className="flex flex-wrap items-center gap-1.5 mb-2.5">
                    {isAccepted && (
                      <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500 text-slate-950 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider">
                        <Award className="size-3" /> Awarded
                      </span>
                    )}
                    {isLowestPrice && !isAccepted && (
                      <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 px-2 py-0.5 text-[10px] font-bold">
                        <Tag className="size-3" /> Best Price
                      </span>
                    )}
                    {isFastest && !isAccepted && (
                      <span className="inline-flex items-center gap-1 rounded-md bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30 px-2 py-0.5 text-[10px] font-bold">
                        <Zap className="size-3" /> Fastest Lead Time
                      </span>
                    )}
                  </div>

                  <div>
                    {/* Supplier Header */}
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <Building2 className="size-3.5 text-primary shrink-0" />
                          <p className="font-display font-semibold text-sm truncate text-foreground">
                            {supplier?.company_name || "Verified Exporter"}
                          </p>
                        </div>
                        <p className="text-[11px] text-muted-foreground mt-0.5 truncate">
                          {supplier?.city ? `${supplier.city}, ` : ""}{supplier?.country || "India"}
                        </p>
                      </div>
                      <TierBadge tier={supplier?.verification_tier ?? "basic"} />
                    </div>

                    {/* Pricing Highlight Box */}
                    <div className="mt-3 rounded-lg bg-card border border-border p-2.5 space-y-1">
                      <div className="flex items-baseline justify-between gap-1">
                        <span className="text-[11px] text-muted-foreground">Unit Price:</span>
                        <span className="font-display text-base font-bold text-foreground">
                          {money(q.unit_price, q.currency)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                        <span>Incoterm:</span>
                        <span className="font-semibold text-foreground uppercase">
                          {q.price_incoterm || rfq.incoterm}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-muted-foreground pt-1 border-t border-border/40">
                        <span>Total Value:</span>
                        <span className="font-bold text-foreground">
                          {money(
                            q.unit_price && rfq?.quantity
                              ? Number(q.unit_price) * Number(rfq.quantity)
                              : q.total_value,
                            q.currency
                          )}
                        </span>
                      </div>
                    </div>

                    {/* Quotation Details List */}
                    <div className="mt-3 space-y-2 text-xs">
                      <div className="flex items-center justify-between text-muted-foreground">
                        <span>Port of Loading:</span>
                        <span className="font-medium text-foreground truncate max-w-[140px]">
                          {q.port_of_loading || "JNPT / Nhava Sheva"}
                        </span>
                      </div>

                      <div className="flex items-center justify-between text-muted-foreground">
                        <span>Production Time:</span>
                        <span className="font-medium text-foreground">
                          {q.production_days ? `${q.production_days} days` : "—"}
                        </span>
                      </div>

                      <div className="flex items-center justify-between text-muted-foreground">
                        <span>Sample Offer:</span>
                        <span className="font-medium text-foreground truncate max-w-[170px]" title={q.sample_offer || "Available on request"}>
                          {q.sample_offer || "Available on request"}
                        </span>
                      </div>

                      {q.notes && (
                        <div className="pt-2 border-t border-border/50 text-[11px]">
                          <span className="text-muted-foreground block font-medium">Notes / Terms:</span>
                          <p className="text-muted-foreground mt-0.5 line-clamp-3 leading-relaxed bg-muted/30 p-1.5 rounded">
                            {q.notes}
                          </p>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="mt-4 pt-3 border-t border-border/50 flex flex-col gap-2">
                    {isAccepted ? (
                      <Button
                        size="sm"
                        disabled
                        className="w-full text-xs font-bold gap-1.5 bg-emerald-600 text-white cursor-default"
                      >
                        <CheckCircle2 className="size-3.5" />
                        Awarded Contract
                      </Button>
                    ) : isRfqFulfilled ? (
                      <Button
                        size="sm"
                        disabled
                        variant="outline"
                        className="w-full text-xs font-medium opacity-70 cursor-default"
                      >
                        Deal Closed (Other Supplier)
                      </Button>
                    ) : isNegotiating ? (
                      <div className="w-full text-center text-xs font-semibold py-1.5 px-2 rounded-md bg-amber-500/10 border border-amber-500/30 text-amber-800 dark:text-amber-300 flex items-center justify-center gap-1.5">
                        <Clock className="size-3.5 text-amber-600 dark:text-amber-400 animate-pulse" />
                        <span>Negotiation in Progress (Use Trade Desk)</span>
                      </div>
                    ) : isAgreed ? (
                      <Button
                        size="sm"
                        onClick={() => handleAccept(q)}
                        disabled={acceptingId === q.id}
                        className="w-full text-xs font-bold gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs cursor-pointer"
                      >
                        <Handshake className="size-3.5" />
                        Accept Agreed Deal ({money(q.active_negotiation?.agreed_price ?? q.unit_price, q.active_negotiation?.agreed_currency ?? q.currency)})
                      </Button>
                    ) : (
                      <Button
                        size="sm"
                        onClick={() => handleAccept(q)}
                        disabled={acceptingId === q.id}
                        className="w-full text-xs font-bold gap-1.5 cursor-pointer shadow-xs bg-primary text-primary-foreground hover:bg-primary/90"
                      >
                        {acceptingId === q.id ? (
                          "Accepting…"
                        ) : (
                          <>
                            <Award className="size-3.5" />
                            Accept & Award Quote
                          </>
                        )}
                      </Button>
                    )}

                    {!isAccepted && !isRfqFulfilled && (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="w-full text-xs h-8 font-semibold border-primary/50 text-primary hover:bg-primary/10 gap-1.5 cursor-pointer"
                        onClick={() => {
                          setSelectedQuoteForDesk(q);
                          setDeskOpen(true);
                        }}
                      >
                        <Bot className="size-3.5 text-primary" />
                        <span>Trade Desk & Negotiation</span>
                      </Button>
                    )}

                    {supplier?.id && (
                      <Button asChild variant="outline" size="sm" className="w-full text-xs h-8">
                        <Link to="/suppliers/$supplierId" params={{ supplierId: supplier.id }}>
                          <ExternalLink className="size-3 mr-1" /> View Exporter Profile
                        </Link>
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <div className="flex justify-end pt-3 border-t border-border">
          <Button
            type="button"
            variant="ghost"
            onClick={() => onOpenChange(false)}
            className="text-xs text-muted-foreground hover:text-foreground cursor-pointer"
          >
            Close Comparison
          </Button>
        </div>

        {/* Lead Qualification Desk Modal */}
        {selectedQuoteForDesk && rfq && (
          <LeadQualificationDeskModal
            open={deskOpen}
            onOpenChange={setDeskOpen}
            rfqId={rfq.id}
            supplierId={selectedQuoteForDesk.supplier_id || (selectedQuoteForDesk as any).supplier?.id}
            quoteId={selectedQuoteForDesk.id}
            rfqTitle={rfq.product_title}
            onDealFinalized={() => {
              onOpenChange(false);
            }}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
