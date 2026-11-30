import type { Booking, TripOperationConfig } from "../types";
import { normalizeBookingStatus } from "./bookingStatus";

export interface CustomerTripReminder {
  booking: Booking;
  window: "2h" | "24h";
  minutesUntilDeparture: number;
  hoursLabel: string;
  boardEarlyNote: string;
  showDriverInfo: boolean;
}

export interface AdminUpcomingTripGroup {
  tripKey: string;
  travelDate: string;
  departureTime: string;
  routeSelection: string;
  minutesUntilDeparture: number;
  bookings: Booking[];
  totalSeats: number;
  driverName?: string;
  driverPhone?: string;
  vehiclePlate?: string;
  driverPublished: boolean;
}

function parseDepartureTimestampVN(travelDate?: string, departureTime?: string): number | null {
  if (!travelDate || !/^\d{4}-\d{2}-\d{2}$/.test(travelDate.trim())) return null;
  const timeMatch = String(departureTime || "07:00").trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!timeMatch) return null;
  const hh = timeMatch[1].padStart(2, "0");
  const mm = timeMatch[2].padStart(2, "0");
  const ts = Date.parse(`${travelDate.trim()}T${hh}:${mm}:00+07:00`);
  return Number.isFinite(ts) ? ts : null;
}

export function getCustomerTripReminders(
  bookings: Booking[],
  nowMs = Date.now()
): CustomerTripReminder[] {
  const reminders: CustomerTripReminder[] = [];
  for (const bk of bookings) {
    const st = normalizeBookingStatus(bk.status, bk.paymentReported);
    if (st !== "confirmed" && st !== "pending_admin_confirmation") continue;
    const depTs = parseDepartureTimestampVN(bk.travelDate, bk.departureTime);
    if (depTs === null) continue;
    const diffMs = depTs - nowMs;
    if (diffMs <= 0 || diffMs > 24 * 60 * 60 * 1000) continue;
    const mins = Math.round(diffMs / 60_000);
    const window: "2h" | "24h" = mins <= 120 ? "2h" : "24h";
    const hours = Math.floor(mins / 60);
    const remMins = mins % 60;
    const hoursLabel =
      hours > 0 ? `${hours} giờ ${remMins > 0 ? `${remMins} phút` : ""}`.trim() : `${mins} phút`;
    reminders.push({
      booking: bk,
      window,
      minutesUntilDeparture: mins,
      hoursLabel,
      boardEarlyNote: "Quý khách vui lòng có mặt trước giờ xe chạy 30 phút.",
      showDriverInfo: Boolean(bk.driverPublished && (bk.driverName || bk.vehiclePlate)),
    });
  }
  return reminders.sort((a, b) => a.minutesUntilDeparture - b.minutesUntilDeparture);
}

export function getAdminUpcoming24hTrips(
  bookings: Booking[],
  tripOps: Record<string, TripOperationConfig> = {},
  nowMs = Date.now()
): AdminUpcomingTripGroup[] {
  const groups = new Map<string, AdminUpcomingTripGroup>();

  for (const bk of bookings) {
    const st = normalizeBookingStatus(bk.status, bk.paymentReported);
    if (st === "cancelled" || st === "no_show" || st === "payment_invalid" || st === "completed") {
      continue;
    }
    const depTs = parseDepartureTimestampVN(bk.travelDate, bk.departureTime);
    if (depTs === null) continue;
    const diffMs = depTs - nowMs;
    if (diffMs <= -30 * 60 * 1000 || diffMs > 24 * 60 * 60 * 1000) continue;

    const routeNorm = (bk.routeSelection || "Hà Nội ➔ Mộc Châu").replace(" - ", " ➔ ");
    const timeStr = bk.departureTime || "07:00";
    const tripKey = `${bk.travelDate}__${routeNorm}__${timeStr}`;
    let group = groups.get(tripKey);
    const op = tripOps[tripKey];

    if (!group) {
      group = {
        tripKey,
        travelDate: bk.travelDate,
        departureTime: timeStr,
        routeSelection: routeNorm,
        minutesUntilDeparture: Math.round(diffMs / 60_000),
        bookings: [],
        totalSeats: 0,
        driverName: op?.driverName || bk.driverName,
        driverPhone: op?.driverPhone || bk.driverPhone,
        vehiclePlate: op?.vehiclePlate || bk.vehiclePlate,
        driverPublished: Boolean(op?.driverPublished || bk.driverPublished),
      };
      groups.set(tripKey, group);
    }

    group.bookings.push(bk);
    group.totalSeats += bk.seatCount || bk.seatNumbers?.length || 1;
    if (!group.driverName && bk.driverName) group.driverName = bk.driverName;
    if (!group.driverPhone && bk.driverPhone) group.driverPhone = bk.driverPhone;
    if (!group.vehiclePlate && bk.vehiclePlate) group.vehiclePlate = bk.vehiclePlate;
    if (bk.driverPublished) group.driverPublished = true;
  }

  return Array.from(groups.values()).sort(
    (a, b) => a.minutesUntilDeparture - b.minutesUntilDeparture
  );
}
