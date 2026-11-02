import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { djangoApi } from "@/lib/api";
import { useProfile } from "@/lib/auth";
import { money, shortDate } from "@/lib/aaba";
import { TierBadge, StatusPill } from "@/components/aaba/Brand";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  ShieldCheck,
  Bot,
  Send,
  Sparkles,
  Handshake,
  DollarSign,
  Clock,
  Package,
  FileCheck2,
  AlertTriangle,
  Star,
  CheckCircle2,
  Building,
  UserCheck,
  Phone,
  MessageSquare,
  Lock,
  Check,
  X,
  CreditCard,
} from "lucide-react";
import {
  Select as UiSelect,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { RateSupplierModal } from "@/components/aaba/RateSupplierModal";
import { cn } from "@/lib/utils";

interface LeadQualificationDeskModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  rfqId: string;
  supplierId?: string;
  quoteId?: string;
  rfqTitle?: string;
  onDealFinalized?: () => void;
}

export function LeadQualificationDeskModal({
  open,
  onOpenChange,
  rfqId,
  supplierId,
  quoteId,
  rfqTitle,
  onDealFinalized,
}: LeadQualificationDeskModalProps) {
  const { data: profile } = useProfile();
  const queryClient = useQueryClient();

  // Active action mode inside the trade desk
  const [activeAction, setActiveAction] = useState<
    "none" | "counter_price" | "revise_timeline" | "sample_request" | "payment_request" | "compliance_request" | "note"
  >("none");

  // Form states for structured cards
  const [counterPrice, setCounterPrice] = useState("");
  const [counterIncoterm, setCounterIncoterm] = useState("FOB");
  const [timelineDays, setTimelineDays] = useState("21");
  const [sampleOffer, setSampleOffer] = useState("Free sample, buyer pays international courier");
  const [paymentTerm, setPaymentTerm] = useState("30% Advance T/T, 70% against BL copy");
  const [complianceCert, setComplianceCert] = useState("SASO Saber PCoC / KEBS CoC mandatory");
  const [noteContent, setNoteContent] = useState("");

  // Review modal state
  const [showReviewPrompt, setShowReviewPrompt] = useState(false);

  // Fetch or create the lead desk
  const { data: desk, isLoading, refetch } = useQuery({
    queryKey: ["lead-desk", rfqId, supplierId],
    queryFn: async () => {
      const res = await djangoApi.leadDesks.getOrCreate(rfqId, supplierId, quoteId);
      if (!res.success) {
        throw new Error(res.error || "Could not initialize trade desk");
      }
      return res.data;
    },
    enabled: open && Boolean(rfqId),
  });

  // Mutation to send structured qualification card
  const sendMessageMutation = useMutation({
    mutationFn: async (payload: {
      messageType: string;
      content: string;
      dataPayload?: Record<string, unknown>;
    }) => {
      if (!desk?.id) throw new Error("Trade desk not initialized");
      const res = await djangoApi.leadDesks.sendMessage(
        desk.id,
        payload.messageType,
        payload.content,
        payload.dataPayload || {}
      );
      if (!res.success) {
        throw new Error(res.error || "Failed to send message");
      }
      return res.data;
    },
    onSuccess: (resData) => {
      refetch();
      queryClient.invalidateQueries();
      setActiveAction("none");
      setNoteContent("");
      if (resData?.shield_triggered) {
        toast.warning("Trade Shield Filter Activated", {
          description:
            "Direct phone number or email was automatically masked to maintain buyer privacy & verified trade standards.",
        });
      } else {
        toast.success("Qualification update posted to Trade Desk!");
      }
    },
    onError: (err: Error) => {
      toast.error(err.message || "Failed to post update");
    },
  });

  // Mutation to finalize deal
  const finalizeDealMutation = useMutation({
    mutationFn: async () => {
      if (!desk?.id) throw new Error("Trade desk not initialized");
      const res = await djangoApi.leadDesks.finalizeDeal(desk.id);
      if (!res.success) {
        throw new Error(res.error || "Failed to finalize deal");
      }
      return res.data;
    },
    onSuccess: () => {
      refetch();
      queryClient.invalidateQueries();
      toast.success("Deal Finalized!", {
        description: "Mutual trade qualification recorded on the platform.",
      });
      if (isBuyer) {
        setShowReviewPrompt(true);
      }
      if (onDealFinalized) {
        onDealFinalized();
      }
    },
    onError: (err: Error) => {
      toast.error(err.message || "Failed to finalize deal");
    },
  });

  // Mutation to accept counter-offer
  const acceptCounterMutation = useMutation({
    mutationFn: async () => {
      if (!desk?.id) throw new Error("Trade desk not initialized");
      const res = await djangoApi.leadDesks.acceptCounter(desk.id);
      if (!res.success) {
        throw new Error(res.error || "Failed to accept counter-offer");
      }
      return res.data;
    },
    onSuccess: () => {
      refetch();
      queryClient.invalidateQueries();
      toast.success("Counter-Offer Accepted!", {
        description: "Terms are now mutually agreed. You can now finalize and close the deal.",
      });
    },
    onError: (err: Error) => {
      toast.error(err.message || "Failed to accept counter-offer");
    },
  });

  // Mutation to decline counter-offer
  const declineCounterMutation = useMutation({
    mutationFn: async () => {
      if (!desk?.id) throw new Error("Trade desk not initialized");
      const res = await djangoApi.leadDesks.declineCounter(desk.id);
      if (!res.success) {
        throw new Error(res.error || "Failed to decline counter-offer");
      }
      return res.data;
    },
    onSuccess: () => {
      refetch();
      queryClient.invalidateQueries();
      toast.info("Counter-offer declined", {
        description: "Negotiation continues on active reference terms.",
      });
    },
    onError: (err: Error) => {
      toast.error(err.message || "Failed to decline counter-offer");
    },
  });

  const isBuyer = profile?.id === desk?.buyer?.id || profile?.role === "buyer";
  const myRole = isBuyer ? "buyer" : "supplier";
  const isFinalized = desk?.status === "terms_agreed";
  const messages = desk?.messages || [];

  const hasPendingCounter = desk?.counter_status === "pending";
  const isCounterByMe = hasPendingCounter && desk?.last_counter_by === myRole;
  const isCounterByOther = hasPendingCounter && desk?.last_counter_by !== myRole;

  const counterTypeLabel = (() => {
    switch (desk?.last_counter_type) {
      case "price":
        return "Target Price";
      case "timeline":
        return "Delivery Timeline";
      case "sample":
        return "Sample Terms";
      case "payment":
        return "Payment Terms";
      case "compliance":
        return "Compliance Standard";
      default:
        return "Counter Proposal";
    }
  })();

  const counterSummaryText =
    desk?.last_counter_summary ||
    (typeof desk?.last_counter_price === "number"
      ? `${desk?.last_counter_currency || "USD"} ${desk?.last_counter_price} (${desk?.last_counter_incoterm || "FOB"})`
      : "Proposed terms");

  function handleSendAction() {
    if (activeAction === "counter_price") {
      if (!counterPrice || parseFloat(counterPrice) <= 0) {
        toast.error("Please enter a valid price");
        return;
      }
      sendMessageMutation.mutate({
        messageType: "counter_price",
        content: `Proposed counter unit price: ${desk?.rfq_currency || "USD"} ${counterPrice} (${counterIncoterm}). Please review if workable.`,
        dataPayload: {
          price: parseFloat(counterPrice),
          currency: desk?.rfq_currency || "USD",
          incoterm: counterIncoterm,
        },
      });
    } else if (activeAction === "revise_timeline") {
      if (!timelineDays || parseInt(timelineDays) <= 0) {
        toast.error("Please enter valid production days");
        return;
      }
      sendMessageMutation.mutate({
        messageType: "revise_timeline",
        content: `Requested delivery / production timeline: ${timelineDays} days from contract signing.`,
        dataPayload: {
          timeline_days: parseInt(timelineDays),
        },
      });
    } else if (activeAction === "sample_request") {
      sendMessageMutation.mutate({
        messageType: "sample_request",
        content: `Sample proposal: ${sampleOffer}.`,
        dataPayload: {
          sample_terms: sampleOffer,
          sample_offer: sampleOffer,
        },
      });
    } else if (activeAction === "payment_request") {
      sendMessageMutation.mutate({
        messageType: "payment_request",
        content: `Proposed trade payment terms: ${paymentTerm}. Please confirm acceptance.`,
        dataPayload: {
          payment_terms: paymentTerm,
          payment: paymentTerm,
        },
      });
    } else if (activeAction === "compliance_request") {
      sendMessageMutation.mutate({
        messageType: "compliance_request",
        content: `Required trade compliance standards: ${complianceCert}. Please confirm readiness.`,
        dataPayload: {
          certifications: complianceCert,
          certification: complianceCert,
          compliance: complianceCert,
        },
      });
    } else if (activeAction === "note") {
      if (!noteContent.trim()) {
        toast.error("Please enter your message remarks");
        return;
      }
      sendMessageMutation.mutate({
        messageType: "shielded_note",
        content: noteContent.trim(),
        dataPayload: {},
      });
    }
  }

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[calc(100vw-1rem)] sm:w-full max-w-2xl max-h-[92vh] sm:max-h-[90vh] flex flex-col p-0 overflow-hidden mx-auto">
        {/* Header */}
        <DialogHeader className="p-3.5 sm:p-5 border-b border-border/80 bg-muted/20 shrink-0">
          <div className="flex flex-col xs:flex-row xs:items-center justify-between gap-2 min-w-0">
            <div className="flex items-center gap-2 min-w-0 flex-1">
              <span className="flex size-7 items-center justify-center rounded-lg bg-primary/10 text-primary shrink-0">
                <Bot className="size-4" />
              </span>
              <div className="min-w-0 flex-1">
                <DialogTitle className="text-sm sm:text-base font-bold flex flex-wrap items-center gap-1.5">
                  <span>Trade Qualification Desk</span>
                  {isFinalized ? (
                    <span className="text-[10px] sm:text-[11px] font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-500/15 border border-emerald-500/30 px-2 py-0.5 rounded-full whitespace-nowrap">
                      ✓ Deal Finalized
                    </span>
                  ) : (
                    <span className="text-[10px] sm:text-[11px] font-semibold text-amber-600 dark:text-amber-400 bg-amber-500/15 border border-amber-500/30 px-2 py-0.5 rounded-full whitespace-nowrap">
                      Active Negotiation
                    </span>
                  )}
                </DialogTitle>
                <DialogDescription className="text-[11px] sm:text-xs truncate max-w-xs sm:max-w-md text-muted-foreground mt-0.5">
                  {desk?.rfq_product_title || rfqTitle || "Requirement Qualification"}
                </DialogDescription>
              </div>
            </div>

            <div className="flex items-center gap-1.5 text-[11px] sm:text-xs shrink-0 self-start xs:self-auto pl-9 xs:pl-0">
              <span className="text-muted-foreground">Exporter:</span>
              <span className="font-bold text-foreground truncate max-w-[130px] sm:max-w-[160px]">
                {desk?.supplier?.company_name || "Verified Exporter"}
              </span>
              {desk?.supplier?.rating_average && (
                <span className="inline-flex items-center gap-0.5 text-amber-500 font-bold bg-amber-500/10 px-1.5 py-0.5 rounded text-[10px]">
                  <Star className="size-2.5 fill-amber-500 text-amber-500" />
                  {desk.supplier.rating_average}
                </span>
              )}
            </div>
          </div>

          {/* Trade Shield Anti-Leak Alert Banner */}
          <div className="mt-2.5 rounded-lg border border-primary/20 bg-primary/5 p-2 sm:p-2.5 flex items-start gap-2 text-[10px] sm:text-xs">
            <ShieldCheck className="size-3.5 sm:size-4 text-primary shrink-0 mt-0.5" />
            <div className="text-muted-foreground leading-tight sm:leading-relaxed">
              <span className="font-semibold text-foreground">AABA Trade Shield:</span>{" "}
              Discuss pricing, lead times & specs. Contact details are masked until mutual agreement.
            </div>
          </div>

          {/* Pending Counter-Offer Notification Banner across all terms */}
          {hasPendingCounter && !isFinalized && (
            <div className="mt-2.5 rounded-lg border border-amber-500/40 bg-amber-500/10 p-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-[11px] sm:text-xs animate-in fade-in duration-200">
              <div className="space-y-0.5 min-w-0 flex-1">
                <div className="font-bold flex items-center gap-1.5 text-amber-700 dark:text-amber-300">
                  {desk?.last_counter_type === "timeline" ? (
                    <Clock className="size-3.5 text-amber-600 shrink-0" />
                  ) : desk?.last_counter_type === "sample" ? (
                    <Package className="size-3.5 text-amber-600 shrink-0" />
                  ) : desk?.last_counter_type === "compliance" ? (
                    <FileCheck2 className="size-3.5 text-amber-600 shrink-0" />
                  ) : (
                    <DollarSign className="size-3.5 text-amber-600 shrink-0" />
                  )}
                  {isCounterByOther ? (
                    <span className="truncate">
                      {isBuyer ? "Exporter" : "Buyer"} Proposed Counter {counterTypeLabel}:{" "}
                      <span className="font-extrabold text-foreground underline break-words">
                        {counterSummaryText}
                      </span>
                    </span>
                  ) : (
                    <span className="truncate">
                      Your Pending Counter {counterTypeLabel}:{" "}
                      <span className="font-extrabold text-foreground underline break-words">
                        {counterSummaryText}
                      </span>
                    </span>
                  )}
                </div>
                <p className="text-[10px] sm:text-[11px] text-muted-foreground leading-tight">
                  {isCounterByOther
                    ? `Review and accept to make this mutually agreed, or decline to retain prior terms.`
                    : `Waiting for ${isBuyer ? "the exporter" : "the buyer"} to accept. Mutual acceptance is required before closing the deal.`}
                </p>
              </div>

              {isCounterByOther ? (
                <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-auto">
                  <Button
                    size="sm"
                    className="h-7 text-[11px] bg-emerald-600 hover:bg-emerald-700 text-white font-semibold cursor-pointer"
                    onClick={() => acceptCounterMutation.mutate()}
                    disabled={acceptCounterMutation.isPending}
                  >
                    <Check className="size-3 mr-1" />
                    {acceptCounterMutation.isPending ? "Accepting..." : `Accept ${counterTypeLabel}`}
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-7 text-[11px] text-destructive hover:bg-destructive/10 border-destructive/30 cursor-pointer"
                    onClick={() => declineCounterMutation.mutate()}
                    disabled={declineCounterMutation.isPending}
                  >
                    <X className="size-3 mr-1" />
                    Decline
                  </Button>
                </div>
              ) : (
                <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-auto">
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-7 text-[11px] text-muted-foreground hover:text-foreground cursor-pointer"
                    onClick={() => declineCounterMutation.mutate()}
                    disabled={declineCounterMutation.isPending}
                  >
                    Withdraw
                  </Button>
                </div>
              )}
            </div>
          )}
        </DialogHeader>

        {/* Conversation Thread / Messages */}
        <div className="flex-1 overflow-y-auto p-3 sm:p-5 space-y-2.5 sm:space-y-3.5 min-h-[140px]">
          {isLoading && (
            <div className="flex items-center justify-center py-12 text-sm text-muted-foreground">
              <Bot className="size-5 animate-spin mr-2 text-primary" /> Loading Trade Desk...
            </div>
          )}

          {messages.map((m: any) => {
            const isBot = m.sender_role === "system";
            const isMe = m.sender?.id === profile?.id;

            if (isBot) {
              return (
                <div
                  key={m.id}
                  className="rounded-xl border border-border/80 bg-muted/40 p-3.5 text-xs text-muted-foreground space-y-2 shadow-2xs"
                >
                  <div className="flex items-center gap-2 font-bold text-foreground">
                    <Sparkles className="size-3.5 text-saffron" />
                    <span>AABA Trade Assistant</span>
                    <span className="text-[10px] text-muted-foreground font-normal ml-auto">
                      {shortDate(m.created_at)}
                    </span>
                  </div>
                  <p className="leading-relaxed text-foreground/90">{m.content}</p>

                  {/* Summary Chips if bot intro */}
                  {m.data_payload && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {m.data_payload.target_price && (
                        <span className="rounded-md bg-background px-2 py-0.5 border border-border/60 text-[11px] font-medium">
                          Buyer Target: {m.data_payload.target_price}
                        </span>
                      )}
                      {m.data_payload.initial_quote && (
                        <span className="rounded-md bg-background px-2 py-0.5 border border-border/60 text-[11px] font-medium text-primary">
                          Supplier Quote: {m.data_payload.initial_quote}
                        </span>
                      )}
                      {m.data_payload.quantity && (
                        <span className="rounded-md bg-background px-2 py-0.5 border border-border/60 text-[11px] font-medium">
                          Qty: {m.data_payload.quantity}
                        </span>
                      )}
                    </div>
                  )}
                </div>
              );
            }

            return (
              <div
                key={m.id}
                className={cn(
                  "flex flex-col max-w-[85%] rounded-2xl p-3.5 text-xs shadow-2xs space-y-1.5",
                  isMe
                    ? "ml-auto bg-primary text-primary-foreground rounded-br-xs"
                    : "mr-auto bg-muted/70 text-foreground border border-border/70 rounded-bl-xs"
                )}
              >
                <div className="flex items-center justify-between gap-3 text-[10px] opacity-80">
                  <span className="font-semibold uppercase tracking-wider">
                    {isMe ? "You" : m.sender?.company_name || m.sender_role}
                  </span>
                  <span>{shortDate(m.created_at)}</span>
                </div>

                {/* Structured Intent Tag */}
                {m.message_type === "counter_price" && (
                  <div className="inline-flex items-center gap-1 font-bold text-amber-300 dark:text-amber-400">
                    <DollarSign className="size-3" /> Counter Unit Price Proposal
                  </div>
                )}
                {m.message_type === "revise_timeline" && (
                  <div className="inline-flex items-center gap-1 font-bold text-cyan-300 dark:text-cyan-400">
                    <Clock className="size-3" /> Delivery Timeline Revision
                  </div>
                )}
                {m.message_type === "sample_request" && (
                  <div className="inline-flex items-center gap-1 font-bold text-emerald-300 dark:text-emerald-400">
                    <Package className="size-3" /> Sample & Courier Request
                  </div>
                )}
                {m.message_type === "compliance_request" && (
                  <div className="inline-flex items-center gap-1 font-bold text-indigo-300 dark:text-indigo-400">
                    <FileCheck2 className="size-3" /> Compliance & Certifications
                  </div>
                )}

                <p className="leading-relaxed font-normal whitespace-pre-wrap">{m.content}</p>

                {m.is_shielded && (
                  <div className="flex items-center gap-1 text-[10px] text-amber-300/90 pt-1 font-medium">
                    <AlertTriangle className="size-3" /> Contact details masked by Trade Shield
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Action Panel: Interactive Qualification Cards */}
        {activeAction !== "none" && (
          <div className="p-3.5 border-t border-border/80 bg-muted/40 shrink-0 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-foreground flex items-center gap-1.5">
                {activeAction === "counter_price" && <><DollarSign className="size-3.5 text-primary" /> Propose Counter Price</>}
                {activeAction === "revise_timeline" && <><Clock className="size-3.5 text-primary" /> Adjust Delivery Timeline</>}
                {activeAction === "sample_request" && <><Package className="size-3.5 text-primary" /> Sample Request Terms</>}
                {activeAction === "payment_request" && <><CreditCard className="size-3.5 text-primary" /> Payment Terms</>}
                {activeAction === "compliance_request" && <><FileCheck2 className="size-3.5 text-primary" /> Compliance Standards</>}
                {activeAction === "note" && <><MessageSquare className="size-3.5 text-primary" /> Send Shielded Clarification</>}
              </span>
              <Button
                variant="ghost"
                size="sm"
                className="h-6 text-xs text-muted-foreground hover:text-foreground"
                onClick={() => setActiveAction("none")}
              >
                Cancel
              </Button>
            </div>

            {/* Counter Price Form */}
            {activeAction === "counter_price" && (
              <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2 items-center">
                <div className="col-span-1 sm:flex-1 min-w-0">
                  <Input
                    type="number"
                    step="0.01"
                    placeholder={`Unit price (${desk?.rfq_currency || "USD"})`}
                    value={counterPrice}
                    onChange={(e) => setCounterPrice(e.target.value)}
                    className="h-8 text-xs"
                  />
                </div>
                <div className="col-span-1 sm:w-28">
                  <UiSelect value={counterIncoterm} onValueChange={setCounterIncoterm}>
                    <SelectTrigger className="h-8 text-xs bg-background w-full">
                      <SelectValue placeholder="Incoterm" />
                    </SelectTrigger>
                    <SelectContent className="z-[100]">
                      <SelectItem value="FOB">FOB</SelectItem>
                      <SelectItem value="CIF">CIF</SelectItem>
                      <SelectItem value="CFR">CFR</SelectItem>
                      <SelectItem value="EXW">EXW</SelectItem>
                    </SelectContent>
                  </UiSelect>
                </div>
                <Button
                  size="sm"
                  className="col-span-2 sm:col-span-1 h-8 text-xs cursor-pointer"
                  onClick={handleSendAction}
                  disabled={sendMessageMutation.isPending}
                >
                  Post Counter
                </Button>
              </div>
            )}

            {/* Timeline Revision Form */}
            {activeAction === "revise_timeline" && (
              <div className="flex items-center gap-2">
                <Input
                  type="number"
                  placeholder="Target production / delivery days"
                  value={timelineDays}
                  onChange={(e) => setTimelineDays(e.target.value)}
                  className="h-8 text-xs flex-1"
                />
                <span className="text-xs text-muted-foreground">days</span>
                <Button
                  size="sm"
                  className="h-8 text-xs cursor-pointer"
                  onClick={handleSendAction}
                  disabled={sendMessageMutation.isPending}
                >
                  Propose Timeline
                </Button>
              </div>
            )}

            {/* Sample Terms Form */}
            {activeAction === "sample_request" && (
              <div className="flex items-center gap-2">
                <div className="flex-1 min-w-0">
                  <UiSelect value={sampleOffer} onValueChange={setSampleOffer}>
                    <SelectTrigger className="h-8 text-xs bg-background w-full truncate">
                      <SelectValue placeholder="Select sample terms" />
                    </SelectTrigger>
                    <SelectContent className="z-[100]">
                      <SelectItem value="Free sample, buyer pays international courier">
                        Free sample, buyer pays courier
                      </SelectItem>
                      <SelectItem value="Sample dispatched upon 10% advance deposit">
                        Sample on 10% advance deposit
                      </SelectItem>
                      <SelectItem value="Laboratory test report only (no physical sample)">
                        Lab test certificate only
                      </SelectItem>
                      <SelectItem value="Custom counter-sample with buyer branded packaging">
                        Custom counter-sample
                      </SelectItem>
                    </SelectContent>
                  </UiSelect>
                </div>
                <Button
                  size="sm"
                  className="h-8 text-xs shrink-0 cursor-pointer"
                  onClick={handleSendAction}
                  disabled={sendMessageMutation.isPending}
                >
                  Send Terms
                </Button>
              </div>
            )}

            {/* Payment Terms Form */}
            {activeAction === "payment_request" && (
              <div className="flex items-center gap-2">
                <div className="flex-1 min-w-0">
                  <UiSelect value={paymentTerm} onValueChange={setPaymentTerm}>
                    <SelectTrigger className="h-8 text-xs bg-background w-full truncate">
                      <SelectValue placeholder="Select payment terms" />
                    </SelectTrigger>
                    <SelectContent className="z-[100]">
                      <SelectItem value="30% Advance T/T, 70% against BL copy">
                        30% Advance T/T, 70% against BL copy
                      </SelectItem>
                      <SelectItem value="100% Irrevocable LC at Sight">
                        100% Irrevocable LC at Sight
                      </SelectItem>
                      <SelectItem value="50% Advance T/T, 50% before dispatch">
                        50% Advance T/T, 50% before dispatch
                      </SelectItem>
                      <SelectItem value="CAD / DP (Cash Against Documents)">
                        CAD / DP (Cash Against Documents)
                      </SelectItem>
                      <SelectItem value="100% Advance T/T">
                        100% Advance T/T
                      </SelectItem>
                    </SelectContent>
                  </UiSelect>
                </div>
                <Button
                  size="sm"
                  className="h-8 text-xs shrink-0 cursor-pointer"
                  onClick={handleSendAction}
                  disabled={sendMessageMutation.isPending}
                >
                  Propose Payment
                </Button>
              </div>
            )}

            {/* Compliance Form */}
            {activeAction === "compliance_request" && (
              <div className="flex items-center gap-2">
                <div className="flex-1 min-w-0">
                  <UiSelect value={complianceCert} onValueChange={setComplianceCert}>
                    <SelectTrigger className="h-8 text-xs bg-background w-full truncate">
                      <SelectValue placeholder="Select compliance standard" />
                    </SelectTrigger>
                    <SelectContent className="z-[100]">
                      <SelectItem value="SASO Saber PCoC & SCoC Conformity (Saudi)">
                        SASO Saber PCoC & SCoC (Saudi)
                      </SelectItem>
                      <SelectItem value="India-UAE CEPA Preferential Certificate of Origin (0% Duty)">
                        India-UAE CEPA COO (0% Duty)
                      </SelectItem>
                      <SelectItem value="KEBS Pre-Export Verification of Conformity (Kenya PVoC)">
                        KEBS PVoC CoC (Kenya)
                      </SelectItem>
                      <SelectItem value="Mill Test Certificate EN 10204 3.1 & ISO 9001">
                        Mill Test Cert EN 10204 3.1
                      </SelectItem>
                      <SelectItem value="Halal Certification & Phytosanitary Certificate">
                        Halal & Phytosanitary
                      </SelectItem>
                    </SelectContent>
                  </UiSelect>
                </div>
                <Button
                  size="sm"
                  className="h-8 text-xs shrink-0 cursor-pointer"
                  onClick={handleSendAction}
                  disabled={sendMessageMutation.isPending}
                >
                  Request Verification
                </Button>
              </div>
            )}

            {/* Shielded Note Form */}
            {activeAction === "note" && (
              <div className="flex items-center gap-2">
                <Input
                  placeholder="Enter specifications / inquiry (phone numbers are shielded)..."
                  value={noteContent}
                  onChange={(e) => setNoteContent(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleSendAction()}
                  className="h-8 text-xs flex-1"
                />
                <Button
                  size="sm"
                  className="h-8 text-xs"
                  onClick={handleSendAction}
                  disabled={sendMessageMutation.isPending}
                >
                  <Send className="size-3.5 mr-1" /> Send
                </Button>
              </div>
            )}
          </div>
        )}

        {/* Footer: Quick Qualification Chips & Finalize Agreement */}
        <div className="p-2.5 sm:p-4 border-t border-border/80 bg-background shrink-0 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 min-w-0">
          {/* Quick Qualification Intent Chips */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0 max-w-full min-w-0">
            <Button
              variant="outline"
              size="sm"
              className="h-7 text-[10px] sm:text-[11px] px-2 sm:px-2.5 rounded-full border-border/80 hover:bg-muted whitespace-nowrap shrink-0"
              onClick={() => setActiveAction("counter_price")}
            >
              <DollarSign className="size-3 mr-1 text-emerald-600" /> Counter Price
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="h-7 text-[10px] sm:text-[11px] px-2 sm:px-2.5 rounded-full border-border/80 hover:bg-muted whitespace-nowrap shrink-0"
              onClick={() => setActiveAction("revise_timeline")}
            >
              <Clock className="size-3 mr-1 text-cyan-600" /> Timeline
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="h-7 text-[10px] sm:text-[11px] px-2 sm:px-2.5 rounded-full border-border/80 hover:bg-muted whitespace-nowrap shrink-0"
              onClick={() => setActiveAction("sample_request")}
            >
              <Package className="size-3 mr-1 text-amber-600" /> Sample
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="h-7 text-[10px] sm:text-[11px] px-2 sm:px-2.5 rounded-full border-border/80 hover:bg-muted whitespace-nowrap shrink-0"
              onClick={() => setActiveAction("payment_request")}
            >
              <CreditCard className="size-3 mr-1 text-violet-600" /> Payment
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="h-7 text-[10px] sm:text-[11px] px-2 sm:px-2.5 rounded-full border-border/80 hover:bg-muted whitespace-nowrap shrink-0"
              onClick={() => setActiveAction("compliance_request")}
            >
              <FileCheck2 className="size-3 mr-1 text-indigo-600" /> Compliance
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="h-7 text-[10px] sm:text-[11px] px-2 sm:px-2.5 rounded-full border-border/80 hover:bg-muted whitespace-nowrap shrink-0"
              onClick={() => setActiveAction("note")}
            >
              <MessageSquare className="size-3 mr-1" /> Note
            </Button>
          </div>

          {/* Deal Finalization Button */}
          <div className="shrink-0 w-full sm:w-auto">
            {isFinalized ? (
              <div className="flex items-center gap-2 w-full sm:w-auto">
                <Button disabled size="sm" className="bg-emerald-600 text-white text-xs h-8 w-full sm:w-auto">
                  ✓ Deal Finalized at {desk?.agreed_currency || "USD"} {desk?.agreed_price}
                </Button>
                {isBuyer && (
                  <Button
                    variant="outline"
                    size="sm"
                    className="text-xs h-8 text-amber-600 border-amber-500/40 w-full sm:w-auto"
                    onClick={() => setShowReviewPrompt(true)}
                  >
                    <Star className="size-3.5 mr-1 fill-amber-500" /> Rate Exporter
                  </Button>
                )}
              </div>
            ) : isCounterByMe ? (
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-1.5">
                <Button
                  disabled
                  size="sm"
                  className="w-full sm:w-auto bg-muted text-muted-foreground text-xs h-8 cursor-not-allowed opacity-90 border border-border"
                  title="Awaiting other party confirmation"
                >
                  <Clock className="size-3.5 mr-1.5 text-amber-500" />
                  Awaiting {isBuyer ? "Exporter" : "Buyer"} Confirmation ({counterTypeLabel})
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  className="w-full sm:w-auto text-[11px] h-8 text-muted-foreground hover:text-foreground cursor-pointer"
                  onClick={() => declineCounterMutation.mutate()}
                  disabled={declineCounterMutation.isPending}
                >
                  Withdraw Counter
                </Button>
              </div>
            ) : isCounterByOther ? (
              <Button
                size="sm"
                className="w-full sm:w-auto bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs h-8 shadow-xs cursor-pointer"
                onClick={() => finalizeDealMutation.mutate()}
                disabled={finalizeDealMutation.isPending}
              >
                <Handshake className="size-3.5 mr-1.5" />
                {finalizeDealMutation.isPending
                  ? "Finalizing..."
                  : `Accept Counter & Close Deal (${counterSummaryText})`}
              </Button>
            ) : (
              <Button
                size="sm"
                className="w-full sm:w-auto bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs h-8 shadow-xs cursor-pointer"
                onClick={() => finalizeDealMutation.mutate()}
                disabled={finalizeDealMutation.isPending}
              >
                <Handshake className="size-3.5 mr-1.5" />
                {finalizeDealMutation.isPending
                  ? "Finalizing..."
                  : `Agree Terms & Close Deal at ${desk?.agreed_currency || "USD"} ${desk?.agreed_price || "Quoted Price"} (${desk?.agreed_incoterm || "FOB"})`}
              </Button>
            )}
          </div>
        </div>

      </DialogContent>
    </Dialog>

    {/* Exporter Rating & Review Modal */}
    <RateSupplierModal
      open={showReviewPrompt}
      onOpenChange={setShowReviewPrompt}
      supplierId={desk?.supplier?.id || supplierId}
      supplierName={desk?.supplier?.company_name || "Exporter"}
      deskId={desk?.id}
      rfqId={desk?.rfq?.id || rfqId}
      onSuccess={() => {
        refetch();
        queryClient.invalidateQueries({ queryKey: ["trade-desk"] });
        queryClient.invalidateQueries({ queryKey: ["lead-desk"] });
      }}
    />
    </>
  );
}
