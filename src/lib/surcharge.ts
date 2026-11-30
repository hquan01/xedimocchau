import type { MocChauZoneConfig } from "../types";

export const HANOI_FIXED_HUB = {
  id: "hn_hub_90_nguyen_tuan",
  name: "Ngõ 90 Nguyễn Tuân, Thanh Xuân, Hà Nội",
  shortName: "Ngõ 90 Nguyễn Tuân, Hà Nội",
  lat: 20.9997,
  lng: 105.8037,
};

export const NOI_BAI_AIRPORT = {
  id: "noibai_airport",
  name: "Sân bay Quốc tế Nội Bài",
  lat: 21.2212,
  lng: 105.8072,
};

export const DEFAULT_MOC_CHAU_FREE_HOMESTAYS = [
  "Nhà Ta Homestay",
  "Bơ House",
  "Fairy House",
  "Mộc Châu Retreat",
  "Mama's House",
  "Khách sạn Mường Thanh Luxury Mộc Châu",
  "Thảo Nguyên Resort",
  "Phố Núi Tình Yêu",
  "Thị trấn Mộc Châu",
  "Thị trấn Nông Trường Mộc Châu",
  "Văn phòng Xe Đi Mộc Châu",
  "Rừng thông Bản Áng",
];

export const DEFAULT_MOC_CHAU_ZONES: MocChauZoneConfig = {
  centerName: "Trung tâm Thị trấn Mộc Châu & Thị trấn Nông Trường Mộc Châu",
  // Covering both Thị trấn Mộc Châu (20.8439, 104.6423) & Thị trấn Nông Trường Mộc Châu (20.8380, 104.6930)
  minLat: 20.815,
  maxLat: 20.875,
  minLng: 104.61,
  maxLng: 104.73,
  freeHomestayWhitelist: DEFAULT_MOC_CHAU_FREE_HOMESTAYS,
};

export type EndpointMode =
  | "hanoi_fixed"
  | "hanoi_door"
  | "noibai"
  | "moc_chau_center"
  | "moc_chau_homestay"
  | "moc_chau_pin";

export interface EndpointSelection {
  city: "Hà Nội" | "Mộc Châu" | string;
  mode: EndpointMode;
  address: string;
  lat?: number;
  lng?: number;
  homestayName?: string;
}

export interface EndpointSurchargeResult {
  surcharge: number;
  needsManualSurchargeCheck: boolean;
  reason: string;
  distanceKm?: number;
  distanceSource?: "osrm" | "fixed" | "whitelist" | "none";
}

export function calculateHanoiDoorSurcharge(distanceKm: number, seatCount: number): number {
  const n = Math.max(1, Math.floor(seatCount || 1));
  const d = Math.max(0, Number(distanceKm) || 0);
  if (d <= 5) {
    return 50_000 * n;
  }
  const extraKm = d - 5;
  const total = 50_000 * n + 10_000 * extraKm;
  return Math.round(total / 1000) * 1000;
}

export function calculateNoiBaiSurcharge(seatCount: number): number {
  const n = Math.max(1, Math.floor(seatCount || 1));
  if (n === 1) return 200_000;
  if (n === 2) return 300_000;
  if (n === 3) return 400_000;
  return 100_000 * n;
}

export function isWithinMocChauFreeBounds(
  lat: number,
  lng: number,
  zone: MocChauZoneConfig = DEFAULT_MOC_CHAU_ZONES
): boolean {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return false;
  return lat >= zone.minLat && lat <= zone.maxLat && lng >= zone.minLng && lng <= zone.maxLng;
}

export function isWhitelistedMocChauHomestay(
  addressOrName: string,
  zone: MocChauZoneConfig = DEFAULT_MOC_CHAU_ZONES
): boolean {
  const normalized = (addressOrName || "").trim().toLowerCase();
  if (!normalized) return false;
  const list = zone.freeHomestayWhitelist?.length
    ? zone.freeHomestayWhitelist
    : DEFAULT_MOC_CHAU_FREE_HOMESTAYS;
  return list.some((entry) => {
    const e = entry.trim().toLowerCase();
    return e.length >= 3 && (normalized.includes(e) || e.includes(normalized));
  });
}

