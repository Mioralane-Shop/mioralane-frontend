"use client";

import { Check, X } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Order, OrderStatus } from "@/types/order";

/**
 * The five normal lifecycle stages in display order.
 * CANCELLED is handled separately as a terminal error state.
 */
const LIFECYCLE_STAGES: Array<{ status: OrderStatus; label: string }> = [
  { status: "pending", label: "Order Placed" },
  { status: "confirmed", label: "Confirmed" },
  { status: "processing", label: "Processing" },
  { status: "shipped", label: "Shipped" },
  { status: "delivered", label: "Delivered" },
];

const STATUS_ORDER: Record<OrderStatus, number> = {
  pending: 0,
  confirmed: 1,
  processing: 2,
  shipped: 3,
  delivered: 4,
  cancelled: -1,
};

function getStageTimestamp(
  order: Pick<Order, "statusHistory" | "createdAt">,
  status: OrderStatus
): string | undefined {
  if (status === "pending") {
    const pendingEntry = order.statusHistory?.find((e) => e.status === "pending");
    return pendingEntry?.timestamp ?? order.createdAt;
  }
  return order.statusHistory?.find((e) => e.status === status)?.timestamp;
}

function formatStageDate(iso: string | undefined): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (isNaN(date.getTime())) return null;
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

type StepState = "completed" | "active" | "upcoming";

function getStepState(stageIndex: number, currentIndex: number): StepState {
  if (stageIndex < currentIndex) return "completed";
  if (stageIndex === currentIndex) return "active";
  return "upcoming";
}

// ─── Cancelled state ──────────────────────────────────────────────────────

function CancelledBanner({ cancelledAt }: { cancelledAt?: string | null }) {
  return (
    <div className="flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-4">
      <span
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 border-red-400 bg-red-400"
        aria-hidden="true"
      >
        <X className="h-4 w-4 text-white" strokeWidth={3} />
      </span>
      <div>
        <p className="text-sm font-semibold text-red-700">Order Cancelled</p>
        {cancelledAt ? (
          <p className="mt-0.5 text-xs text-red-600">{cancelledAt}</p>
        ) : null}
        <p className="mt-1 text-xs text-red-600">
          This order has been cancelled and will not be fulfilled.
        </p>
      </div>
    </div>
  );
}

// ─── Horizontal stepper (desktop ≥ sm) ───────────────────────────────────
//
// Layout strategy: a single `relative` wrapper holds one full-width track div
// (absolutely positioned at the vertical midpoint of the circles) plus an `ol`
// whose items are evenly distributed with `justify-between`. The circles sit
// on top of the track via `relative z-10`. Two absolutely-positioned half-width
// divs compose the two-tone track: pink for progress, grey for the remainder.
// This avoids per-step connector fragments whose widths never quite align with
// the circle centres.

/** Circle diameter in pixels — must match the Tailwind size used below (h-9 w-9 = 36px). */
const CIRCLE_PX = 36;
/** Half the circle diameter, used to offset the track inward so it starts/ends at circle centres. */
const CIRCLE_HALF = CIRCLE_PX / 2;

