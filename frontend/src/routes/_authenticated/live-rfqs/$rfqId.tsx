import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, useMemo } from "react";
import { toast } from "sonner";
import { djangoApi } from "@/lib/api";
import { useProfile } from "@/lib/auth";
import {
  INCOTERMS,
  SAMPLE_OFFERS,
  money,
  shortDate,
  maskCompany,
  timeAgo,
  isSupplierReadyToQuote,
} from "@/lib/aaba";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { SubscriptionModal } from "@/components/aaba/SubscriptionModal";
import { launchRazorpayPayment } from "@/lib/razorpay";
import { isNative } from "@/lib/capacitor";
import { CompleteProfileModal } from "@/components/aaba/CompleteProfileModal";
import { TierBadge, StatusPill } from "@/components/aaba/Brand";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Lock,
  Unlock,
  Crown,
  Handshake,
  Check,
  Mail,
  Phone,
  MessageCircle,
  Building,
  UserCheck,
  Sparkles,
  Clock,
  CheckCircle2,
  Users,
  AlertTriangle,
  FileCheck2,
  Bot,
  Zap,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { LeadQualificationDeskModal } from "@/components/aaba/LeadQualificationDeskModal";

export const Route = createFileRoute("/_authenticated/live-rfqs/$rfqId")({
  head: () => ({
    meta: [
      { title: "Submit a quote — AABA" },
      { name: "description", content: "Quote FOB or CIF pricing against an open requirement." },
      { property: "og:title", content: "Submit a quote — AABA" },
      {
        property: "og:description",
        content: "Quote FOB or CIF pricing against an open requirement.",
      },
    ],
  }),
  component: SubmitQuote,
  errorComponent: ({ error }: { error?: any }) => (
    <div className="surface p-6 max-w-lg mx-auto text-center space-y-3 my-8 border border-destructive/20">
      <h3 className="font-display font-bold text-base text-destructive">This RFQ could not be loaded</h3>
      <p className="text-xs text-muted-foreground">{error?.message || "An error occurred while loading this requirement."}</p>
      <div className="pt-2">
        <Button asChild size="sm" variant="outline">
          <Link to="/live-rfqs">← Back to Live RFQs</Link>
        </Button>
      </div>
    </div>
  ),
});

