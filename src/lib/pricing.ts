import type { LimousineConfig, SharedCarConfig } from "../types";

const VN_OFFSET_MS = 7 * 60 * 60 * 1000;

export type DayPricingKind = "weekday" | "weekend" | "holiday";

export interface DayPricingInfo {
  date: string;
  kind: DayPricingKind;
  isPeakPricing: boolean;
  shortLabel: string;
  detailLabel: string;
  holidayName?: string;
}

export interface PricingBadgeInfo {
  label: string;
  shortTag: string;
  isPeak: boolean;
  price: number;
  dayInfo: DayPricingInfo;
}

// Fixed solar holidays in Vietnam (MM-DD)
const FIXED_SOLAR_HOLIDAYS: Record<string, string> = {
  "01-01": "Tết Dương lịch",
  "04-30": "Ngày Giải phóng miền Nam 30/4",
  "05-01": "Quốc tế Lao động 01/5",
  "09-02": "Quốc khánh 02/9",
};

// Official Vietnam Lunar-based holidays for 2026 - 2027 (YYYY-MM-DD)
const LUNAR_HOLIDAYS_2026_2027: Record<string, string> = {
  // Tết Nguyên Đán Bính Ngọ 2026 (27 Tết -> Mùng 6 Tết)
  "2026-02-14": "Tết Nguyên Đán 2026",
  "2026-02-15": "Tết Nguyên Đán 2026",
  "2026-02-16": "Tết Nguyên Đán 2026 (29 Tết)",
  "2026-02-17": "Mùng 1 Tết Nguyên Đán 2026",
  "2026-02-18": "Mùng 2 Tết Nguyên Đán 2026",
  "2026-02-19": "Mùng 3 Tết Nguyên Đán 2026",
  "2026-02-20": "Mùng 4 Tết Nguyên Đán 2026",
  "2026-02-21": "Mùng 5 Tết Nguyên Đán 2026",
  "2026-02-22": "Mùng 6 Tết Nguyên Đán 2026",
  // Giỗ Tổ Hùng Vương 2026 (10/3 Âm lịch)
  "2026-04-26": "Giỗ Tổ Hùng Vương (10/3 ÂL)",

  // Tết Nguyên Đán Đinh Mùi 2027 (28 Tết -> Mùng 6 Tết)
  "2027-02-05": "Tết Nguyên Đán 2027 (29 Tết)",
  "2027-02-06": "Mùng 1 Tết Nguyên Đán 2027",
  "2027-02-07": "Mùng 2 Tết Nguyên Đán 2027",
  "2027-02-08": "Mùng 3 Tết Nguyên Đán 2027",
  "2027-02-09": "Mùng 4 Tết Nguyên Đán 2027",
  "2027-02-10": "Mùng 5 Tết Nguyên Đán 2027",
  "2027-02-11": "Mùng 6 Tết Nguyên Đán 2027",
  "2027-02-12": "Tết Nguyên Đán 2027",
  // Giỗ Tổ Hùng Vương 2027 (10/3 Âm lịch)
  "2027-04-16": "Giỗ Tổ Hùng Vương (10/3 ÂL)",
};

function getVietnamDayOfWeek(dateStr: string): number {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    const now = new Date(Date.now() + VN_OFFSET_MS);
    return now.getUTCDay();
  }
  const ts = Date.parse(`${dateStr}T00:00:00+07:00`);
  if (!Number.isFinite(ts)) return new Date().getDay();
  return new Date(ts + VN_OFFSET_MS).getUTCDay();
}

export function getVietnamDayPricingInfo(
  dateStr: string,
  customHolidayDates: string[] = []
): DayPricingInfo {
  const normalizedDate = /^\d{4}-\d{2}-\d{2}$/.test(dateStr)
    ? dateStr
    : new Date(Date.now() + VN_OFFSET_MS).toISOString().slice(0, 10);

  const mmdd = normalizedDate.slice(5, 10);
  const cleanedCustom = new Set(
    (customHolidayDates || []).map((d) => d.trim()).filter(Boolean)
  );

  const holidayName =
    LUNAR_HOLIDAYS_2026_2027[normalizedDate] ||
    FIXED_SOLAR_HOLIDAYS[mmdd] ||
    (cleanedCustom.has(normalizedDate) || cleanedCustom.has(mmdd)
      ? "Ngày Lễ / Cao điểm"
      : undefined);

  if (holidayName) {
    return {
      date: normalizedDate,
      kind: "holiday",
      isPeakPricing: true,
      shortLabel: "Ngày Lễ / Tết",
      detailLabel: `Ngày Lễ, Tết (${holidayName})`,
      holidayName,
    };
  }

  const dayOfWeek = getVietnamDayOfWeek(normalizedDate);
  // 0 = Sunday, 5 = Friday, 6 = Saturday
  if (dayOfWeek === 5 || dayOfWeek === 6 || dayOfWeek === 0) {
    return {
      date: normalizedDate,
      kind: "weekend",
      isPeakPricing: true,
      shortLabel: "Cuối tuần (T6–CN)",
      detailLabel: "Cuối tuần (Thứ 6 – Chủ Nhật)",
    };
  }

  return {
    date: normalizedDate,
    kind: "weekday",
    isPeakPricing: false,
    shortLabel: "Ngày thường (T2–T5)",
    detailLabel: "Ngày thường (Thứ 2 – Thứ 5)",
  };
}

