import type {
  Booking,
  DebtGroup,
  DebtRecord,
  FinancialTransaction,
  ReservedDepositCredit,
  TripOperationConfig,
} from "../types";
import {
  countsAsCompletedTrip,
  countsTowardRealizedRevenue,
  normalizeBookingStatus,
} from "./bookingStatus";
import { toVietnamDateYYYYMMDD } from "./cancelPolicy";

export type ReportPeriodFilter = "all" | "day" | "week" | "month" | "year";

export interface FinanceFilterOptions {
  period?: ReportPeriodFilter;
  referenceDate?: string; // YYYY-MM-DD (or YYYY-MM for month, YYYY for year)
  routeSelection?: string; // "all" | "Hà Nội ➔ Mộc Châu" | "Mộc Châu ➔ Hà Nội"
  vehicleId?: string; // "all" | vehicleId
  status?: string; // "all" | canonical status
}

export interface FinancialOverviewMetrics {
  totalBookedTicketValue: number; // Tổng giá trị vé đã đặt (confirmed + completed)
  totalPendingTicketValue: number; // Giá trị vé đang giữ chỗ / chờ duyệt
  totalDepositReceived: number; // Tổng tiền cọc thực tế đã nhận
  totalRemainingReceivable: number; // Tổng tiền còn phải thu khi lên xe (chỉ tính vé confirmed/completed)
  totalCollectedOnBoarding: number; // Tổng tiền đã thu khi lên xe (còn lại + phụ phí phát sinh)
  totalRefundedDeposits: number; // Tổng tiền cọc đã hoàn
  totalReservedDeposits6Months: number; // Tổng tiền cọc đang bảo lưu 6 tháng
  totalForfeitedDeposits: number; // Tổng tiền bị mất cọc theo chính sách
  realizedTripRevenue: number; // Doanh thu chuyến thực tế đã thu (vé confirmed/completed, đã trừ hoàn tiền, không cộng trùng cọc)
  totalRealizedCashNet: number; // Tổng dòng tiền thực giữ ròng = realizedTripRevenue + forfeited (không gồm tiền thu hộ đối tác)
  partnerCollectedOnBehalfTotal: number; // Khoản thu hộ đối tác (tách riêng, KHÔNG tính vào doanh thu QT)
  totalConfirmedBookings: number;
  totalCompletedBookings: number;
  totalCancelledBookings: number;
  totalNoShowBookings: number;
}

export interface TripReconciliationRow {
  tripKey: string;
  travelDate: string;
  departureTime: string;
  routeSelection: string;
  vehicleId?: string;
  vehiclePlate?: string;
  driverName?: string;
  capacity: number;
  totalTicketValue: number;
  depositReceived: number;
  remainingDue: number;
  collectedOnBoarding: number;
  refundedAmount: number;
  forfeitedAmount: number;
  actualPassengerCount: number; // confirmed + completed seats
  completedTicketCount: number;
  noShowCount: number;
  cancelledCount: number;
  totalCashCollected: number;
  variance: number; // totalCashCollected - totalTicketValue (negative = still uncollected or missing)
}

export interface RevenueSeriesPoint {
  key: string; // YYYY-MM-DD or YYYY-MM
  label: string;
  deposit: number;
  onBoarding: number;
  refunds: number;
  realizedRevenue: number;
  passengers: number;
  tickets: number;
}

export interface DebtSummaryMetrics {
  totalReceivableRemaining: number;
  totalPayableRemaining: number;
  partnerCollectedOnBehalfTotal: number;
  overdueCount: number;
  openCount: number;
  settledCount: number;
  byGroup: Record<
    DebtGroup,
    {
      group: DebtGroup;
      label: string;
      receivableRemaining: number;
      payableRemaining: number;
      count: number;
    }
  >;
}

export const DEBT_GROUP_LABELS: Record<DebtGroup, string> = {
  agent: "Đại lý",
  sale: "Sale",
  partner: "Đối tác",
  affiliate: "Đơn vị liên kết",
  customer: "Khách hàng",
};

function normalizeRoute(route?: string): string {
  const raw = String(route || "Hà Nội ➔ Mộc Châu").trim();
  if (raw.includes("Mộc Châu") && raw.indexOf("Mộc Châu") < raw.indexOf("Hà Nội")) {
    return "Mộc Châu ➔ Hà Nội";
  }
  return "Hà Nội ➔ Mộc Châu";
}

export function buildReconciliationTripKey(booking: Pick<Booking, "travelDate" | "routeSelection" | "departureTime">): string {
  return `${booking.travelDate || ""}__${normalizeRoute(booking.routeSelection)}__${booking.departureTime || "07:00"}`;
}

