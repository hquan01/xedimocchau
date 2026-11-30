import type { Booking, User } from "../types";
import {
  countsAsCompletedTrip,
  countsTowardRealizedRevenue,
  normalizeBookingStatus,
} from "./bookingStatus";

export interface CustomerProfileNoteRecord {
  phoneKey: string;
  note: string;
  conflictResolved?: boolean;
  resolvedPrimaryName?: string;
  updatedAt?: string;
}

export interface CustomerDossier {
  phoneKey: string; // canonical 0xxxxxxxxx
  displayPhone: string;
  primaryName: string;
  allNamesFound: string[];
  linkedUsers: User[];
  hasCollisionConflict: boolean;
  collisionReason?: string;
  conflictResolved: boolean;
  totalBookings: number;
  confirmedCount: number;
  completedCount: number;
  cancelledCount: number;
  noShowCount: number;
  paymentInvalidCount: number;
  totalSeatsBooked: number;
  totalPaidAmount: number;
  points: number;
  membershipTier: "Bronze" | "Silver" | "Gold" | "Diamond VIP";
  voucherHistory: string[];
  adminNote: string;
  lastTravelDate: string;
  bookings: Booking[];
}

export function normalizePhoneKey(raw?: string): string {
  const digits = String(raw || "").replace(/[^0-9]/g, "");
  if (!digits) return "";
  if (digits.startsWith("84") && digits.length >= 10) {
    return "0" + digits.slice(2);
  }
  return digits;
}

export function getMembershipTier(points: number): CustomerDossier["membershipTier"] {
  if (points >= 1000) return "Diamond VIP";
  if (points >= 350) return "Gold";
  if (points >= 150) return "Silver";
  return "Bronze";
}

function normalizeNameCmp(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, " ");
}

export function buildCustomerDossiers(params: {
  bookings: Booking[];
  users: User[];
  profileNotes?: Record<string, CustomerProfileNoteRecord>;
}): CustomerDossier[] {
  const { bookings, users, profileNotes = {} } = params;
  const map = new Map<
    string,
    {
      phoneKey: string;
      displayPhone: string;
      namesMap: Map<string, string>;
      linkedUsers: User[];
      bookings: Booking[];
    }
  >();

  for (const user of users) {
    const key = normalizePhoneKey(user.phone);
    if (!key) continue;
    let entry = map.get(key);
    if (!entry) {
      entry = {
        phoneKey: key,
        displayPhone: user.phone || key,
        namesMap: new Map(),
        linkedUsers: [],
        bookings: [],
      };
      map.set(key, entry);
    }
    entry.linkedUsers.push(user);
    if (user.name?.trim()) {
      entry.namesMap.set(normalizeNameCmp(user.name), user.name.trim());
    }
  }

  for (const bk of bookings) {
    const key = normalizePhoneKey(bk.passengerPhone);
    if (!key) continue;
    let entry = map.get(key);
    if (!entry) {
      entry = {
        phoneKey: key,
        displayPhone: bk.passengerPhone || key,
        namesMap: new Map(),
        linkedUsers: [],
        bookings: [],
      };
      map.set(key, entry);
    }
    entry.bookings.push(bk);
    if (bk.passengerName?.trim()) {
      entry.namesMap.set(normalizeNameCmp(bk.passengerName), bk.passengerName.trim());
    }
  }

  const result: CustomerDossier[] = [];
  for (const entry of map.values()) {
    const noteRec = profileNotes[entry.phoneKey];
    const allNamesFound = Array.from(entry.namesMap.values());
    const distinctUserIds = new Set(
      [
        ...entry.linkedUsers.map((u) => u.id),
        ...entry.bookings.map((b) => b.userId).filter((id): id is string => Boolean(id)),
      ].filter(Boolean)
    );

    const hasNameConflict = allNamesFound.length > 1;
    const hasAccountConflict = distinctUserIds.size > 1;
    const rawCollision = hasNameConflict || hasAccountConflict;
    const conflictResolved = Boolean(noteRec?.conflictResolved);
    const hasCollisionConflict = rawCollision && !conflictResolved;

    let collisionReason: string | undefined;
    if (hasCollisionConflict) {
      const reasons: string[] = [];
      if (hasNameConflict) {
        reasons.push(`Cùng SĐT nhưng có ${allNamesFound.length} tên khác nhau: ${allNamesFound.join(", ")}`);
      }
      if (hasAccountConflict) {
        reasons.push(`Liên kết ${distinctUserIds.size} tài khoản khác nhau`);
      }
      collisionReason = reasons.join(" · ");
    }

    let confirmedCount = 0;
    let completedCount = 0;
    let cancelledCount = 0;
    let noShowCount = 0;
    let paymentInvalidCount = 0;
    let totalSeatsBooked = 0;
    let totalPaidAmount = 0;
    const voucherSet = new Set<string>();
    let lastTravelDate = "";

    for (const bk of entry.bookings) {
      const canonical = normalizeBookingStatus(bk.status, bk.paymentReported);
      if (canonical === "confirmed") confirmedCount += 1;
      if (countsAsCompletedTrip(canonical)) completedCount += 1;
      if (canonical === "cancelled") cancelledCount += 1;
      if (canonical === "no_show") noShowCount += 1;
      if (canonical === "payment_invalid") paymentInvalidCount += 1;

      if (countsTowardRealizedRevenue(canonical)) {
        totalSeatsBooked += bk.seatCount || bk.seatNumbers?.length || 1;
        // Paid amount: full totalPrice if completed, else verified depositAmount (or actualAmountReceived)
        if (canonical === "completed") {
          totalPaidAmount += Number(bk.totalPrice || 0);
        } else {
          totalPaidAmount += Number(bk.depositAmount || bk.actualAmountReceived || 0);
        }
      }
      if (bk.couponCode) voucherSet.add(bk.couponCode.toUpperCase());
      if (bk.travelDate && bk.travelDate > lastTravelDate) {
        lastTravelDate = bk.travelDate;
      }
    }

    for (const u of entry.linkedUsers) {
      for (const c of u.usedCoupons || []) {
        voucherSet.add(c.toUpperCase());
      }
    }

    const totalPoints = entry.linkedUsers.reduce((acc, u) => Math.max(acc, Number(u.points || 0)), 0);
    const primaryName =
      noteRec?.resolvedPrimaryName ||
      entry.linkedUsers[0]?.name ||
      allNamesFound[0] ||
      "Khách đặt vé";

    const sortedBookings = [...entry.bookings].sort((a, b) =>
      (b.travelDate || "").localeCompare(a.travelDate || "")
    );

    result.push({
      phoneKey: entry.phoneKey,
      displayPhone: entry.displayPhone,
      primaryName,
      allNamesFound,
      linkedUsers: entry.linkedUsers,
      hasCollisionConflict,
      collisionReason,
      conflictResolved,
      totalBookings: entry.bookings.length,
      confirmedCount,
      completedCount,
      cancelledCount,
      noShowCount,
      paymentInvalidCount,
      totalSeatsBooked,
      totalPaidAmount,
      points: totalPoints,
      membershipTier: getMembershipTier(totalPoints),
      voucherHistory: Array.from(voucherSet),
      adminNote: noteRec?.note || "",
      lastTravelDate,
      bookings: sortedBookings,
    });
  }

  return result.sort((a, b) => {
    if (a.hasCollisionConflict !== b.hasCollisionConflict) {
      return a.hasCollisionConflict ? -1 : 1;
    }
    return b.totalBookings - a.totalBookings || b.lastTravelDate.localeCompare(a.lastTravelDate);
  });
}
