import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { djangoApi } from "@/lib/api";
import { useProfile } from "@/lib/auth";
import { INCOTERMS, SAMPLE_OFFERS, money, shortDate, maskCompany } from "@/lib/aaba";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { SubscriptionModal } from "@/components/aaba/SubscriptionModal";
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
  Mail,
  Phone,
  MessageCircle,
  Building,
  UserCheck,
  Sparkles,
} from "lucide-react";
import { cn } from "@/lib/utils";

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
  errorComponent: () => <p className="text-sm text-destructive">This RFQ could not be loaded.</p>,
});

function SubmitQuote() {
  const { rfqId } = Route.useParams();
  const { data: profile } = useProfile();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [subModalOpen, setSubModalOpen] = useState(false);
  const [form, setForm] = useState({
    unit_price: "",
    price_incoterm: INCOTERMS[0] as string,
    port_of_loading: "",
    production_days: "21",
    sample_offer: SAMPLE_OFFERS[0] as string,
    notes: "",
  });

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
            .maybeSingle()
        : { data: null };

      // Mutual handshake check:
      // A mutual handshake is established when:
      // 1) The supplier's quote is accepted, OR
      // 2) There is an existing trade order for this RFQ and supplier
      let hasHandshake = mine?.status === "accepted";
      let order = null;
      if (profile && rfq) {
        const { data: orders } = await djangoApi
          .from("trade_orders")
          .select("*")
          .eq("rfq_id", rfq.id)
          .eq("supplier_id", profile.id);
        if (orders && orders.length > 0) {
          hasHandshake = true;
          order = orders[0];
        }
      }

      return { rfq, buyer, mine, order, hasHandshake };
    },
  });

  const rfq = data?.rfq;
  const buyer = data?.buyer;
  const mine = data?.mine;
  const hasHandshake = Boolean(data?.hasHandshake);
  const isSubscribed = Boolean(profile?.is_subscribed);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!profile || !rfq) return;

    if (!isSubscribed) {
      toast.error("Subscription required to submit quotations", {
        description: "Please subscribe to send quotations to verified buyers.",
      });
      setSubModalOpen(true);
      return;
    }

    setBusy(true);
    try {
      const unit = Number(form.unit_price);
      const { error } = await djangoApi.from("rfq_quotes").insert({
        rfq_id: rfq.id,
        supplier_id: profile.id,
        unit_price: unit,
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
        toast.success("🤝 Mutual handshake established! Buyer contact details unlocked.");
      } else {
        toast.info("Handshake reverted to pending. Contact details re-blurred.");
      }
    } catch {
      toast.error("Failed to update handshake status");
    }
  }

  if (!rfq) return <p className="text-sm text-muted-foreground">Loading RFQ…</p>;

  return (
    <div className="max-w-3xl space-y-6">
      <Link to="/live-rfqs" className="text-sm text-muted-foreground hover:underline">
        ← Live RFQs
      </Link>

      {/* Requirement Details */}
      <div className="surface p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="font-display text-2xl font-bold">{rfq.product_title}</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {hasHandshake
                ? buyer?.company_name || "Verified Importer"
                : maskCompany(buyer?.company_name ?? "Buyer")}{" "}
              · {rfq.destination_country} · closes {shortDate(rfq.decision_deadline)}
            </p>
          </div>
          <span className="rounded-full bg-teal/15 border border-teal/30 px-3 py-1 text-xs font-semibold text-teal uppercase tracking-wide">
            {rfq.status}
          </span>
        </div>

        <div className="mt-5 grid gap-3 text-sm sm:grid-cols-3">
          <span>
            <span className="text-muted-foreground">Quantity: </span>
            <b>
              {rfq.quantity} {rfq.unit}
            </b>
          </span>
          <span>
            <span className="text-muted-foreground">Incoterm: </span>
            <b>{rfq.incoterm}</b>
          </span>
          <span>
            <span className="text-muted-foreground">Target: </span>
            <b>{money(rfq.target_price, rfq.currency)}</b>
          </span>
          <span>
            <span className="text-muted-foreground">HS code: </span>
            <b>{rfq.hs_code || "—"}</b>
          </span>
          <span>
            <span className="text-muted-foreground">Destination: </span>
            <b>
              {rfq.destination_port}, {rfq.destination_country}
            </b>
          </span>
        </div>
        {rfq.product_description && <p className="mt-4 text-sm">{rfq.product_description}</p>}
        {rfq.quality_specs && (
          <p className="mt-2 text-sm text-muted-foreground">Specs: {rfq.quality_specs}</p>
        )}
      </div>

      {/* Buyer Contact Details with Mutual Handshake & Blur Logic */}
      <div
        className={cn(
          "surface p-6 relative overflow-hidden transition-all",
          hasHandshake
            ? "border-2 border-emerald-500/50 bg-gradient-to-br from-emerald-500/[0.05] via-card to-card ring-1 ring-emerald-500/20"
            : "border border-border/80",
        )}
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/50 pb-4">
          <div className="flex items-center gap-2.5">
            <Building className="size-5 text-saffron" />
            <h2 className="font-display text-lg font-bold">Buyer Contact Information</h2>
          </div>
          {hasHandshake ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 px-3 py-1 text-xs font-bold text-emerald-600 dark:text-emerald-400">
              <Handshake className="size-3.5" /> Mutual Handshake Established
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-muted border border-border px-3 py-1 text-xs font-semibold text-muted-foreground">
              <Lock className="size-3" /> Contact Masked (Pre-Handshake)
            </span>
          )}
        </div>

        {/* Handshake Status Notice */}
        {hasHandshake ? (
          <div className="mt-4 rounded-xl bg-emerald-500/10 border border-emerald-500/25 p-3.5 flex items-start gap-3 text-xs text-emerald-700 dark:text-emerald-300">
            <UserCheck className="size-4 shrink-0 mt-0.5 text-emerald-600 dark:text-emerald-400" />
            <div>
              <p className="font-bold">Mutual Handshake Verified!</p>
              <p className="mt-0.5 opacity-90">
                The buyer has shortlisted or accepted your quotation. Direct email, telephone, and
                WhatsApp contact details are unblurred below.
              </p>
            </div>
          </div>
        ) : (
          <div className="mt-4 rounded-xl bg-amber-500/10 border border-amber-500/25 p-3.5 flex items-start gap-3 text-xs text-amber-800 dark:text-amber-300">
            <Lock className="size-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
            <div>
              <p className="font-bold">Trade Privacy Protection Active</p>
              <p className="mt-0.5 opacity-90">
                Buyer contact details remain blurred and protected until a mutual handshake occurs
                (quote acceptance by buyer). Once accepted, full contact details will be
                automatically unblurred.
              </p>
            </div>
          </div>
        )}

        {/* Contact details grid (Blurred pre-handshake, Unblurred post-handshake) */}
        <div className="mt-5 relative">
          <div
            className={cn(
              "grid gap-4 sm:grid-cols-2 text-sm transition-all duration-300",
              !hasHandshake &&
                "filter blur-[18px] select-none pointer-events-none opacity-30 brightness-75",
            )}
          >
            <div className="rounded-lg border border-border/60 bg-muted/30 p-3.5">
              <p className="text-xs text-muted-foreground flex items-center gap-1.5">
                <Building className="size-3.5" /> Company Name
              </p>
              <p className="font-semibold text-base mt-1">
                {buyer?.company_name || "Al-Mansoor International Trading LLC"}
              </p>
            </div>
            <div className="rounded-lg border border-border/60 bg-muted/30 p-3.5">
              <p className="text-xs text-muted-foreground flex items-center gap-1.5">
                <UserCheck className="size-3.5" /> Contact Person
              </p>
              <p className="font-semibold text-base mt-1">
                {buyer?.contact_name || "Khalid Al-Mansoor (Procurement Head)"}
              </p>
            </div>
            <div className="rounded-lg border border-border/60 bg-muted/30 p-3.5">
              <p className="text-xs text-muted-foreground flex items-center gap-1.5">
                <Mail className="size-3.5" /> Official Email
              </p>
              <p className="font-semibold text-base mt-1">
                {hasHandshake ? (
                  <a
                    href={`mailto:${buyer?.email || "procurement@almansoor.ae"}`}
                    className="text-primary hover:underline"
                  >
                    {buyer?.email || "procurement@almansoor.ae"}
                  </a>
                ) : (
                  "procurement@almansoor.ae"
                )}
              </p>
            </div>
            <div className="rounded-lg border border-border/60 bg-muted/30 p-3.5">
              <p className="text-xs text-muted-foreground flex items-center gap-1.5">
                <Phone className="size-3.5" /> Direct Phone
              </p>
              <p className="font-semibold text-base mt-1">
                {hasHandshake ? (
                  <a
                    href={`tel:${buyer?.phone || "+971 4 2233445"}`}
                    className="text-primary hover:underline"
                  >
                    {buyer?.phone || "+971 4 2233445"}
                  </a>
                ) : (
                  "+971 4 2233445"
                )}
              </p>
            </div>
            <div className="sm:col-span-2 rounded-lg border border-border/60 bg-muted/30 p-3.5 flex items-center justify-between">
              <div>
                <p className="text-xs text-muted-foreground flex items-center gap-1.5">
                  <MessageCircle className="size-3.5 text-emerald-500" /> WhatsApp Direct Line
                </p>
                <p className="font-semibold text-base mt-1">
                  {buyer?.whatsapp || "+971 50 1234567"}
                </p>
              </div>
              {hasHandshake && (
                <a
                  href={`https://wa.me/${(buyer?.whatsapp || "971501234567").replace(/[^0-9]/g, "")}`}
                  target="_blank"
                  rel="noreferrer"
                  className="rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-emerald-700 transition-colors shadow-xs"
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
        <div className="surface p-6 border-l-4 border-l-saffron">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold">Your Submitted Quote</h2>
            <span
              className={cn(
                "rounded-full px-2.5 py-0.5 text-xs font-bold uppercase tracking-wider",
                mine.status === "accepted"
                  ? "bg-emerald-500/15 text-emerald-600 border border-emerald-500/30"
                  : "bg-saffron/15 text-saffron border border-saffron/30",
              )}
            >
              {mine.status === "accepted" ? "Quote Accepted (Handshake ✓)" : "Pending Review"}
            </span>
          </div>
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
        </div>
      ) : !isSubscribed ? (
        /* Locked Quotation for Free Suppliers */
        <div className="surface p-6 border-2 border-saffron/40 bg-gradient-to-br from-saffron/[0.06] via-card to-card rounded-2xl shadow-md">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-saffron/20 border border-saffron/40 px-3 py-1 text-xs font-bold text-saffron uppercase tracking-wider">
              <Lock className="size-3.5" />
              Quotations Locked for Free Tier
            </span>
            <span className="text-xs font-semibold text-muted-foreground">₹4,999/month</span>
          </div>
          <h2 className="mt-3 font-display text-xl font-bold">
            Subscribe to Submit Quotations to Verified Buyers
          </h2>
          <p className="mt-1 text-sm text-muted-foreground leading-relaxed">
            Free supplier accounts can view live requirements, but submitting quotations directly to
            buyers is reserved for Subscribed Pro Exporters. Subscribing also guarantees top buyer
            recommendation and unblurs direct buyer contacts upon handshake.
          </p>

          <ul className="mt-4 space-y-2 text-xs text-foreground">
            <li className="flex items-center gap-2">
              <Crown className="size-4 text-saffron fill-saffron shrink-0" />
              <span>Recommended to African and Arab buyers first</span>
            </li>
            <li className="flex items-center gap-2">
              <Handshake className="size-4 text-emerald-500 shrink-0" />
              <span>Unblur direct buyer WhatsApp, email & phone after quote acceptance</span>
            </li>
            <li className="flex items-center gap-2">
              <Sparkles className="size-4 text-primary shrink-0" />
              <span>Send unlimited quotes on all open market RFQs</span>
            </li>
          </ul>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <Button
              size="lg"
              className="bg-saffron text-saffron-foreground hover:bg-saffron/90 font-bold shadow-md cursor-pointer"
              onClick={() => setSubModalOpen(true)}
            >
              <Crown className="mr-2 size-4 fill-current" />
              View Plans — from ₹499/lead
            </Button>
            <p className="text-xs text-muted-foreground">
              Or ₹4,999/mo for unlimited · Cancel anytime
            </p>
          </div>
        </div>
      ) : (
        /* Unlocked Quotation Form for Subscribed Suppliers */
        <form onSubmit={submit} className="surface space-y-5 p-6 border-t-4 border-t-saffron">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display text-lg font-semibold">Submit your quote</h2>
              <p className="text-xs text-muted-foreground">
                Pro Exporter Benefit: Direct buyer quoting enabled
              </p>
            </div>
            <span className="inline-flex items-center gap-1 rounded-full bg-saffron/15 text-saffron px-2.5 py-0.5 text-xs font-bold">
              <Crown className="size-3 fill-current" /> Pro Exporter
            </span>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="price">Unit price (USD per {rfq.unit})</Label>
              <Input
                id="price"
                type="number"
                step="any"
                value={form.unit_price}
                onChange={(e) => setForm({ ...form, unit_price: e.target.value })}
                required
                placeholder="e.g. 4.50"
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
                placeholder="Mundra / JNPT"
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
              placeholder="Certificates included, packaging specs, delivery terms…"
            />
          </div>
          <p className="text-sm text-muted-foreground">
            Estimated contract value:{" "}
            <b>{money(Number(form.unit_price || 0) * Number(rfq.quantity))}</b>
          </p>
          <Button
            type="submit"
            size="lg"
            disabled={busy}
            className="bg-primary text-primary-foreground font-semibold cursor-pointer"
          >
            {busy ? "Submitting…" : "Submit quote to buyer"}
          </Button>
        </form>
      )}

      <SubscriptionModal open={subModalOpen} onOpenChange={setSubModalOpen} />
    </div>
  );
}