export function evaluateEndpointSurcharge(params: {
  endpoint: EndpointSelection;
  seatCount: number;
  verifiedRoadDistanceKm?: number | null;
  distanceVerified?: boolean;
  mocChauZone?: MocChauZoneConfig;
}): EndpointSurchargeResult {
  const { endpoint, seatCount, verifiedRoadDistanceKm, distanceVerified, mocChauZone } = params;
  const zone = mocChauZone || DEFAULT_MOC_CHAU_ZONES;
  const n = Math.max(1, Math.floor(seatCount || 1));

  if (endpoint.city === "Hà Nội") {
    if (endpoint.mode === "hanoi_fixed") {
      return {
        surcharge: 0,
        needsManualSurchargeCheck: false,
        reason: `Đón/trả tại điểm cố định ${HANOI_FIXED_HUB.shortName} (Miễn phí)`,
        distanceKm: 0,
        distanceSource: "fixed",
      };
    }
    if (endpoint.mode === "noibai") {
      return {
        surcharge: calculateNoiBaiSurcharge(n),
        needsManualSurchargeCheck: false,
        reason: `Phụ phí sân bay Nội Bài cố định (${n} ghế)`,
        distanceSource: "fixed",
      };
    }
    // hanoi_door: strictly requires verified road distance from Ngõ 90 Nguyễn Tuân
    if (
      distanceVerified &&
      typeof verifiedRoadDistanceKm === "number" &&
      Number.isFinite(verifiedRoadDistanceKm) &&
      verifiedRoadDistanceKm >= 0
    ) {
      const fee = calculateHanoiDoorSurcharge(verifiedRoadDistanceKm, n);
      return {
        surcharge: fee,
        needsManualSurchargeCheck: false,
        reason:
          verifiedRoadDistanceKm <= 5
            ? `Đón/trả tận nơi Hà Nội (${verifiedRoadDistanceKm.toFixed(1)} km ≤ 5 km): 50.000đ × ${n} ghế`
            : `Đón/trả tận nơi Hà Nội (${verifiedRoadDistanceKm.toFixed(1)} km > 5 km): 50.000đ × ${n} + 10.000đ × ${(verifiedRoadDistanceKm - 5).toFixed(1)} km`,
        distanceKm: Number(verifiedRoadDistanceKm.toFixed(2)),
        distanceSource: "osrm",
      };
    }
    // Never guess fee when road distance is unverified or failed
    return {
      surcharge: 0,
      needsManualSurchargeCheck: true,
      reason: "Chưa đo được khoảng cách đường bộ chính xác từ Ngõ 90 Nguyễn Tuân — Admin sẽ xác minh phụ phí.",
      distanceSource: "none",
    };
  }

  if (endpoint.city === "Mộc Châu") {
    if (endpoint.mode === "moc_chau_center") {
      return {
        surcharge: 0,
        needsManualSurchargeCheck: false,
        reason: "Trung tâm 2 thị trấn Mộc Châu & Nông Trường (Miễn phí)",
        distanceSource: "fixed",
      };
    }
    const candidateName = endpoint.homestayName || endpoint.address;
    if (endpoint.mode === "moc_chau_homestay" && isWhitelistedMocChauHomestay(candidateName, zone)) {
      return {
        surcharge: 0,
        needsManualSurchargeCheck: false,
        reason: "Homestay/Điểm đón trong vùng miễn phí Mộc Châu (0đ)",
        distanceSource: "whitelist",
      };
    }
    if (
      typeof endpoint.lat === "number" &&
      typeof endpoint.lng === "number" &&
      isWithinMocChauFreeBounds(endpoint.lat, endpoint.lng, zone)
    ) {
      return {
        surcharge: 0,
        needsManualSurchargeCheck: false,
        reason: "Tọa độ nằm trong khu vực trung tâm 2 thị trấn Mộc Châu (0đ)",
        distanceSource: "fixed",
      };
    }
    if (isWhitelistedMocChauHomestay(candidateName, zone)) {
      return {
        surcharge: 0,
        needsManualSurchargeCheck: false,
        reason: "Địa chỉ thuộc danh sách homestay miễn phí Mộc Châu (0đ)",
        distanceSource: "whitelist",
      };
    }
    // Outside free zone or unverified location at Moc Chau -> NEVER guess surcharge
    return {
      surcharge: 0,
      needsManualSurchargeCheck: true,
      reason: "Ngoài vùng trung tâm 2 thị trấn Mộc Châu hoặc chưa xác định vị trí — Admin sẽ kiểm tra phụ phí.",
      distanceSource: "none",
    };
  }

  return {
    surcharge: 0,
    needsManualSurchargeCheck: true,
    reason: "Tuyến/điểm ngoài vùng tiêu chuẩn — Admin sẽ xác minh và báo giá.",
    distanceSource: "none",
  };
}