function getMondayOfWeekVN(yyyyMmDd: string): string {
  const ts = Date.parse(`${yyyyMmDd}T00:00:00+07:00`);
  if (!Number.isFinite(ts)) return yyyyMmDd;
  const vnDate = new Date(ts + 7 * 3600_000);
  const day = vnDate.getUTCDay(); // 0 = Sun, 1 = Mon
  const diff = day === 0 ? -6 : 1 - day;
  const monday = new Date(ts + diff * 86_400_000);
  return toVietnamDateYYYYMMDD(monday.getTime());
}

function addDaysVN(yyyyMmDd: string, days: number): string {
  const ts = Date.parse(`${yyyyMmDd}T00:00:00+07:00`);
  if (!Number.isFinite(ts)) return yyyyMmDd;
  return toVietnamDateYYYYMMDD(ts + days * 86_400_000);
}

export function matchesPeriodFilter(
  dateIsoOrYmd: string | undefined,
  period: ReportPeriodFilter = "all",
  referenceDate?: string
): boolean {
  if (period === "all") return true;
  if (!dateIsoOrYmd) return false;
  const targetYmd = /^\d{4}-\d{2}-\d{2}$/.test(dateIsoOrYmd)
    ? dateIsoOrYmd
    : toVietnamDateYYYYMMDD(Date.parse(dateIsoOrYmd) || Date.now());
  const ref = (referenceDate || toVietnamDateYYYYMMDD()).trim();
  const refYmd = /^\d{4}-\d{2}-\d{2}$/.test(ref)
    ? ref
    : /^\d{4}-\d{2}$/.test(ref)
      ? `${ref}-01`
      : /^\d{4}$/.test(ref)
        ? `${ref}-01-01`
        : toVietnamDateYYYYMMDD();

  if (period === "day") {
    return targetYmd === refYmd;
  }
  if (period === "week") {
    const start = getMondayOfWeekVN(refYmd);
    const end = addDaysVN(start, 6);
    return targetYmd >= start && targetYmd <= end;
  }
  if (period === "month") {
    return targetYmd.slice(0, 7) === refYmd.slice(0, 7);
  }
  if (period === "year") {
    return targetYmd.slice(0, 4) === refYmd.slice(0, 4);
  }
  return true;
}

export function filterBookingsForFinance(
  bookings: Booking[],
  filters: FinanceFilterOptions = {}
): Booking[] {
  const { period = "all", referenceDate, routeSelection = "all", vehicleId = "all", status = "all" } = filters;
  return bookings.filter((bk) => {
    if (!matchesPeriodFilter(bk.travelDate || bk.bookingDate, period, referenceDate)) return false;
    if (routeSelection !== "all" && normalizeRoute(bk.routeSelection) !== normalizeRoute(routeSelection)) {
      return false;
    }
    if (vehicleId !== "all" && bk.vehicleId !== vehicleId) {
      return false;
    }
    if (status !== "all") {
      const canonical = normalizeBookingStatus(bk.status, bk.paymentReported);
      if (canonical !== status) return false;
    }
    return true;
  });
}

export interface BookingLedgerBreakdown {
  depositPaid: number;
  onBoardingPaid: number;
  extraSurchargePaid: number;
  refunded: number;
  forfeited: number;
  netCashCollected: number;
  reservedCreditUsed: number;
  remainingDue: number;
  overpaidAmount: number;
  refundableCash: number;
}

/**
 * Computes cash amounts for a single booking from the immutable transaction ledger.
 * Never double-counts deposit when remaining_on_boarding is recorded.
 * Falls back safely to booking.depositAmount ONLY if no deposit transaction exists for legacy pre-ledger bookings.
 */