function SubmitQuote() {
  const { rfqId } = Route.useParams();
  const { data: profile } = useProfile();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [subModalOpen, setSubModalOpen] = useState(false);
  const [isUnlocking, setIsUnlocking] = useState(false);
  const [subDefaultPlan, setSubDefaultPlan] = useState<"single" | "annual">("single");
  const [completeProfileOpen, setCompleteProfileOpen] = useState(false);
  const [tradeDeskOpen, setTradeDeskOpen] = useState(false);
  const [form, setForm] = useState({
    unit_price: "",
    price_incoterm: INCOTERMS[0] as string,
    port_of_loading: "",
    production_days: "21",
    sample_offer: SAMPLE_OFFERS[0] as string,
    notes: "",
  });

  const { ready: isProfileReadyToQuote, missingFields: profileMissingFields } = useMemo(
    () => isSupplierReadyToQuote(profile),
    [profile],
  );

  const { data } = useQuery({
    queryKey: ["live-rfq", rfqId, profile?.id],
    queryFn: async () => {
      const { data: rfq } = await djangoApi
        .from("rfq_requests")
        .select("*")
        .eq("id", rfqId)
        .maybeSingle();

      let buyer = null;
      if (rfq?.buyer_id) {
        const { data: b } = await djangoApi
          .from("profiles")
          .select("*")
          .eq("id", rfq.buyer_id)
          .maybeSingle();
        buyer = b;
      }

      const { data: mine } = profile
        ? await djangoApi
            .from("rfq_quotes")
            .select("*")
            .eq("rfq_id", rfqId)
            .eq("supplier_id", profile.id)
            .order("created_at", { ascending: false })
            .maybeSingle()
        : { data: null };

      const { data: unlock } = profile
        ? await djangoApi
            .from("rfq_unlocks")
            .select("*")
            .eq("rfq_id", rfqId)
            .eq("supplier_id", profile.id)
            .maybeSingle()
        : { data: null };

      // Query all quotes for this RFQ to know exactly how many suppliers have quoted
      const { data: allQuotes } = await djangoApi
        .from("rfq_quotes")
        .select("id, supplier_id")
        .eq("rfq_id", rfqId);

      const uniqueSuppliersQuotedCount = new Set((allQuotes ?? []).map((q: any) => q.supplier_id))
        .size;
      const totalQuotesCount = (allQuotes ?? []).length;

      // Mutual handshake check:
      // A mutual handshake is established when the supplier's quote is accepted
      const hasHandshake = mine?.status === "accepted";

      return {
        rfq,
        buyer,
        mine,
        unlock,
        hasHandshake,
        uniqueSuppliersQuotedCount,
        totalQuotesCount,
      };
    },
  });

  const rfq = data?.rfq;
  const buyer = data?.buyer;
  const mine = data?.mine;
  const unlock = data?.unlock;
  const hasHandshake = Boolean(data?.hasHandshake);
  const isPro = Boolean(
    (profile?.is_subscribed &&
      profile?.subscription_plan &&
      !["free", "single"].includes(profile.subscription_plan)) ||
      profile?.role === "admin",
  );
  const isSubscribed = isPro;
  const singleCredits = Number((profile as any)?.single_lead_credits || 0);
  const isUnlocked = Boolean(isPro || rfq?.is_unlocked || unlock);
  const isFulfilled =
    rfq?.status === "fulfilled" || rfq?.status === "fulfillment" || Boolean(rfq?.is_fulfilled);
  const closedDeal = rfq?.closed_deal_info;
  const uniqueSuppliersQuotedCount =
    data?.uniqueSuppliersQuotedCount ?? rfq?.suppliers_quoted_count ?? 0;
  const totalQuotesCount = data?.totalQuotesCount ?? rfq?.quotes_count ?? 0;

  const unlockSingleLeadMutation = useMutation({
    mutationFn: async () => {
      if (!profile || !rfq) return;
      if (profile.role === "supplier" && !isProfileReadyToQuote) {
        throw new Error(
          `Profile incomplete (${profileMissingFields.join(", ")} required). Please complete your profile with GST and PAN before unlocking leads.`,
        );
      }
      const res = await djangoApi.rfqs.unlockLead(rfq.id);
      if (!res.success) {
        throw new Error(res.detail || "Failed to unlock lead");
      }
      return res;
    },
    onSuccess: () => {
      queryClient.invalidateQueries();
      toast.success("Single Buy Lead Unlocked!", {
        description:
          "You can now submit your quotation for this requirement. Direct contact details will unlock if your quotation is accepted.",
      });
    },
    onError: (err: Error) => {
      toast.error(err.message || "Failed to unlock single lead");
    },
  });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!profile || !rfq) return;

    if (profile.role === "supplier" && !isProfileReadyToQuote) {
      toast.error("Profile Incomplete: GST & PAN Required", {
        description:
          "Suppliers must complete their profile with GST number and PAN card number before submitting quotations.",
      });
      setCompleteProfileOpen(true);
      return;
    }

    if (!isUnlocked) {
      if (singleCredits > 0) {
        toast.info("Using your Single Lead Pass to unlock requirement...");
        try {
          await unlockSingleLeadMutation.mutateAsync();
        } catch {
          return;
        }
      } else {
        toast.error("Quotation locked", {
          description:
            "Please unlock this single lead (₹999 + GST) or subscribe to AABA Pro to submit quotations.",
        });
        setSubDefaultPlan("single");
        setSubModalOpen(true);
        return;
      }
    }

    setBusy(true);
    try {
      const unit = Number(form.unit_price);
      const { error } = await djangoApi.from("rfq_quotes").insert({
        rfq_id: rfq.id,
        supplier_id: profile.id,
        unit_price: unit,
        currency: "USD",
        price_incoterm: form.price_incoterm,
        total_value: unit * Number(rfq.quantity),
        port_of_loading: form.port_of_loading,
        production_days: Number(form.production_days),
        sample_offer: form.sample_offer,
        notes: form.notes,
        status: "pending",
      });
      if (error) throw error;
      toast.success("Quote submitted to the buyer");
      await queryClient.invalidateQueries();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not submit the quote");
    } finally {
      setBusy(false);
    }
  }

  async function simulateHandshake() {
    if (!mine) {
      toast.error("Please submit a quote first before establishing a handshake.");
      return;
    }
    try {
      const newStatus = mine.status === "accepted" ? "pending" : "accepted";
      await djangoApi.from("rfq_quotes").update({ status: newStatus }).eq("id", mine.id);
      await queryClient.invalidateQueries();
      if (newStatus === "accepted") {
        toast.success("Buyer handshake established. Contact details are now accessible.");
      } else {
        toast.info("Handshake reverted to pending. Contact details protected.");
      }
    } catch {
      toast.error("Failed to update handshake status");
    }
  }

  if (!rfq) return <p className="text-sm text-muted-foreground">Loading RFQ…</p>;

  return (
    <div className="w-full max-w-3xl space-y-6 min-w-0">
      <Link
        to="/live-rfqs"
        onClick={(e) => {
          if (window.history.length > 1) {
            e.preventDefault();
            window.history.back();
          }
        }}
        className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground hover:underline"
      >
        ← Live RFQs
      </Link>

      {/* Deal Closed & Requirement Fulfilled Banner - Shown to every supplier */}
      {isFulfilled && (
        <div className="rounded-2xl border-2 border-emerald-500/50 bg-gradient-to-br from-emerald-500/10 via-card to-card p-5 sm:p-6 shadow-md space-y-3 min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="flex size-10 items-center justify-center rounded-xl bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 shrink-0">
                <Handshake className="size-5" />
              </span>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="font-display text-lg font-bold text-foreground">
                    Requirement Fulfilled · Deal Closed!
                  </h2>
                  <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                    Closed Deal
                  </span>
                </div>
                <p className="text-xs text-muted-foreground mt-0.5">
                  The buyer accepted a quotation and closed this trade deal.
                </p>
              </div>
            </div>

            <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-3.5 py-2 text-right">
              <p className="text-[11px] font-medium text-emerald-800 dark:text-emerald-300">
                Closed Deal Quote:
              </p>
              <p className="font-display font-extrabold text-base text-foreground">
                {money(closedDeal?.unit_price, closedDeal?.currency)} {closedDeal?.price_incoterm}
              </p>
            </div>
          </div>

          <div className="grid gap-2 sm:grid-cols-3 text-xs bg-background/80 rounded-xl border border-border p-3">
            {closedDeal?.total_value && (
              <div>
                <span className="text-muted-foreground">Total Deal Value:</span>
                <p className="font-bold text-foreground">
                  {money(closedDeal.total_value, closedDeal.currency)}
                </p>
              </div>
            )}
            {closedDeal?.port_of_loading && (
              <div>
                <span className="text-muted-foreground">Port of Loading:</span>
                <p className="font-bold text-foreground">{closedDeal.port_of_loading}</p>
              </div>
            )}
            {closedDeal?.production_days && (
              <div>
                <span className="text-muted-foreground">Production Timeline:</span>
                <p className="font-bold text-foreground">{closedDeal.production_days} days</p>
              </div>
            )}
            {closedDeal?.supplier_company_name && (
              <div className="sm:col-span-3 pt-1 border-t border-border/50 flex items-center justify-between">
                <span className="text-muted-foreground">Awarded Exporter:</span>
                <span className="font-bold text-foreground">
                  {closedDeal.supplier_company_name}
                </span>
              </div>
            )}
          </div>

          <div className="rounded-xl border border-border/80 bg-background/80 p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 text-muted-foreground">
              <Clock className="size-4 text-amber-500 shrink-0" />
              <span>
                <b>Marketplace Transparency Notice:</b> This deal quote is broadcast to all
                suppliers for 2 days before removal from the platform.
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

      {/* Requirement Details */}
      <div className="surface p-4 sm:p-6 min-w-0">
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 min-w-0">
          <div className="min-w-0 w-full flex-1">
            <h1 className="font-display text-xl sm:text-2xl font-bold break-words [overflow-wrap:anywhere] leading-snug text-foreground">{rfq.product_title}</h1>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted-foreground break-words">
              <span className="font-semibold text-foreground">
                {hasHandshake
                  ? buyer?.company_name || "Verified Importer"
                  : maskCompany(buyer?.company_name ?? "Buyer")}
              </span>
              {buyer?.verification_tier && <TierBadge tier={buyer.verification_tier} />}
              <span>
                · {isFulfilled ? "deal closed" : `closes ${shortDate(rfq.decision_deadline)}`}
              </span>
            </div>
          </div>
          <div className="shrink-0 flex items-center sm:flex-col sm:items-end justify-between sm:justify-start gap-1.5 text-left sm:text-right pt-1 sm:pt-0 border-t sm:border-t-0 border-border/40">
            <StatusPill status={rfq.status} />
            {/* Right corner very small font: relative time (e.g. 3 hours ago, 3 days ago) */}
            <span className="text-[10px] text-muted-foreground whitespace-nowrap font-medium">
              Posted {timeAgo(rfq.created_at)}
            </span>
          </div>
        </div>

        {/* Suppliers Quoted Alert Box for Market Understanding */}
        <div className="mt-4 rounded-xl border border-primary/20 bg-primary/5 p-3.5 flex flex-wrap items-center justify-between gap-2 text-xs min-w-0">
          <div className="flex items-center gap-2 min-w-0">
            <Users className="size-4 text-primary shrink-0" />
            <span className="text-foreground">
              <strong>
                {uniqueSuppliersQuotedCount}{" "}
                {uniqueSuppliersQuotedCount === 1 ? "supplier has" : "suppliers have"} quoted
              </strong>{" "}
              for this requirement.
            </span>
          </div>
          <span className="text-muted-foreground font-medium">
            {uniqueSuppliersQuotedCount === 0
              ? "Be the first exporter to submit a quote!"
              : `${totalQuotesCount} total ${totalQuotesCount === 1 ? "quote" : "quotes"} submitted so far.`}
          </span>
        </div>

        <div className="mt-5 grid gap-3 text-sm sm:grid-cols-3">
          <span className="break-words">
            <span className="text-muted-foreground">Quantity: </span>
            <b>
              {rfq.quantity} {rfq.unit}
            </b>
          </span>
          <span className="break-words">
            <span className="text-muted-foreground">Incoterm: </span>
            <b>{rfq.incoterm}</b>
          </span>
          <span className="break-words">
            <span className="text-muted-foreground">Target: </span>
            <b>{money(rfq.target_price, rfq.currency)}</b>
          </span>
          <span className="break-words">
            <span className="text-muted-foreground">HS code: </span>
            <b>{rfq.hs_code || "—"}</b>
          </span>
          <span className="break-words">
            <span className="text-muted-foreground">Destination Port: </span>
            <b>{rfq.destination_port || "—"}</b>
          </span>
          <span className="break-words">
            <span className="text-muted-foreground">Delivery Timeline: </span>
            <b className="text-primary">{rfq.delivery_timeline || "Within 30 days"}</b>
          </span>
          <span className="break-words">
            <span className="text-muted-foreground">Suppliers Quoted: </span>
            <b className="text-primary">
              {uniqueSuppliersQuotedCount}{" "}
              {uniqueSuppliersQuotedCount === 1 ? "supplier" : "suppliers"} ({totalQuotesCount}{" "}
              {totalQuotesCount === 1 ? "quote" : "quotes"})
            </b>
          </span>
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
      </div>

      {/* Buyer Contact Details with Mutual Handshake & Blur Logic */}
      <div
        className={cn(
          "surface p-6 relative overflow-hidden transition-all min-w-0",
          hasHandshake
            ? "border-2 border-emerald-500/50 bg-gradient-to-br from-emerald-500/[0.05] via-card to-card ring-1 ring-emerald-500/20"
            : "border border-border/80",
        )}
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/50 pb-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <Building className="size-5 text-saffron shrink-0" />
            <h2 className="font-display text-lg font-bold truncate">Buyer Contact Information</h2>
            {buyer?.verification_tier && <TierBadge tier={buyer.verification_tier} />}
          </div>
          {hasHandshake ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 px-3 py-1 text-xs font-bold text-emerald-600 dark:text-emerald-400 shrink-0">
              <Handshake className="size-3.5" /> Mutual Handshake Established
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-muted border border-border px-3 py-1 text-xs font-semibold text-muted-foreground shrink-0">
              <Lock className="size-3" /> Contact Masked (Pre-Handshake)
            </span>
          )}
        </div>

        {/* Handshake Status Notice */}
        {hasHandshake ? (
          <div className="mt-4 rounded-xl bg-emerald-500/10 border border-emerald-500/25 p-3.5 flex items-start gap-3 text-xs text-emerald-700 dark:text-emerald-300 min-w-0">
            <UserCheck className="size-4 shrink-0 mt-0.5 text-emerald-600 dark:text-emerald-400" />
            <div className="min-w-0">
              <p className="font-bold">Mutual Handshake Verified!</p>
              <p className="mt-0.5 opacity-90 break-words">
                The buyer has shortlisted or accepted your quotation. Direct email, telephone, and
                WhatsApp contact details are unblurred below.
              </p>
            </div>
          </div>
        ) : (
          <div className="mt-4 rounded-xl bg-amber-500/10 border border-amber-500/25 p-3.5 flex items-start gap-3 text-xs text-amber-800 dark:text-amber-300 min-w-0">
            <Lock className="size-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
            <div className="min-w-0">
              <p className="font-bold">Trade Privacy Protection Active</p>
              <p className="mt-0.5 opacity-90 break-words">
                Buyer contact details remain blurred and protected until a mutual handshake occurs
                (quote acceptance by buyer). Once accepted, full contact details will be
                automatically unblurred.
              </p>
            </div>
          </div>
        )}

        {/* Contact details grid (Blurred pre-handshake, Unblurred post-handshake) */}
        <div className="mt-5 relative min-w-0">
          <div
            className={cn(
              "grid gap-4 sm:grid-cols-2 text-sm transition-all duration-300 min-w-0",
              !hasHandshake &&
                "filter blur-[18px] select-none pointer-events-none opacity-30 brightness-75",
            )}
          >
            <div className="rounded-lg border border-border/60 bg-muted/30 p-3.5 min-w-0 overflow-hidden">
              <p className="text-xs text-muted-foreground flex items-center gap-1.5">
                <Building className="size-3.5 shrink-0" /> Company Name
              </p>
              <p className="font-semibold text-base mt-1 break-words">
                {buyer?.company_name || "Verified Importer Enterprise"}
              </p>
            </div>
            <div className="rounded-lg border border-border/60 bg-muted/30 p-3.5 min-w-0 overflow-hidden">
              <p className="text-xs text-muted-foreground flex items-center gap-1.5">
                <UserCheck className="size-3.5 shrink-0" /> Contact Person
              </p>
              <p className="font-semibold text-base mt-1 break-words">
                {buyer?.contact_name || "Head of Global Procurement"}
              </p>
            </div>
            <div className="rounded-lg border border-border/60 bg-muted/30 p-3.5 min-w-0 overflow-hidden">
              <p className="text-xs text-muted-foreground flex items-center gap-1.5">
                <Mail className="size-3.5 shrink-0" /> Official Email
              </p>
              <p className="font-semibold text-sm mt-1 break-all">
                {hasHandshake ? (
                  <a
                    href={`mailto:${buyer?.email || "procurement@buyer.trade"}`}
                    className="text-primary hover:underline break-all"
                  >
                    {buyer?.email || "procurement@buyer.trade"}
                  </a>
                ) : (
                  "procurement@buyer.trade"
                )}
              </p>
            </div>
            <div className="rounded-lg border border-border/60 bg-muted/30 p-3.5 min-w-0 overflow-hidden">
              <p className="text-xs text-muted-foreground flex items-center gap-1.5">
                <Phone className="size-3.5 shrink-0" /> Direct Phone
              </p>
              <p className="font-semibold text-sm mt-1 break-all">
                {hasHandshake ? (
                  <a
                    href={`tel:${buyer?.phone || "+971 4 0000000"}`}
                    className="text-primary hover:underline break-all"
                  >
                    {buyer?.phone || "+971 4 0000000"}
                  </a>
                ) : (
                  "+971 4 0000000"
                )}
              </p>
            </div>
            <div className="sm:col-span-2 rounded-lg border border-border/60 bg-muted/30 p-3.5 flex flex-wrap items-center justify-between gap-3 min-w-0">
              <div className="min-w-0">
                <p className="text-xs text-muted-foreground flex items-center gap-1.5">
                  <MessageCircle className="size-3.5 text-emerald-500 shrink-0" /> WhatsApp Direct
                  Line
                </p>
                <p className="font-semibold text-sm mt-1 break-all">
                  {buyer?.whatsapp || "+971 50 0000000"}
                </p>
              </div>
              {hasHandshake && (
                <a
                  href={`https://wa.me/${(buyer?.whatsapp || "971501234567").replace(/[^0-9]/g, "")}`}
                  target="_blank"
                  rel="noreferrer"
                  className="rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-emerald-700 transition-colors shadow-xs shrink-0"
                >
                  Chat on WhatsApp →
                </a>
              )}
            </div>
          </div>

          {/* Masking overlay for pre-handshake */}
          {!hasHandshake && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-card/40 backdrop-blur-[2px] p-4 text-center">
              <div className="flex size-10 items-center justify-center rounded-full bg-background border border-border shadow-md text-muted-foreground mb-2">
                <Lock className="size-4" />
              </div>
              <p className="font-display font-bold text-sm text-foreground">
                Buyer Contact Details Hidden
              </p>
              <p className="text-xs text-muted-foreground max-w-sm mt-1">
                Submit a competitive quotation below. When the buyer shortlists or accepts your
                quote, the mutual handshake unlocks their direct contact info.
              </p>

              {/* Simulation test button */}
              {mine && (
                <Button
                  size="sm"
                  variant="outline"
                  className="mt-3 text-xs border-emerald-500/40 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/10 cursor-pointer"
                  onClick={simulateHandshake}
                >
                  <Sparkles className="mr-1.5 size-3.5 text-emerald-500" />
                  Simulate Mutual Handshake (Buyer Accepts Quote)
                </Button>
              )}
            </div>
          )}
        </div>

        {/* Reset handshake simulation toggle if active */}
        {hasHandshake && mine && (
          <div className="mt-4 pt-3 border-t border-border/40 flex justify-end">
            <Button
              variant="ghost"
              size="sm"
              className="text-[11px] text-muted-foreground hover:text-foreground cursor-pointer"
              onClick={simulateHandshake}
            >
              Toggle Handshake Simulation
            </Button>
          </div>
        )}
      </div>

      {/* Quotation Section */}
      {mine ? (
        <div
          className={cn(
            "surface p-6 border-l-4",
            mine.status === "accepted"
              ? "border-l-emerald-500"
              : isFulfilled
                ? "border-l-muted-foreground/60"
                : "border-l-saffron",
          )}
        >
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold">Your Submitted Quote</h2>
            <span
              className={cn(
                "rounded-full px-2.5 py-0.5 text-xs font-bold uppercase tracking-wider",
                mine.status === "accepted"
                  ? "bg-emerald-500/15 text-emerald-600 border border-emerald-500/30"
                  : isFulfilled
                    ? "bg-muted text-muted-foreground border border-border"
                    : "bg-saffron/15 text-saffron border border-saffron/30",
              )}
            >
              {mine.status === "accepted"
                ? "Quote Accepted (Handshake ✓)"
                : isFulfilled
                  ? "Deal Awarded to Another Exporter"
                  : "Pending Review"}
            </span>
          </div>
          {isFulfilled && mine.status !== "accepted" && (
            <div className="mt-3 rounded-lg bg-muted/40 p-3 text-xs text-muted-foreground">
              The buyer closed this requirement at{" "}
              <b className="text-foreground font-bold">
                {money(closedDeal?.unit_price, closedDeal?.currency)} {closedDeal?.price_incoterm}
              </b>
              . Your quote was not selected for this order.
            </div>
          )}
          <div className="mt-4 grid gap-3 sm:grid-cols-3 text-sm">
            <div>
              <p className="text-xs text-muted-foreground">Unit Price</p>
              <p className="font-bold text-base mt-0.5">
                {money(mine.unit_price, mine.currency)} / {rfq.unit}
              </p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Incoterm & Port</p>
              <p className="font-bold text-base mt-0.5">
                {mine.price_incoterm} {mine.port_of_loading || "Mundra"}
              </p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Production Timeline</p>
              <p className="font-bold text-base mt-0.5">{mine.production_days} days</p>
            </div>
          </div>
          {mine.notes && (
            <p className="mt-3 text-xs text-muted-foreground border-t border-border/40 pt-2">
              Note: {mine.notes}
            </p>
          )}

          <div className="mt-4 pt-3 border-t border-border/40 flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs text-muted-foreground">
              Negotiate terms, confirm sample dispatch, or adjust timelines:
            </span>
            <Button
              size="sm"
              variant="outline"
              className="border-primary/50 text-primary hover:bg-primary/10 text-xs font-semibold"
              onClick={() => setTradeDeskOpen(true)}
            >
              <Bot className="size-3.5 mr-1.5 text-primary" /> Open Trade Desk & Chat
            </Button>
          </div>
        </div>
      ) : isFulfilled ? (
        <div className="surface p-6 sm:p-8 border-2 border-emerald-500/30 bg-emerald-500/[0.04] rounded-2xl text-center space-y-3">
          <div className="mx-auto size-12 rounded-full bg-emerald-500/15 text-emerald-600 flex items-center justify-center">
            <CheckCircle2 className="size-6" />
          </div>
          <div className="space-y-1">
            <h2 className="font-display font-bold text-lg text-foreground">
              Requirement Fulfilled · Quotations Closed
            </h2>
            <p className="text-xs sm:text-sm text-muted-foreground max-w-md mx-auto">
              The buyer has accepted an exporter quotation and closed this deal at{" "}
              <b className="text-foreground font-semibold">
                {money(closedDeal?.unit_price, closedDeal?.currency)} {closedDeal?.price_incoterm}
              </b>
              . Quotation submissions for this requirement are now closed.
            </p>
          </div>
          <div className="pt-2">
            <Button asChild variant="outline" size="sm">
              <Link to="/live-rfqs">Browse Other Open RFQs →</Link>
            </Button>
          </div>
        </div>
      ) : !isUnlocked ? (
        /* Locked Quotation for Free / Non-unlocked Suppliers */
        <div className="surface p-6 border-2 border-saffron/40 bg-gradient-to-br from-saffron/[0.06] via-card to-card rounded-2xl shadow-md space-y-4">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-saffron/20 border border-saffron/40 px-3 py-1 text-xs font-bold text-saffron uppercase tracking-wider">
              <Lock className="size-3.5" />
              Quotations Locked
            </span>
            <span className="text-xs font-semibold text-muted-foreground">
              Unlock Single Lead (₹999 + GST) or Go Pro (₹9,999/yr)
            </span>
          </div>
          <div>
            <h2 className="font-display text-xl font-bold">
              Unlock This Requirement to Submit Quotation
            </h2>
            <p className="mt-1 text-sm text-muted-foreground leading-relaxed">
              You can purchase this single lead to quote on this specific requirement, or upgrade to
              AABA Pro Annual for unlimited quoting across all RFQs, Gold Shield badge, trade
              opportunities & knowledge hub.
            </p>
          </div>

          {profile?.role === "supplier" && !isProfileReadyToQuote && (
            <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2 min-w-0 flex-1">
                <AlertTriangle className="size-4 text-amber-600 shrink-0" />
                <span className="font-semibold text-amber-900 dark:text-amber-200 break-words">
                  Profile Incomplete: Complete profile with GST & PAN before purchasing leads to
                  submit quotations.
                </span>
              </div>
              <Button
                size="sm"
                onClick={() => setCompleteProfileOpen(true)}
                className="h-7 text-xs bg-amber-600 hover:bg-amber-700 text-white font-semibold cursor-pointer shrink-0"
              >
                Complete Profile
              </Button>
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2 pt-1">
            {/* Option 1: Single Buy Lead */}
            <div className="rounded-xl border-2 border-primary/40 bg-background/90 p-4 flex flex-col justify-between gap-3 shadow-xs">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-primary">
                  Option 1 • Single Lead
                </span>
                <h3 className="font-display font-bold text-base mt-0.5">
                  Unlock Only This Requirement
                </h3>
                <div className="mt-1 flex items-baseline gap-1">
                  <span className="font-display text-2xl font-extrabold text-foreground">₹999</span>
                  <span className="text-xs text-muted-foreground">+ GST</span>
                </div>
                <ul className="mt-2.5 space-y-1.5 text-xs text-muted-foreground">
                  <li className="flex items-center gap-1.5">
                    <Check className="size-3.5 text-primary shrink-0" />
                    <span>Quote directly on this requirement</span>
                  </li>
                  <li className="flex items-center gap-1.5">
                    <Check className="size-3.5 text-primary shrink-0" />
                    <span>Buyer contact revealed if quote accepted</span>
                  </li>
                  <li className="flex items-center gap-1.5">
                    <Lock className="size-3.5 text-muted-foreground/60 shrink-0" />
                    <span>No Gold Shield, no trade opps, no knowledge</span>
                  </li>
                </ul>
              </div>
              {singleCredits > 0 ? (
                <Button
                  size="default"
                  className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold shadow-xs cursor-pointer min-h-[44px] text-xs sm:text-sm"
                  disabled={unlockSingleLeadMutation.isPending}
                  onClick={() => unlockSingleLeadMutation.mutate()}
                >
                  <Zap className="mr-1.5 size-3.5 fill-current" />
                  {unlockSingleLeadMutation.isPending
                    ? "Unlocking Requirement…"
                    : `Use Single Lead Pass (${singleCredits} Available)`}
                </Button>
              ) : (
                <Button
                  size="default"
                  className="w-full bg-primary text-primary-foreground font-bold shadow-xs cursor-pointer min-h-[44px] text-xs sm:text-sm"
                  disabled={isUnlocking}
                  onClick={async () => {
                    if (profile?.role === "supplier" && !isProfileReadyToQuote) {
                      toast.error("Profile Incomplete: GST & PAN Required", {
                        description:
                          "Please complete your business profile before unlocking leads to quote.",
                      });
                      setCompleteProfileOpen(true);
                      return;
                    }
                    if (!rfq) return;
                    setIsUnlocking(true);
                    try {
                      await launchRazorpayPayment({
                        plan: "single",
                        rfqId: rfq.id,
                        rfqTitle: rfq.product_title,
                        profile,
                        queryClient,
                        onSuccess: () => {
                          setIsUnlocking(false);
                          toast.success("Single Buy Lead Unlocked!", {
                            description: `Payment verified. You can now submit your quotation for '${rfq.product_title}'.`,
                          });
                        },
                        onDismiss: () => {
                          setIsUnlocking(false);
                        },
                        onError: () => {
                          setIsUnlocking(false);
                        },
                      });
                    } finally {
                      setIsUnlocking(false);
                    }
                  }}
                >
                  <Zap className="mr-1.5 size-3.5 fill-current" />
                  {isUnlocking
                    ? isNative
                      ? "Sending Payment Link…"
                      : "Opening Payment Gateway…"
                    : isNative
                      ? "Request Lead Payment Link (₹999 + GST)"
                      : "Unlock This Lead (₹999 + GST)"}
                </Button>
              )}
            </div>

            {/* Option 2: Pro Annual Plan */}
            <div className="rounded-xl border-2 border-saffron/50 bg-saffron/[0.04] p-4 flex flex-col justify-between gap-3 shadow-xs">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-saffron">
                  Option 2 • Pro Exporter
                </span>
                <div className="flex items-center gap-1.5 flex-wrap mt-0.5">
                  <h3 className="font-display font-bold text-base">AABA Pro Annual</h3>
                  <span className="rounded-full bg-saffron/20 border border-saffron/30 px-2 py-0.2 text-[10px] font-bold text-saffron">
                    Gold Shield
                  </span>
                </div>
                <div className="mt-1 flex items-baseline gap-1">
                  <span className="font-display text-2xl font-extrabold text-foreground">
                    ₹9,999
                  </span>
                  <span className="text-xs text-muted-foreground">+ GST / yr</span>
                </div>
                <ul className="mt-2.5 space-y-1.5 text-xs text-muted-foreground">
                  <li className="flex items-center gap-1.5">
                    <Check className="size-3.5 text-saffron shrink-0" />
                    <span>Gold Shield trust badge on all products</span>
                  </li>
                  <li className="flex items-center gap-1.5">
                    <Check className="size-3.5 text-saffron shrink-0" />
                    <span>Unlimited quotations on ALL open RFQs</span>
                  </li>
                  <li className="flex items-center gap-1.5">
                    <Check className="size-3.5 text-saffron shrink-0" />
                    <span>Full Trade Opportunities & Knowledge Hub</span>
                  </li>
                </ul>
              </div>
              <Button
                size="default"
                className="w-full bg-saffron text-navy-dark hover:bg-saffron/90 font-bold shadow-xs cursor-pointer"
                onClick={() => {
                  setSubDefaultPlan("annual");
                  setSubModalOpen(true);
                }}
              >
                <Crown className="mr-1.5 size-3.5 fill-current" />
                Get Pro Annual (₹9,999/yr)
              </Button>
            </div>
          </div>
        </div>
      ) : (
        /* Unlocked Quotation Section */
        <div className="space-y-4">
          {/* Supplier Incomplete Profile Warning Card */}
          {profile?.role === "supplier" && !isProfileReadyToQuote && (
            <div className="surface p-6 border-2 border-amber-500/50 bg-gradient-to-br from-amber-500/10 via-card to-card rounded-2xl shadow-md space-y-3.5 min-w-0">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/20 border border-amber-500/40 px-3 py-1 text-xs font-bold text-amber-700 dark:text-amber-300 uppercase tracking-wider">
                  <AlertTriangle className="size-3.5" />
                  Quotation Blocked · GST & PAN Required
                </span>
                <span className="text-xs font-semibold text-muted-foreground">
                  Verification Compulsory for Indian Suppliers
                </span>
              </div>
              <div>
                <h2 className="font-display text-xl font-bold">
                  Complete Your Profile with GST & PAN to Submit Quotes
                </h2>
                <p className="mt-1 text-sm text-muted-foreground leading-relaxed">
                  Suppliers cannot submit quotations to overseas buyers until their business profile
                  is complete with a <strong>15-digit GST Number</strong> and{" "}
                  <strong>10-digit PAN Card Number</strong>.
                </p>
                {profileMissingFields.length > 0 && (
                  <div className="mt-3 flex flex-wrap items-center gap-1.5">
                    <span className="text-xs text-muted-foreground font-medium">Missing:</span>
                    {profileMissingFields.map((f) => (
                      <span
                        key={f}
                        className="inline-flex items-center gap-1 rounded-md bg-amber-500/15 border border-amber-500/30 px-2 py-0.5 text-xs font-semibold text-amber-800 dark:text-amber-200"
                      >
                        <AlertTriangle className="size-3 text-amber-600 dark:text-amber-400" />
                        {f}
                      </span>
                    ))}
                  </div>
                )}
              </div>
              <div>
                <Button
                  size="default"
                  onClick={() => setCompleteProfileOpen(true)}
                  className="bg-amber-600 hover:bg-amber-700 text-white font-bold shadow-xs cursor-pointer"
                >
                  <FileCheck2 className="mr-1.5 size-4" />
                  Complete Profile with GST & PAN
                </Button>
              </div>
            </div>
          )}

          <form onSubmit={submit} className="surface space-y-5 p-6 border-t-4 border-t-saffron">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div>
                <h2 className="font-display text-lg font-semibold">Submit your quote</h2>
                <p className="text-xs text-muted-foreground">
                  {isSubscribed
                    ? "Pro Exporter Benefit: Direct buyer quoting enabled on all RFQs"
                    : "Single Lead Pass: Quoting enabled for this requirement. Direct contacts reveal upon quote acceptance."}
                </p>
              </div>
              {isSubscribed ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-saffron/15 text-saffron px-2.5 py-0.5 text-xs font-bold">
                  <Crown className="size-3 fill-current" /> Pro Exporter (Gold Shield)
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full bg-primary/15 text-primary border border-primary/30 px-2.5 py-0.5 text-xs font-bold">
                  <Unlock className="size-3" /> Single Lead Unlocked
                </span>
              )}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="price">Unit price ($ USD per {rfq.unit})</Label>
                <Input
                  id="price"
                  type="number"
                  step="any"
                  placeholder="e.g. 120"
                  value={form.unit_price}
                  onChange={(e) => setForm({ ...form, unit_price: e.target.value })}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="inco">Price incoterm</Label>
                <Select
                  value={form.price_incoterm}
                  onValueChange={(val) => setForm({ ...form, price_incoterm: val })}
                >
                  <SelectTrigger id="inco" className="h-10 w-full bg-card">
                    <SelectValue placeholder="Select incoterm" />
                  </SelectTrigger>
                  <SelectContent>
                    {INCOTERMS.map((i) => (
                      <SelectItem key={i} value={i}>
                        {i}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="pol">Port of loading</Label>
                <Input
                  id="pol"
                  value={form.port_of_loading}
                  onChange={(e) => setForm({ ...form, port_of_loading: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="days">Production days</Label>
                <Input
                  id="days"
                  type="number"
                  value={form.production_days}
                  onChange={(e) => setForm({ ...form, production_days: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="sample">Sample offer</Label>
                <Select
                  value={form.sample_offer}
                  onValueChange={(val) => setForm({ ...form, sample_offer: val })}
                >
                  <SelectTrigger id="sample" className="h-10 w-full bg-card capitalize">
                    <SelectValue placeholder="Select sample offer" />
                  </SelectTrigger>
                  <SelectContent>
                    {SAMPLE_OFFERS.map((s) => (
                      <SelectItem key={s} value={s} className="capitalize">
                        {s}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="notes">Notes to the buyer</Label>
              <Textarea
                id="notes"
                rows={3}
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
              />
            </div>
            <p className="text-sm text-muted-foreground">
              Estimated contract value:{" "}
              <b>{money(Number(form.unit_price || 0) * Number(rfq.quantity))}</b>
            </p>
            {profile?.role === "supplier" && !isProfileReadyToQuote ? (
              <Button
                type="button"
                size="lg"
                onClick={() => {
                  toast.error("Profile Incomplete: GST & PAN Required", {
                    description:
                      "You must complete your profile with your GST and PAN numbers before submitting a quote.",
                  });
                  setCompleteProfileOpen(true);
                }}
                className="bg-amber-600 hover:bg-amber-700 text-white font-bold cursor-pointer"
              >
                <FileCheck2 className="mr-2 size-4" />
                Complete Profile (GST & PAN) to Quote
              </Button>
            ) : (
              <Button
                type="submit"
                size="lg"
                disabled={busy}
                className="bg-primary text-primary-foreground font-semibold cursor-pointer"
              >
                {busy ? "Submitting…" : mine ? "Update quote" : "Submit quote to buyer"}
              </Button>
            )}
          </form>
        </div>
      )}

      <SubscriptionModal
        open={subModalOpen}
        onOpenChange={setSubModalOpen}
        rfqId={rfq?.id}
        rfqTitle={rfq?.product_title}
        defaultPlan={subDefaultPlan}
        onLeadUnlocked={() => queryClient.invalidateQueries()}
      />

      {/* Complete Profile Modal with GST & PAN */}
      {profile && (
        <CompleteProfileModal
          profile={profile}
          open={completeProfileOpen}
          onOpenChange={setCompleteProfileOpen}
          compulsory
        />
      )}

      {/* Automated Lead Qualification Desk */}
      {rfq && (
        <LeadQualificationDeskModal
          open={tradeDeskOpen}
          onOpenChange={setTradeDeskOpen}
          rfqId={rfq.id}
          supplierId={profile?.id}
          quoteId={mine?.id}
          rfqTitle={rfq.product_title}
          onDealFinalized={() => {
            queryClient.invalidateQueries();
          }}
        />
      )}
    </div>
  );
}
