import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Star, ShieldCheck, Sparkles } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { djangoApi } from "@/lib/api";
import { useProfile } from "@/lib/auth";
import { cn } from "@/lib/utils";

interface RateSupplierModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  supplierId?: string;
  supplierName?: string;
  deskId?: string;
  rfqId?: string;
  onSuccess?: () => void;
}

const RATING_LABELS: Record<number, string> = {
  1: "Poor - Unresponsive or major issues",
  2: "Fair - Communication or delays occurred",
  3: "Good - Reliable export partner",
  4: "Very Good - Fast fulfillment & great quality",
  5: "Excellent - Outstanding partner & verified trust",
};

export function RateSupplierModal({
  open,
  onOpenChange,
  supplierId,
  supplierName = "Exporter",
  deskId,
  rfqId,
  onSuccess,
}: RateSupplierModalProps) {
  const { data: profile } = useProfile();
  const queryClient = useQueryClient();
  const [rating, setRating] = useState(5);
  const [hoverRating, setHoverRating] = useState<number | null>(null);
  const [reviewTitle, setReviewTitle] = useState("");
  const [reviewText, setReviewText] = useState("");

  const effectiveRating = hoverRating || rating;

  const submitMutation = useMutation({
    mutationFn: async () => {
      if (profile?.id && supplierId && profile.id === supplierId) {
        throw new Error("You cannot submit a review for your own profile.");
      }

      if (deskId) {
        // If coming from trade desk with an established deal
        const res = await djangoApi.leadDesks.submitReview(deskId, rating, reviewTitle, reviewText);
        if (!res.success) {
          throw new Error(res.error || "Failed to submit review");
        }
        return res.data;
      } else if (supplierId) {
        // Direct rating from product catalog or supplier profile
        const res = await djangoApi.supplierReviews.submit({
          supplierId,
          rating,
          reviewTitle,
          reviewText,
          rfqId,
        });
        if (!res.success) {
          throw new Error(res.error || "Failed to submit review");
        }
        return res.data;
      } else {
        throw new Error("Supplier identifier missing.");
      }
    },
    onSuccess: () => {
      toast.success("Rating & Review Submitted!", {
        description: `Thank you for rating ${supplierName} with ${rating} stars. The exporter has been notified and their Trust Score has been updated.`,
      });
      queryClient.invalidateQueries({ queryKey: ["supplier", supplierId] });
      queryClient.invalidateQueries({ queryKey: ["supplier-catalog"] });
      queryClient.invalidateQueries({ queryKey: ["trade-desk"] });
      queryClient.invalidateQueries({ queryKey: ["lead-desk"] });
      queryClient.invalidateQueries({ queryKey: ["supplier-reviews"] });
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
      onOpenChange(false);
      setReviewTitle("");
      setReviewText("");
      setRating(5);
      if (onSuccess) {
        onSuccess();
      }
    },
    onError: (err: Error) => {
      toast.error(err.message || "Failed to submit review");
    },
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md p-6 space-y-4 rounded-2xl border bg-card text-card-foreground shadow-2xl">
        <DialogHeader className="space-y-1.5 text-left">
          <div className="flex items-center gap-2">
            <div className="size-8 rounded-full bg-amber-500/10 flex items-center justify-center text-amber-500">
              <Star className="size-4 fill-amber-500" />
            </div>
            <div>
              <DialogTitle className="text-base sm:text-lg font-bold leading-tight flex items-center gap-1.5">
                Rate {supplierName}
              </DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground">
                Your rating awards Trust Stars and notifies the exporter directly.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {/* Star Selection */}
        <div className="flex flex-col items-center justify-center py-2 space-y-1.5 bg-muted/20 rounded-xl border border-border/50 p-4">
          <div className="flex items-center gap-2">
            {[1, 2, 3, 4, 5].map((star) => (
              <button
                key={star}
                type="button"
                onMouseEnter={() => setHoverRating(star)}
                onMouseLeave={() => setHoverRating(null)}
                onClick={() => setRating(star)}
                className="cursor-pointer transition-transform hover:scale-125 focus:outline-hidden p-1"
                aria-label={`Rate ${star} stars`}
              >
                <Star
                  className={cn(
                    "size-8 transition-colors",
                    star <= effectiveRating
                      ? "text-amber-500 fill-amber-500 drop-shadow-[0_2px_8px_rgba(245,158,11,0.35)]"
                      : "text-muted-foreground/30 hover:text-amber-500/50"
                  )}
                />
              </button>
            ))}
          </div>
          <span className="text-xs font-semibold text-foreground tracking-tight pt-1">
            {RATING_LABELS[effectiveRating]}
          </span>
        </div>

        {/* Input fields */}
        <div className="space-y-3">
          <div>
            <label className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider block mb-1">
              Headline Summary (Optional)
            </label>
            <Input
              placeholder="e.g. Prompt delivery, high export packaging standards"
              value={reviewTitle}
              onChange={(e) => setReviewTitle(e.target.value)}
              className="text-xs h-9"
              maxLength={120}
            />
          </div>

          <div>
            <label className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider block mb-1">
              Detailed Experience (Optional)
            </label>
            <Textarea
              placeholder="Share details on sample accuracy, communication speed, shipping compliance, or product specifications..."
              value={reviewText}
              onChange={(e) => setReviewText(e.target.value)}
              rows={3}
              className="text-xs resize-none"
              maxLength={500}
            />
          </div>
        </div>

        <div className="flex items-center justify-between pt-2 border-t border-border/60">
          <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
            <ShieldCheck className="size-3.5 text-emerald-500 shrink-0" />
            <span>Verified Buyer Review</span>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => onOpenChange(false)}
              disabled={submitMutation.isPending}
              className="text-xs h-8"
            >
              Cancel
            </Button>
            <Button
              size="sm"
              className="bg-amber-600 hover:bg-amber-700 text-white font-semibold text-xs h-8 gap-1.5 shadow-sm"
              onClick={() => submitMutation.mutate()}
              disabled={submitMutation.isPending}
            >
              <Sparkles className="size-3.5 fill-current" />
              {submitMutation.isPending ? "Submitting..." : `Submit ${rating}-Star Rating`}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