export function computeBookingLedgerBreakdown(
  booking: Booking,
  transactions: FinancialTransaction[]
): BookingLedgerBreakdown {
  const canonical = normalizeBookingStatus(booking.status, booking.paymentReported);
  const relevantTx = transactions.filter(
    (t) => t.bookingId === booking.id && t.status === "confirmed"
  );

  let depositPaid = 0;
  let onBoardingPaid = 0;
  let extraSurchargePaid = 0;
  let refunded = 0;
  let forfeited = 0;

  for (const tx of relevantTx) {
    if (tx.type === "deposit") {
      depositPaid += Math.max(0, tx.amount);
    } else if (tx.type === "remaining_on_boarding") {
      onBoardingPaid += Math.max(0, tx.amount);
    } else if (tx.type === "extra_surcharge") {
      extraSurchargePaid += Math.max(0, tx.amount);
    } else if (tx.type === "refund") {
      refunded += Math.max(0, tx.amount);
    } else if (tx.type === "forfeit") {
      forfeited += Math.max(0, tx.amount);
    } else if (tx.type === "adjustment") {
      if (tx.signedAmount >= 0) onBoardingPaid += tx.signedAmount;
      else refunded += Math.abs(tx.signedAmount);
    }
  }

  // Legacy booking fallback if confirmed before ledger existed and has no deposit tx
  const hasAnyDepositTx = relevantTx.some((t) => t.type === "deposit");
  if (!hasAnyDepositTx && (booking.depositAmount || 0) > 0) {
    depositPaid = Math.max(0, Number(booking.depositAmount || 0));
  }

  const netCashCollected = Math.max(0, depositPaid + onBoardingPaid + extraSurchargePaid - refunded);
  const reservedCreditUsed = Math.max(0, Number(booking.reservedCreditUsedAmount || 0));

  // Total expected payable for active trip includes base totalPrice + any extra surcharge added on boarding
  const expectedTotal = Math.max(0, Number(booking.totalPrice || 0) + extraSurchargePaid);
  const countsAsReceivable = canonical === "confirmed" || canonical === "completed";
  const remainingDue = countsAsReceivable
    ? Math.max(0, expectedTotal - netCashCollected - reservedCreditUsed)
    : 0;

  const overpaidAmount = countsAsReceivable ? Math.max(0,netCashCollected+reservedCreditUsed-expectedTotal) : 0;
  // A mixed cash/credit balance must be reviewed before refunding cash.
  const refundableCash = reservedCreditUsed>0 ? 0 : Math.min(netCashCollected,overpaidAmount);
  return {
    overpaidAmount,refundableCash,
    depositPaid,
    onBoardingPaid: onBoardingPaid + extraSurchargePaid,
    extraSurchargePaid,
    refunded,
    forfeited,
    netCashCollected,
    reservedCreditUsed,
    remainingDue,
  };
}

export function computeFinancialOverview(params: {
  bookings: Booking[];
  transactions: FinancialTransaction[];
  reservedCredits?: ReservedDepositCredit[];
  debts?: DebtRecord[];
  filters?: FinanceFilterOptions;
}): FinancialOverviewMetrics {
  const { bookings, transactions, reservedCredits = [], debts = [], filters = {} } = params;
  const filteredBookings = filterBookingsForFinance(bookings, filters);

  let totalBookedTicketValue = 0;
  let totalPendingTicketValue = 0;
  let totalDepositReceived = 0;
  let totalRemainingReceivable = 0;
  let totalCollectedOnBoarding = 0;
  let totalRefundedDeposits = 0;
  let totalForfeitedDeposits = 0;
  let realizedTripRevenue = 0;

  let totalConfirmedBookings = 0;
  let totalCompletedBookings = 0;
  let totalCancelledBookings = 0;
  let totalNoShowBookings = 0;

  const filteredIds = new Set(filteredBookings.map((b) => b.id));

  for (const bk of filteredBookings) {
    const canonical = normalizeBookingStatus(bk.status, bk.paymentReported);
    const ledger = computeBookingLedgerBreakdown(bk, transactions);

    totalDepositReceived += ledger.depositPaid;
    totalCollectedOnBoarding += ledger.onBoardingPaid;
    totalRefundedDeposits += ledger.refunded;

    if (canonical === "confirmed") totalConfirmedBookings += 1;
    if (canonical === "completed") totalCompletedBookings += 1;
    if (canonical === "cancelled") totalCancelledBookings += 1;
    if (canonical === "no_show") totalNoShowBookings += 1;

    if (countsTowardRealizedRevenue(canonical)) {
      totalBookedTicketValue += Math.max(0, Number(bk.totalPrice || 0) + ledger.extraSurchargePaid);
      totalRemainingReceivable += ledger.remainingDue;
      realizedTripRevenue += ledger.netCashCollected;
    } else if (canonical === "awaiting_payment" || canonical === "pending_admin_confirmation") {
      totalPendingTicketValue += Math.max(0, Number(bk.totalPrice || 0));
    } else if (canonical === "cancelled" || canonical === "no_show") {
      // Cancelled / no_show NEVER counts toward realizedTripRevenue.
      // Check if deposit was forfeited or reserved or refunded:
      if (ledger.forfeited > 0) {
        totalForfeitedDeposits += ledger.forfeited;
      } else if (
        canonical === "no_show" &&
        ledger.netCashCollected > 0 &&
        !(bk.reservedCreditAmount && bk.reservedCreditAmount > 0)
      ) {
        // Unrefunded cash retained on a no-show ticket
        totalForfeitedDeposits += ledger.netCashCollected;
      }
    }
  }

  // Active 6-month reserved credits (linked to filtered bookings if filtered, else all active)
  let totalReservedDeposits6Months = 0;
  if (reservedCredits.length > 0) {
    for (const cr of reservedCredits) {
      if (cr.status !== "active" || cr.remainingAmount <= 0) continue;
      if (filters.period && filters.period !== "all" && !filteredIds.has(cr.sourceBookingId)) {
        continue;
      }
      totalReservedDeposits6Months += cr.remainingAmount;
    }
  } else {
    for (const bk of filteredBookings) {
      const canonical = normalizeBookingStatus(bk.status, bk.paymentReported);
      if (canonical === "cancelled" && (bk.reservedCreditAmount || 0) > 0) {
        totalReservedDeposits6Months += Number(bk.reservedCreditAmount || 0);
      }
    }
  }

  // Partner thu hộ MUST NEVER be added to QT Limousine revenue
  const partnerCollectedOnBehalfTotal = debts
    .filter((d) => d.isPartnerCollectedOnBehalf)
    .reduce((sum, d) => sum + Math.max(0, d.totalAmount), 0);

  // Realized net cash retained after refunds & excluding reserved credits held for future redemption
  const totalRealizedCashNet = Math.max(
    0,
    realizedTripRevenue + totalForfeitedDeposits
  );

  return {
    totalBookedTicketValue,
    totalPendingTicketValue,
    totalDepositReceived,
    totalRemainingReceivable,
    totalCollectedOnBoarding,
    totalRefundedDeposits,
    totalReservedDeposits6Months,
    totalForfeitedDeposits,
    realizedTripRevenue,
    totalRealizedCashNet,
    partnerCollectedOnBehalfTotal,
    totalConfirmedBookings,
    totalCompletedBookings,
    totalCancelledBookings,
    totalNoShowBookings,
  };
}