function HorizontalStepper({
  stages,
  currentIndex,
  order,
}: {
  stages: typeof LIFECYCLE_STAGES;
  currentIndex: number;
  order: Pick<Order, "statusHistory" | "createdAt">;
}) {
  const total = stages.length; // 5

  // The progress fraction: how far along the track the pink portion extends.
  // Each completed transition moves the bar one step. The bar runs between the
  // centres of the first and last circles, so it has (total - 1) segments.
  // currentIndex 0 → 0 %, currentIndex 4 → 100 %.
  const progressPct = total <= 1 ? 100 : (currentIndex / (total - 1)) * 100;

  return (
    // Outer wrapper: gives the absolutely-positioned track a coordinate origin.
    // Padding-x of CIRCLE_HALF px keeps the track anchored to circle centres,
    // not the outer edges of the list.
    <div
      className="relative hidden sm:block"
      style={{ paddingLeft: CIRCLE_HALF, paddingRight: CIRCLE_HALF }}
    >
      {/* ── Full-width background track (grey) ── */}
      <div
        className="absolute left-0 right-0 h-0.5 bg-border-light"
        style={{ top: CIRCLE_HALF, marginLeft: CIRCLE_HALF, marginRight: CIRCLE_HALF }}
        aria-hidden="true"
      />

      {/* ── Pink progress overlay ── */}
      <div
        className="absolute left-0 h-0.5 bg-brand-400 transition-all duration-500"
        style={{
          top: CIRCLE_HALF,
          marginLeft: CIRCLE_HALF,
          // The overlay spans from the left edge to `progressPct` of the
          // track width (which is total width − 2×CIRCLE_HALF).
          width: `calc((100% - ${CIRCLE_HALF * 2}px) * ${progressPct / 100})`,
        }}
        aria-hidden="true"
      />

      {/* ── Step circles + labels ── */}
      <ol
        className="relative flex justify-between"
        aria-label="Order progress"
      >
        {stages.map((stage, index) => {
          const state = getStepState(index, currentIndex);
          const ts = getStageTimestamp(order, stage.status);
          const dateLabel = state !== "upcoming" ? formatStageDate(ts) : null;

          return (
            <li key={stage.status} className="flex flex-col items-center">
              {/* Circle — sits above the track via z-10 */}
              <span
                className={cn(
                  "relative z-10 flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 transition-all duration-200",
                  state === "completed" && "border-brand-400 bg-brand-400",
                  state === "active" && "border-brand-500 bg-brand-50",
                  state === "upcoming" && "border-border bg-white"
                )}
                aria-hidden="true"
              >
                {state === "completed" ? (
                  <Check className="h-4 w-4 text-white" strokeWidth={3} />
                ) : (
                  <span
                    className={cn(
                      "h-2.5 w-2.5 rounded-full",
                      state === "active" && "bg-brand-500",
                      state === "upcoming" && "bg-border"
                    )}
                  />
                )}
              </span>

              {/* Label + date */}
              <div className="mt-2 flex max-w-[80px] flex-col items-center text-center">
                <span
                  className={cn(
                    "text-xs font-semibold leading-snug",
                    state === "completed" && "text-brand-600",
                    state === "active" && "text-brand-700",
                    state === "upcoming" && "text-ink-muted"
                  )}
                >
                  {stage.label}
                </span>
                {dateLabel ? (
                  <span className="mt-0.5 text-[10px] leading-none text-ink-muted">
                    {dateLabel}
                  </span>
                ) : null}
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

// ─── Vertical timeline (mobile < sm) ─────────────────────────────────────
//
// Uses the same absolute-track approach, now vertical. The track runs from
// the top circle centre to the bottom circle centre. A single connector div
// avoids the gap issues of per-step lines.

function VerticalTimeline({
  stages,
  currentIndex,
  order,
}: {
  stages: typeof LIFECYCLE_STAGES;
  currentIndex: number;
  order: Pick<Order, "statusHistory" | "createdAt">;
}) {
  const total = stages.length;
  const progressPct = total <= 1 ? 100 : (currentIndex / (total - 1)) * 100;

  return (
    // Outer wrapper for the absolute track. Left-padding keeps the track
    // aligned with circle centres (CIRCLE_HALF = 18px → centre of a 36px circle).
    <div
      className="relative sm:hidden"
      style={{ paddingLeft: CIRCLE_HALF }}
    >
      {/* ── Full-height background track (grey) ── */}
      <div
        className="absolute w-0.5 bg-border-light"
        style={{
          left: CIRCLE_HALF - 1, // -1 to visually centre the 2px line under the 36px circle
          top: CIRCLE_HALF,
          bottom: CIRCLE_HALF,
        }}
        aria-hidden="true"
      />

      {/* ── Pink progress overlay ── */}
      <div
        className="absolute w-0.5 bg-brand-400 transition-all duration-500"
        style={{
          left: CIRCLE_HALF - 1,
          top: CIRCLE_HALF,
          height: `calc((100% - ${CIRCLE_HALF * 2}px) * ${progressPct / 100})`,
        }}
        aria-hidden="true"
      />

      {/* ── Step circles + labels ── */}
      <ol
        className="relative flex flex-col"
        aria-label="Order progress"
      >
        {stages.map((stage, index) => {
          const state = getStepState(index, currentIndex);
          const ts = getStageTimestamp(order, stage.status);
          const dateLabel = state !== "upcoming" ? formatStageDate(ts) : null;
          const isLast = index === stages.length - 1;

          return (
            <li key={stage.status} className={cn("flex items-start gap-4", !isLast && "pb-7")}>
              {/* Circle */}
              <span
                className={cn(
                  "relative z-10 flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 transition-all duration-200",
                  state === "completed" && "border-brand-400 bg-brand-400",
                  state === "active" && "border-brand-500 bg-brand-50",
                  state === "upcoming" && "border-border bg-white"
                )}
                aria-hidden="true"
              >
                {state === "completed" ? (
                  <Check className="h-4 w-4 text-white" strokeWidth={3} />
                ) : (
                  <span
                    className={cn(
                      "h-2.5 w-2.5 rounded-full",
                      state === "active" && "bg-brand-500",
                      state === "upcoming" && "bg-border"
                    )}
                  />
                )}
              </span>

              {/* Label + date */}
              <div className="pt-1.5">
                <p
                  className={cn(
                    "text-sm font-semibold leading-snug",
                    state === "completed" && "text-brand-600",
                    state === "active" && "text-brand-700",
                    state === "upcoming" && "text-ink-muted"
                  )}
                >
                  {stage.label}
                </p>
                {dateLabel ? (
                  <p className="mt-0.5 text-xs text-ink-muted">{dateLabel}</p>
                ) : null}
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

// ─── Public component ─────────────────────────────────────────────────────

type OrderStepperProps = {
  order: Pick<Order, "orderStatus" | "status" | "statusHistory" | "createdAt">;
};

/**
 * Dynamic 5-step order tracking stepper.
 *
 * Desktop: horizontal stepper with a single continuous two-tone progress track.
 * Mobile: vertical timeline with the same track approach rotated 90°.
 *
 * The track is one absolutely-positioned element spanning all circle centres,
 * with a pink overlay that grows with progress. Circles sit above it via z-10.
 * This avoids the per-step connector fragment approach whose gaps and colour
 * mismatches made the line appear disconnected.
 */
export function OrderStepper({ order }: OrderStepperProps) {
  const currentStatus: OrderStatus = order.orderStatus ?? order.status ?? "pending";
  const isCancelled = currentStatus === "cancelled";
  const currentIndex = STATUS_ORDER[currentStatus] ?? 0;

  if (isCancelled) {
    const cancelledEntry = order.statusHistory?.find((e) => e.status === "cancelled");
    const cancelledAt = formatStageDate(cancelledEntry?.timestamp ?? undefined);
    return <CancelledBanner cancelledAt={cancelledAt} />;
  }

  return (
    <>
      <HorizontalStepper
        stages={LIFECYCLE_STAGES}
        currentIndex={currentIndex}
        order={order}
      />
      <VerticalTimeline
        stages={LIFECYCLE_STAGES}
        currentIndex={currentIndex}
        order={order}
      />
    </>
  );
}
