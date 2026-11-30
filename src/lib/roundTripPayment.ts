import type { Booking } from "../types";

export interface RoundTripDepositSummary {
  outboundBooking: Booking;
  returnBooking?: Booking;
  outboundDepositRequired: number;
  returnDepositRequired: number;
  combinedDepositRequired: number;
}

export interface PartialDepositAllocation {
  confirmedIds: string[];
  unconfirmedIds: string[];
  allocations: Record<string, number>;
  reason: string;
}

export function getRequiredDeposit(booking: Pick<Booking, "totalPrice" | "requiredDepositAmount">): number {
  if (typeof booking.requiredDepositAmount === "number" && booking.requiredDepositAmount >= 0) {
    return Math.round(booking.requiredDepositAmount);
  }
  return Math.round((Number(booking.totalPrice) || 0) * 0.5);
}

/**
 * Allocates an actual bank transfer amount across 1 or 2 independent round-trip legs.
 * Partial Payment Rule:
 * - If combined transfer covers both legs' required 50% deposits -> confirms both.
 * - If combined transfer only covers 1 leg's deposit -> confirms ONLY the covered leg;
 *   NEVER auto-confirms the second leg.
 * - If transfer is less than even the first leg's required deposit -> confirms 0 legs.
 */
export function allocateDepositPayment(
  legs: Booking[],
  actualAmountReceived: number
): PartialDepositAllocation {
  const ordered = [...legs].sort((a, b) => {
    if (a.legType === "outbound" && b.legType === "return") return -1;
    if (a.legType === "return" && b.legType === "outbound") return 1;
    return (a.travelDate || "").localeCompare(b.travelDate || "");
  });

  let remaining = Math.max(0, Math.round(Number(actualAmountReceived) || 0));
  const confirmedIds: string[] = [];
  const unconfirmedIds: string[] = [];
  const allocations: Record<string, number> = {};

  for (const leg of ordered) {
    const needed = getRequiredDeposit(leg);
    if (remaining >= needed && needed > 0) {
      confirmedIds.push(leg.id);
      allocations[leg.id] = needed;
      remaining -= needed;
    } else if (needed === 0 && remaining >= 0) {
      confirmedIds.push(leg.id);
      allocations[leg.id] = 0;
    } else {
      unconfirmedIds.push(leg.id);
      if (remaining > 0) {
        allocations[leg.id] = remaining;
        remaining = 0;
      } else {
        allocations[leg.id] = 0;
      }
    }
  }

  let reason = "";
  if (confirmedIds.length === ordered.length) {
    reason =
      ordered.length > 1
        ? "Đã nhận đủ tiền cọc cho cả 2 chiều — xác nhận cả 2 vé độc lập."
        : "Đã nhận đủ tiền cọc — xác nhận vé.";
  } else if (confirmedIds.length > 0 && unconfirmedIds.length > 0) {
    reason =
      "Số tiền thực nhận chỉ đủ cọc cho 01 chiều. Chỉ xác nhận vé đủ cọc; chiều còn lại giữ trạng thái chưa xác nhận.";
  } else {
    reason = "Số tiền thực nhận chưa đủ tiền cọc tối thiểu 50% của vé — không thể tự động xác nhận.";
  }

  return { confirmedIds, unconfirmedIds, allocations, reason };
}