export function buildTripReconciliationRows(params: {
  bookings: Booking[];
  transactions: FinancialTransaction[];
  tripOps?: Record<string, TripOperationConfig>;
  filters?: FinanceFilterOptions;
}): TripReconciliationRow[] {
  const { bookings, transactions, tripOps = {}, filters = {} } = params;
  const filtered = filterBookingsForFinance(bookings, filters);

  const grouped = new Map<string, Booking[]>();
  for (const bk of filtered) {
    if (bk.type !== "limousine" && bk.type !== "shared_car") continue;
    const key = buildReconciliationTripKey(bk);
    const list = grouped.get(key) || [];
    list.push(bk);
    grouped.set(key, list);
  }

  const rows: TripReconciliationRow[] = [];
  for (const [tripKey, list] of grouped.entries()) {
    const first = list[0];
    const op = tripOps[tripKey];
    let totalTicketValue = 0;
    let depositReceived = 0;
    let remainingDue = 0;
    let collectedOnBoarding = 0;
    let refundedAmount = 0;
    let forfeitedAmount = 0;
    let actualPassengerCount = 0;
    let completedTicketCount = 0;
    let noShowCount = 0;
    let cancelledCount = 0;
    let totalCashCollected = 0;

    for (const bk of list) {
      const canonical = normalizeBookingStatus(bk.status, bk.paymentReported);
      const seats = Math.max(1, Number(bk.seatCount || bk.seatNumbers?.length || 1));
      const ledger = computeBookingLedgerBreakdown(bk, transactions);

      depositReceived += ledger.depositPaid;
      collectedOnBoarding += ledger.onBoardingPaid;
      refundedAmount += ledger.refunded;

      if (countsTowardRealizedRevenue(canonical)) {
        totalTicketValue += Math.max(0, Number(bk.totalPrice || 0) + ledger.extraSurchargePaid);
        remainingDue += ledger.remainingDue;
        actualPassengerCount += seats;
        totalCashCollected += ledger.netCashCollected;
      } else if (canonical === "no_show") {
        noShowCount += 1;
        forfeitedAmount += ledger.forfeited || ledger.netCashCollected;
      } else if (canonical === "cancelled") {
        cancelledCount += 1;
        forfeitedAmount += ledger.forfeited;
      }

      if (countsAsCompletedTrip(canonical)) {
        completedTicketCount += 1;
      }
    }

    rows.push({
      tripKey,
      travelDate: first.travelDate || "",
      departureTime: first.departureTime || "07:00",
      routeSelection: normalizeRoute(first.routeSelection),
      vehicleId: op?.vehicleId || first.vehicleId,
      vehiclePlate: op?.vehiclePlate || first.vehiclePlate,
      driverName: op?.driverName || first.driverName,
      capacity: op?.capacity || 9,
      totalTicketValue,
      depositReceived,
      remainingDue,
      collectedOnBoarding,
      refundedAmount,
      forfeitedAmount,
      actualPassengerCount,
      completedTicketCount,
      noShowCount,
      cancelledCount,
      totalCashCollected,
      variance: totalCashCollected - totalTicketValue,
    });
  }

  return rows.sort((a, b) => {
    const dCmp = (b.travelDate || "").localeCompare(a.travelDate || "");
    if (dCmp !== 0) return dCmp;
    return (a.departureTime || "").localeCompare(b.departureTime || "");
  });
}