export function formatShortKPrice(amount: number): string {
  if (!Number.isFinite(amount) || amount <= 0) return "0đ";
  if (amount % 1000 === 0) {
    return `${amount / 1000}k`;
  }
  return `${amount.toLocaleString("vi-VN")}đ`;
}

export function resolveLimousinePrice(
  dateStr: string,
  config: LimousineConfig,
  seatType: "standard" | "vip_massage" = "standard"
): number {
  const dayInfo = getVietnamDayPricingInfo(dateStr, config.holidayDates);
  const weekendBase =
    seatType === "vip_massage"
      ? config.weekendPriceVip || config.weekendPriceStandard || 300000
      : config.weekendPriceStandard || 300000;

  if (dayInfo.isPeakPricing) {
    return weekendBase;
  }

  if (seatType === "vip_massage") {
    if (typeof config.weekdayPriceVip === "number" && config.weekdayPriceVip > 0) {
      return config.weekdayPriceVip;
    }
    if (typeof config.weekdayPriceStandard === "number" && config.weekdayPriceStandard > 0) {
      return config.weekdayPriceStandard;
    }
  } else if (
    typeof config.weekdayPriceStandard === "number" &&
    config.weekdayPriceStandard > 0
  ) {
    return config.weekdayPriceStandard;
  }

  const discount = typeof config.weekdayDiscountPercentage === "number"
    ? config.weekdayDiscountPercentage
    : 7;
  return Math.round(weekendBase * (1 - discount / 100));
}

export function resolveSharedCarPrice(
  dateStr: string,
  config: SharedCarConfig
): number {
  const dayInfo = getVietnamDayPricingInfo(dateStr, config.holidayDates);
  const weekendBase = config.weekendPriceStandard || 350000;

  if (dayInfo.isPeakPricing) {
    return weekendBase;
  }

  if (
    typeof config.weekdayPriceStandard === "number" &&
    config.weekdayPriceStandard > 0
  ) {
    return config.weekdayPriceStandard;
  }

  const discount = typeof config.weekdayDiscountPercentage === "number"
    ? config.weekdayDiscountPercentage
    : 9;
  return Math.round(weekendBase * (1 - discount / 100));
}

export function getLimousinePricingBadge(
  dateStr: string,
  config: LimousineConfig,
  seatType: "standard" | "vip_massage" = "standard"
): PricingBadgeInfo {
  const dayInfo = getVietnamDayPricingInfo(dateStr, config.holidayDates);
  const price = resolveLimousinePrice(dateStr, config, seatType);
  const shortPrice = formatShortKPrice(price);

  if (dayInfo.isPeakPricing) {
    return {
      label: `Giá Cuối tuần / Lễ Tết: ${shortPrice}/ghế`,
      shortTag: dayInfo.kind === "holiday" ? dayInfo.holidayName || "Lễ / Tết" : "Cuối tuần (T6–CN)",
      isPeak: true,
      price,
      dayInfo,
    };
  }

  return {
    label: `Giá ngày thường: ${shortPrice}/ghế`,
    shortTag: "Ngày thường (T2–T5)",
    isPeak: false,
    price,
    dayInfo,
  };
}

export function getSharedCarPricingBadge(
  dateStr: string,
  config: SharedCarConfig
): PricingBadgeInfo {
  const dayInfo = getVietnamDayPricingInfo(dateStr, config.holidayDates);
  const price = resolveSharedCarPrice(dateStr, config);
  const shortPrice = formatShortKPrice(price);

  if (dayInfo.isPeakPricing) {
    return {
      label: `Giá Cuối tuần / Lễ Tết: ${shortPrice}/ghế`,
      shortTag: dayInfo.kind === "holiday" ? dayInfo.holidayName || "Lễ / Tết" : "Cuối tuần (T6–CN)",
      isPeak: true,
      price,
      dayInfo,
    };
  }

  return {
    label: `Giá ngày thường: ${shortPrice}/ghế`,
    shortTag: "Ngày thường (T2–T5)",
    isPeak: false,
    price,
    dayInfo,
  };
}
