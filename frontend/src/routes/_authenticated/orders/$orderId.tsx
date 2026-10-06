import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { djangoApi } from "@/lib/api";
import { useProfile } from "@/lib/auth";
import {
  money,
  shortDate,
  stageLabel,
  stageIndex,
  ORDER_STAGES,
  DOCUMENT_TYPES,
  PAYMENT_STATUSES,
} from "@/lib/aaba";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export const Route = createFileRoute("/_authenticated/orders/$orderId")({
  head: () => ({
    meta: [
      { title: "Order tracking — AABA" },
      {
        name: "description",
        content: "Milestones, documents and payment status for this shipment.",
      },
      { property: "og:title", content: "Order tracking — AABA" },
      {
        property: "og:description",
        content: "Milestones, documents and payment status for this shipment.",
      },
    ],
  }),
  component: OrderDetail,
  errorComponent: () => <p className="text-sm text-destructive">This order could not be loaded.</p>,
});

function OrderDetail() {
  const { orderId } = Route.useParams();
  const { data: profile } = useProfile();
  const queryClient = useQueryClient();
  const [docType, setDocType] = useState(DOCUMENT_TYPES[0]!);
  const [docName, setDocName] = useState("");
  const [swift, setSwift] = useState("");
  const [ebrc, setEbrc] = useState("");

  const { data } = useQuery({
    queryKey: ["order", orderId],
    queryFn: async () => {
      const { data: order } = await djangoApi
        .from("trade_orders")
        .select(
          "*, buyer:profiles!trade_orders_buyer_id_fkey(company_name, country), supplier:profiles!trade_orders_supplier_id_fkey(company_name, country)",
        )
        .eq("id", orderId)
        .maybeSingle();
      const { data: milestones } = await djangoApi
        .from("order_milestones")
        .select("*")
        .eq("order_id", orderId)
        .order("sequence");
      const { data: documents } = await djangoApi
        .from("order_documents")
        .select("*")
        .eq("order_id", orderId)
        .order("uploaded_at");
      const { data: payment } = await djangoApi
        .from("payment_tracking")
        .select("*")
        .eq("order_id", orderId)
        .maybeSingle();
      return { order, milestones: milestones ?? [], documents: documents ?? [], payment };
    },
  });

  const order = data?.order;
  const isSupplier = profile?.role === "supplier";

  async function completeMilestone(id: string) {
    await djangoApi
      .from("order_milestones")
      .update({ completed: true, completed_at: new Date().toISOString() })
      .eq("id", id);
    queryClient.invalidateQueries({ queryKey: ["order", orderId] });
    toast.success("Milestone marked complete");
  }

  async function setStage(stage: string) {
    await djangoApi.from("trade_orders").update({ status: stage }).eq("id", orderId);
    queryClient.invalidateQueries({ queryKey: ["order", orderId] });
  }

  async function addDocument(e: React.FormEvent) {
    e.preventDefault();
    if (!docName.trim() || !profile) return;
    const { error } = await djangoApi.from("order_documents").insert({
      order_id: orderId,
      doc_type: docType,
      file_name: docName.trim(),
      uploaded_by: profile.id,
    });
    if (error) {
      toast.error(error.message);
      return;
    }
    setDocName("");
    queryClient.invalidateQueries({ queryKey: ["order", orderId] });
    toast.success("Document added to the vault");
  }

  async function savePayment(status: string) {
    if (!data?.payment) return;
    const { error } = await djangoApi
      .from("payment_tracking")
      .update({
        status,
        swift_reference: swift || data.payment.swift_reference,
        ebrc_number: ebrc || data.payment.ebrc_number,
        remittance_date:
          status === "swift_confirmed" && !data.payment.remittance_date
            ? new Date().toISOString().slice(0, 10)
            : data.payment.remittance_date,
      })
      .eq("id", data.payment.id);
    if (error) {
      toast.error(error.message);
      return;
    }
    queryClient.invalidateQueries({ queryKey: ["order", orderId] });
    toast.success("Payment status updated");
  }

  if (!order) return <p className="text-sm text-muted-foreground">Loading order…</p>;

  return (
    <div className="max-w-5xl">
      <Link to="/orders" className="text-sm text-muted-foreground hover:underline">
        ← My orders
      </Link>

      <div className="surface mt-4 p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="font-display text-2xl font-bold">{order.product_title}</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {order.order_number} · {order.supplier?.company_name} → {order.buyer?.company_name}
            </p>
          </div>
          <p className="font-display text-xl font-bold">
            {money(order.total_value, order.currency)}
          </p>
        </div>

        <div className="mt-6 flex gap-1">
          {ORDER_STAGES.map((s, i) => (
            <span
              key={s.key}
              className={
                "h-1.5 flex-1 rounded-full " +
                (i <= stageIndex(order.status) ? "bg-saffron" : "bg-border")
              }
            />
          ))}
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="text-sm font-semibold">{stageLabel(order.status)}</span>
          <Select value={order.status} onValueChange={(val) => setStage(val)}>
            <SelectTrigger className="h-9 w-[180px] bg-card text-sm">
              <SelectValue placeholder="Update status" />
            </SelectTrigger>
            <SelectContent>
              {ORDER_STAGES.map((s) => (
                <SelectItem key={s.key} value={s.key}>
                  {s.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="mt-6 grid gap-4 text-sm sm:grid-cols-3">
          <span>
            <span className="text-muted-foreground">Route: </span>
            <b>
              {order.port_of_loading} → {order.destination_port}
            </b>
          </span>
          <span>
            <span className="text-muted-foreground">Container: </span>
            <b>{order.container_number ?? "—"}</b>
          </span>
          <span>
            <span className="text-muted-foreground">Created: </span>
            <b>{shortDate(order.created_at)}</b>
          </span>
        </div>
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <section className="surface p-6">
          <h2 className="font-display text-lg font-semibold">Milestones</h2>
          <ol className="mt-4 space-y-4">
            {data?.milestones.map((m) => (
              <li key={m.id} className="flex items-start gap-3">
                <span
                  className={
                    "mt-1 size-3 shrink-0 rounded-full " + (m.completed ? "bg-teal" : "bg-border")
                  }
                />
                <div className="flex-1">
                  <p className="text-sm font-semibold">{m.title}</p>
                  <p className="text-xs text-muted-foreground">
                    {m.completed ? shortDate(m.completed_at) : "Pending"}
                  </p>
                </div>
                {!m.completed && (
                  <Button size="sm" variant="secondary" onClick={() => completeMilestone(m.id)}>
                    Mark done
                  </Button>
                )}
              </li>
            ))}
          </ol>
        </section>

        <section className="surface p-6">
          <h2 className="font-display text-lg font-semibold">Document vault</h2>
          <ul className="mt-4 space-y-2">
            {data?.documents.map((d) => (
              <li key={d.id} className="flex items-center justify-between text-sm">
                <span>
                  <span className="font-semibold">{d.doc_type}</span>
                  <span className="text-muted-foreground"> · {d.file_name}</span>
                </span>
                <span className="text-xs text-muted-foreground">{shortDate(d.uploaded_at)}</span>
              </li>
            ))}
            {data?.documents.length === 0 && (
              <li className="text-sm text-muted-foreground">No documents yet.</li>
            )}
          </ul>
          <form onSubmit={addDocument} className="mt-5 space-y-3">
            <Select value={docType} onValueChange={(val) => setDocType(val)}>
              <SelectTrigger className="h-10 w-full bg-card text-sm">
                <SelectValue placeholder="Select document type" />
              </SelectTrigger>
              <SelectContent>
                {DOCUMENT_TYPES.map((t) => (
                  <SelectItem key={t} value={t}>
                    {t}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Input
              value={docName}
              onChange={(e) => setDocName(e.target.value)}
              placeholder="Document reference, e.g. BL-MSCU7741209.pdf"
            />
            <Button type="submit" variant="secondary" className="w-full">
              Add to vault
            </Button>
          </form>
        </section>

        <section className="surface p-6 lg:col-span-2">
          <h2 className="font-display text-lg font-semibold">Payment & realisation</h2>
          <div className="mt-4 grid gap-4 text-sm sm:grid-cols-4">
            <span>
              <span className="text-muted-foreground">Status: </span>
              <b className="capitalize">{data?.payment?.status.replace(/_/g, " ") ?? "—"}</b>
            </span>
            <span>
              <span className="text-muted-foreground">Amount: </span>
              <b>{money(data?.payment?.amount, data?.payment?.currency ?? "USD")}</b>
            </span>
            <span>
              <span className="text-muted-foreground">Bank: </span>
              <b>{data?.payment?.bank_name ?? "—"}</b>
            </span>
            <span>
              <span className="text-muted-foreground">Remittance: </span>
              <b>{shortDate(data?.payment?.remittance_date)}</b>
            </span>
          </div>

          <div className="mt-6 grid gap-4 sm:grid-cols-3">
            <div className="space-y-2">
              <Label htmlFor="swift">SWIFT reference</Label>
              <Input
                id="swift"
                value={swift}
                onChange={(e) => setSwift(e.target.value)}
                placeholder={data?.payment?.swift_reference ?? "SWFT…"}
              />
            </div>
            {isSupplier && (
              <div className="space-y-2">
                <Label htmlFor="ebrc">ICEGATE e-BRC number</Label>
                <Input
                  id="ebrc"
                  value={ebrc}
                  onChange={(e) => setEbrc(e.target.value)}
                  placeholder={data?.payment?.ebrc_number ?? "e-BRC…"}
                />
              </div>
            )}
            <div className="space-y-2">
              <Label htmlFor="pstatus">Update status</Label>
              <Select
                value={data?.payment?.status ?? "pending"}
                onValueChange={(val) => savePayment(val)}
              >
                <SelectTrigger id="pstatus" className="h-10 w-full bg-card text-sm capitalize">
                  <SelectValue placeholder="Update status" />
                </SelectTrigger>
                <SelectContent>
                  {PAYMENT_STATUSES.map((s) => (
                    <SelectItem key={s} value={s} className="capitalize">
                      {s.replace(/_/g, " ")}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