export function buildRevenueSeries(params: {
  bookings: Booking[];
  transactions: FinancialTransaction[];
  granularity: "day" | "month";
  filters?: FinanceFilterOptions;
}): RevenueSeriesPoint[] {
  const { bookings, transactions, granularity, filters = {} } = params;
  const filtered = filterBookingsForFinance(bookings, filters);
  const buckets = new Map<string, RevenueSeriesPoint>();

  for (const bk of filtered) {
    const canonical = normalizeBookingStatus(bk.status, bk.paymentReported);
    const ymd = (bk.travelDate || bk.bookingDate || "").slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(ymd)) continue;
    const key = granularity === "month" ? ymd.slice(0, 7) : ymd;
    const label =
      granularity === "month"
        ? `${key.slice(5, 7)}/${key.slice(0, 4)}`
        : `${key.slice(8, 10)}/${key.slice(5, 7)}`;

    const existing = buckets.get(key) || {
      key,
      label,
      deposit: 0,
      onBoarding: 0,
      refunds: 0,
      realizedRevenue: 0,
      passengers: 0,
      tickets: 0,
    };

    const ledger = computeBookingLedgerBreakdown(bk, transactions);
    existing.deposit += ledger.depositPaid;
    existing.onBoarding += ledger.onBoardingPaid;
    existing.refunds += ledger.refunded;

    if (countsTowardRealizedRevenue(canonical)) {
      const seats = Math.max(1, Number(bk.seatCount || bk.seatNumbers?.length || 1));
      existing.realizedRevenue += ledger.netCashCollected;
      existing.passengers += seats;
      existing.tickets += 1;
    }

    buckets.set(key, existing);
  }

  return Array.from(buckets.values()).sort((a, b) => a.key.localeCompare(b.key));
}

export function summarizeDebts(
  debts: DebtRecord[],
  todayYmd = toVietnamDateYYYYMMDD()
): DebtSummaryMetrics {
  let totalReceivableRemaining = 0;
  let totalPayableRemaining = 0;
  let partnerCollectedOnBehalfTotal = 0;
  let overdueCount = 0;
  let openCount = 0;
  let settledCount = 0;

  const byGroup = {
    agent: { group: "agent" as const, label: DEBT_GROUP_LABELS.agent, receivableRemaining: 0, payableRemaining: 0, count: 0 },
    sale: { group: "sale" as const, label: DEBT_GROUP_LABELS.sale, receivableRemaining: 0, payableRemaining: 0, count: 0 },
    partner: { group: "partner" as const, label: DEBT_GROUP_LABELS.partner, receivableRemaining: 0, payableRemaining: 0, count: 0 },
    affiliate: { group: "affiliate" as const, label: DEBT_GROUP_LABELS.affiliate, receivableRemaining: 0, payableRemaining: 0, count: 0 },
    customer: { group: "customer" as const, label: DEBT_GROUP_LABELS.customer, receivableRemaining: 0, payableRemaining: 0, count: 0 },
  };

  for (const d of debts) {
    const remaining = Math.max(0, Number(d.remainingAmount ?? d.totalAmount - d.paidAmount));
    if (d.isPartnerCollectedOnBehalf) {
      partnerCollectedOnBehalfTotal += Math.max(0, Number(d.totalAmount || 0));
    }

    if (remaining === 0 || d.status === "settled") {
      settledCount += 1;
    } else {
      openCount += 1;
      if (d.dueDate && d.dueDate < todayYmd) {
        overdueCount += 1;
      }
    }

    const bucket = byGroup[d.group] || byGroup.partner;
    bucket.count += 1;
    if (d.direction === "receivable") {
      totalReceivableRemaining += remaining;
      bucket.receivableRemaining += remaining;
    } else {
      totalPayableRemaining += remaining;
      bucket.payableRemaining += remaining;
    }
  }

  return {
    totalReceivableRemaining,
    totalPayableRemaining,
    partnerCollectedOnBehalfTotal,
    overdueCount,
    openCount,
    settledCount,
    byGroup,
  };
}
