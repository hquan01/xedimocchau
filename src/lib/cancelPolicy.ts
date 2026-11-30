const VN_OFFSET_MS = 7 * 60 * 60 * 1000;

export type CancelPolicyTier =
  | "refund_or_free_change"
  | "reserve_6_months"
  | "forfeit";

export interface CancelPolicyEvaluation {
  tier: CancelPolicyTier;
  diffCalendarDays: number;
  travelDate: string;
  actionDate: string;
  title: string;
  description: string;
  canRefundDeposit: boolean;
  canFreeRescheduleOnce: boolean;
  canReserveSixMonths: boolean;
  depositForfeited: boolean;
  reservedCreditAmount: number;
  reservedCreditExpiresAt?: string;
}

/**
 * Returns YYYY-MM-DD in Vietnam time (UTC+7).
 */
export function toVietnamDateYYYYMMDD(input: Date | number | string = Date.now()): string {
  if (typeof input === "string" && /^\d{4}-\d{2}-\d{2}$/.test(input.trim())) {
    return input.trim();
  }
  const ms =
    typeof input === "number"
      ? input
      : input instanceof Date
        ? input.getTime()
        : Date.parse(input);
  const safeMs = Number.isFinite(ms) ? ms : Date.now();
  return new Date(safeMs + VN_OFFSET_MS).toISOString().slice(0, 10);
}

/**
 * Calendar-day difference in Vietnam timezone (travelDate - actionDate).
 * Example: travelDate = 2026-12-10, actionDate = 2026-12-05 -> diff = 5.
 */
export function getVietnamCalendarDayDiff(
  travelDateInput: string,
  actionDateInput: Date | number | string = Date.now()
): number {
  const travel = normalizeDateKey(travelDateInput);
  const action = toVietnamDateYYYYMMDD(actionDateInput);
  const travelUtcMidnight = Date.parse(`${travel}T00:00:00Z`);
  const actionUtcMidnight = Date.parse(`${action}T00:00:00Z`);
  if (!Number.isFinite(travelUtcMidnight) || !Number.isFinite(actionUtcMidnight)) {
    return -1;
  }
  return Math.round((travelUtcMidnight - actionUtcMidnight) / 86_400_000);
}

function normalizeDateKey(dateStr: string): string {
  const trimmed = String(dateStr || "").trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(trimmed)) return trimmed.slice(0, 10);
  if (/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(trimmed)) {
    const [d, m, y] = trimmed.split("/");
    return `${y}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`;
  }
  return toVietnamDateYYYYMMDD(trimmed);
}

/**
 * Adds 6 calendar months from Admin confirmation date (in Vietnam UTC+7 calendar).
 */
export function addSixCalendarMonthsISO(confirmedAtISO: string): string {
  const dateKey = toVietnamDateYYYYMMDD(confirmedAtISO);
  const [yStr, mStr, dStr] = dateKey.split("-");
  let year = Number(yStr);
  let monthZero = Number(mStr) - 1 + 6;
  const day = Number(dStr);

  year += Math.floor(monthZero / 12);
  monthZero = monthZero % 12;

  const daysInTargetMonth = new Date(Date.UTC(year, monthZero + 1, 0)).getUTCDate();
  const clampedDay = Math.min(day, daysInTargetMonth);
  const expiryKey = `${year}-${String(monthZero + 1).padStart(2, "0")}-${String(clampedDay).padStart(2, "0")}`;
  return `${expiryKey}T23:59:59+07:00`;
}

export function evaluateCancelPolicy(params: {
  travelDate: string;
  depositPaid: number;
  confirmedAt?: string;
  actionDate?: Date | number | string;
}): CancelPolicyEvaluation {
  const travel = normalizeDateKey(params.travelDate);
  const action = toVietnamDateYYYYMMDD(params.actionDate ?? Date.now());
  const diff = getVietnamCalendarDayDiff(travel, action);
  const deposit = Math.max(0, Math.round(Number(params.depositPaid) || 0));

  if (diff >= 5) {
    return {
      tier: "refund_or_free_change",
      diffCalendarDays: diff,
      travelDate: travel,
      actionDate: action,
      title: "Hủy/Đổi miễn phí (trước ≥ 5 ngày)",
      description:
        "Được hoàn 100% tiền cọc đã chuyển HOẶC hỗ trợ đổi ngày/giờ khởi hành miễn phí 01 lần (nếu chuyến mới còn chỗ).",
      canRefundDeposit: true,
      canFreeRescheduleOnce: true,
      canReserveSixMonths: false,
      depositForfeited: false,
      reservedCreditAmount: 0,
    };
  }

  if (diff >= 3 && diff < 5) {
    const expiresAt = params.confirmedAt
      ? addSixCalendarMonthsISO(params.confirmedAt)
      : addSixCalendarMonthsISO(action);
    return {
      tier: "reserve_6_months",
      diffCalendarDays: diff,
      travelDate: travel,
      actionDate: action,
      title: "Bảo lưu tiền cọc 6 tháng (trước 3 – < 5 ngày)",
      description:
        "Không hoàn tiền mặt; bảo lưu đúng số tiền cọc đã thanh toán trong 6 tháng tính từ ngày Admin xác nhận vé. Áp dụng riêng cho vé này, không giữ chỗ trước cho chuyến sau, cần chuyến mới còn chỗ và khách bù phần chênh lệch tăng (nếu có).",
      canRefundDeposit: false,
      canFreeRescheduleOnce: false,
      canReserveSixMonths: true,
      depositForfeited: false,
      reservedCreditAmount: deposit,
      reservedCreditExpiresAt: expiresAt,
    };
  }

  return {
    tier: "forfeit",
    diffCalendarDays: diff,
    travelDate: travel,
    actionDate: action,
    title: "Mất toàn bộ tiền cọc (trước < 3 ngày)",
    description:
      "Hủy dưới 3 ngày theo ngày dương lịch (giờ Việt Nam) không được hoàn hoặc bảo lưu tiền cọc.",
    canRefundDeposit: false,
    canFreeRescheduleOnce: false,
    canReserveSixMonths: false,
    depositForfeited: true,
    reservedCreditAmount: 0,
  };
}
