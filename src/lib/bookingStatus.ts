import type { Booking } from "../types";

export function normalizeCharterVehicleLabel(value?: string | null): string {
  const raw = String(value || "").trim();
  if (!raw) return raw;
  return raw.replace(/\\bVIP\\s*[-–]?\\s*11(?:\\s*chỗ)?\\b/i, "VIP 9–11 chỗ");
}

export type CanonicalBookingStatus =
  | "awaiting_payment"
  | "pending_admin_confirmation"
  | "payment_invalid"
  | "confirmed"
  | "completed"
  | "cancelled"
  | "no_show";

export type LegacyOrCanonicalStatus = CanonicalBookingStatus | "pending" | "success";

export interface StatusHistoryEntry {
  status: string;
  at: string;
  by: string;
  note?: string;
}

export function normalizeBookingStatus(
  status?: string,
  paymentReported?: boolean
): CanonicalBookingStatus {
  switch (status) {
    case "awaiting_payment":
      return paymentReported ? "pending_admin_confirmation" : "awaiting_payment";
    case "pending_admin_confirmation":
      return "pending_admin_confirmation";
    case "payment_invalid":
      return "payment_invalid";
    case "confirmed":
    case "success":
      return "confirmed";
    case "completed":
      return "completed";
    case "cancelled":
      return "cancelled";
    case "no_show":
      return "no_show";
    case "pending":
    default:
      return paymentReported ? "pending_admin_confirmation" : "awaiting_payment";
  }
}

export function getBookingStatusMeta(
  status?: string,
  paymentReported?: boolean
): {
  canonical: CanonicalBookingStatus;
  label: string;
  shortLabel: string;
  badgeClass: string;
  dotClass: string;
} {
  const canonical = normalizeBookingStatus(status, paymentReported);
  switch (canonical) {
    case "awaiting_payment":
      return {
        canonical,
        label: "Chờ chuyển khoản cọc 50%",
        shortLabel: "Chờ thanh toán",
        badgeClass: "bg-amber-50 text-amber-800 border border-amber-200",
        dotClass: "bg-amber-500 animate-pulse",
      };
    case "pending_admin_confirmation":
      return {
        canonical,
        label: "Đã gửi chứng từ – Chờ Admin đối chiếu",
        shortLabel: "Chờ Admin duyệt",
        badgeClass: "bg-amber-100 text-amber-950 border border-amber-300",
        dotClass: "bg-amber-600 animate-ping",
      };
    case "payment_invalid":
      return {
        canonical,
        label: "Thanh toán không hợp lệ / cần xử lý",
        shortLabel: "Cần xử lý TT",
        badgeClass: "bg-rose-50 text-rose-800 border border-rose-300",
        dotClass: "bg-rose-600",
      };
    case "confirmed":
      return {
        canonical,
        label: "Đã xác nhận",
        shortLabel: "Đã xác nhận",
        badgeClass: "bg-emerald-50 text-emerald-800 border border-emerald-200",
        dotClass: "bg-emerald-500",
      };
    case "completed":
      return {
        canonical,
        label: "Đã hoàn thành",
        shortLabel: "Hoàn thành",
        badgeClass: "bg-blue-50 text-blue-800 border border-blue-200",
        dotClass: "bg-blue-500",
      };
    case "no_show":
      return {
        canonical,
        label: "Không đến",
        shortLabel: "Không đến",
        badgeClass: "bg-stone-200 text-stone-800 border border-stone-300",
        dotClass: "bg-stone-500",
      };
    case "cancelled":
    default:
      return {
        canonical: "cancelled",
        label: "Đã hủy",
        shortLabel: "Đã hủy",
        badgeClass: "bg-red-50 text-red-800 border border-red-200",
        dotClass: "bg-red-500",
      };
  }
}

export function isHoldExpired(booking: Pick<Booking, "holdExpiresAt" | "status" | "paymentReported">, nowMs = Date.now()): boolean {
  const canonical = normalizeBookingStatus(booking.status, booking.paymentReported);
  if (canonical !== "awaiting_payment") return false;
  if (!booking.holdExpiresAt) return false;
  const exp = Date.parse(booking.holdExpiresAt);
  if (!Number.isFinite(exp)) return false;
  return nowMs >= exp;
}

/**
 * Determines whether a booking currently occupies seats in trip capacity.
 * - confirmed & completed: occupy seats.
 * - pending_admin_confirmation: customer submitted proof on time -> seats stay locked awaiting Admin check.
 * - awaiting_payment: occupies seats ONLY until holdExpiresAt.
 * - payment_invalid, cancelled, no_show: NEVER occupy seats.
 */
export function isHoldingSeats(
  booking: Pick<Booking, "status" | "paymentReported" | "holdExpiresAt">,
  nowMs = Date.now()
): boolean {
  const canonical = normalizeBookingStatus(booking.status, booking.paymentReported);
  if (canonical === "confirmed" || canonical === "completed" || canonical === "pending_admin_confirmation") {
    return true;
  }
  if (canonical === "awaiting_payment") {
    if (!booking.holdExpiresAt) return true;
    const exp = Date.parse(booking.holdExpiresAt);
    return !Number.isFinite(exp) || exp > nowMs;
  }
  return false;
}

export function isConfirmedOrCompleted(status?: string): boolean {
  const canonical = normalizeBookingStatus(status, false);
  return canonical === "confirmed" || canonical === "completed";
}

export function countsAsCompletedTrip(status?: string): boolean {
  return normalizeBookingStatus(status, false) === "completed";
}

/**
 * Cancelled and no_show tickets must NEVER be counted as realized trip revenue.
 */
export function countsTowardRealizedRevenue(status?: string): boolean {
  const canonical = normalizeBookingStatus(status, false);
  return canonical === "confirmed" || canonical === "completed";
}

export function appendStatusHistory(
  existing: StatusHistoryEntry[] | undefined,
  entry: StatusHistoryEntry
): StatusHistoryEntry[] {
  const list = Array.isArray(existing) ? [...existing] : [];
  list.push(entry);
  return list.slice(-50);
}

/**
 * Generates next sequential ticket code: QTYYYYMMDDNNN (e.g. QT20261130001).
 */
export function formatTicketCode(vnDateYYYYMMDD: string, sequenceNumber: number): string {
  const compactDate = vnDateYYYYMMDD.replace(/-/g, "").slice(0, 8);
  const seq = String(Math.max(1, Math.floor(sequenceNumber))).padStart(3, "0");
  return `QT${compactDate}${seq}`;
}
