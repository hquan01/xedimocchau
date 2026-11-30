import { getVietnamToday, getVietnamNextDepartureTime, isFutureDeparture, PAST_DEPARTURE_MESSAGE } from "../lib/bookingTime";
import React, { useState, useEffect, useMemo } from "react";
import { eligibleForNextBookingReward, redeemablePoints, POINT_VALUE_VND } from "../lib/loyalty";
import { couponDecision } from "../lib/couponEligibility";
import { Booking, LimousineTrip, LimousineConfig, LocationPoint, ReservedDepositCredit } from "../types";
import { getLimousinePricingBadge, resolveLimousinePrice } from "../lib/pricing";
import { Check, Phone, Mail, User, Armchair, CreditCard, ArrowLeftRight, CalendarCheck, Repeat, AlertTriangle, Clock, ShieldCheck } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { LocationPinPicker } from "./LocationPinPicker";
import {
  DEFAULT_MOC_CHAU_ZONES,
  HANOI_FIXED_HUB,
  type EndpointSelection,
  type EndpointSurchargeResult,
} from "../lib/surcharge";
import { createServerBooking, fetchTripAvailability, type TripAvailabilityItem } from "../lib/bookingApi";
import { rememberDeviceBooking } from "../lib/deviceBookingHistory";

interface LimousineBookingProps {
  onAddBooking: (booking: any) => Promise<void>;
  searchParams: { from: string; to: string; date: string; time?: string; pickup?: string; dropoff?: string } | null;
  onOpenPayment: (booking: Booking, relatedBookings?: Booking[]) => void;
  bookings: any[];
  blockedSeats: any[];
  currentUser: any | null;
  onDeductPoints: (deducted: number) => void;
  limousineConfig: LimousineConfig;
  coupons?: any[];
  locations?: LocationPoint[];
  reservedCredits?: ReservedDepositCredit[];
  onRefreshServerState?: () => Promise<void> | void;
}

export const DEFAULT_SCHEDULES_HN_MC = ["06:00", "06:30", "07:00", "07:30", "08:00", "08:30", "09:00", "16:00", "17:00", "18:00", "19:00"];
export const DEFAULT_SCHEDULES_MC_HN = ["11:00", "13:00", "13:30", "14:00", "14:30", "15:00", "15:30", "16:00", "16:30", "17:00", "17:30", "18:00"];

export function getOfficialSchedulesForRoute(from: string, to: string, date?: string, config?: LimousineConfig): string[] {
  const normFrom = from.toLowerCase().trim();
  const normTo = to.toLowerCase().trim();

  let baseSchedules: string[] = [];
  if (normTo.includes("mộc châu") || normTo.includes("moc chau") || normTo.includes("sơn la")) {
    baseSchedules = [...DEFAULT_SCHEDULES_HN_MC];
  } else if (normFrom.includes("mộc châu") || normFrom.includes("moc chau") || normFrom.includes("sơn la")) {
    baseSchedules = [...DEFAULT_SCHEDULES_MC_HN];
  } else {
    baseSchedules = [...DEFAULT_SCHEDULES_HN_MC];
  }

  if (date && config && config.scheduleExceptions) {
    const routeName =
      normTo.includes("mộc châu") || normTo.includes("moc chau") || normTo.includes("sơn la")
        ? "Hà Nội - Mộc Châu"
        : "Mộc Châu - Hà Nội";

    const dayExceptions = config.scheduleExceptions.filter((e) => e.date === date && e.route === routeName);
    const blockedTimes = dayExceptions.filter((e) => e.type === "blocked").map((e) => e.time);
    baseSchedules = baseSchedules.filter((time) => !blockedTimes.includes(time));
    const extraTimes = dayExceptions.filter((e) => e.type === "extra").map((e) => e.time);
    baseSchedules = Array.from(new Set([...baseSchedules, ...extraTimes])).sort();
  }

  return baseSchedules;
}

function defaultEndpointForCity(city: "Hà Nội" | "Mộc Châu", initialAddress?: string): EndpointSelection {
  if (city === "Hà Nội") {
    if (initialAddress?.trim()) {
      return {
        city: "Hà Nội",
        mode: "hanoi_door",
        address: initialAddress.trim(),
      };
    }
    return {
      city: "Hà Nội",
      mode: "hanoi_fixed",
      address: HANOI_FIXED_HUB.name,
      lat: HANOI_FIXED_HUB.lat,
      lng: HANOI_FIXED_HUB.lng,
    };
  }
  return {
    city: "Mộc Châu",
    mode: "moc_chau_center",
    address: initialAddress?.trim() || "Trung tâm Thị trấn Mộc Châu / Thị trấn Nông Trường",
    lat: 20.8439,
    lng: 104.6423,
  };
}

export default function LimousineBooking({
  onAddBooking,
  searchParams,
  onOpenPayment,
  currentUser,
  onDeductPoints,
  limousineConfig,
  coupons = [],
  reservedCredits = [],
  onRefreshServerState,
}: LimousineBookingProps) {
  const [tripType, setTripType] = useState<"one_way" | "round_trip">("one_way");

  const [fromType, setFromType] = useState<"Hà Nội" | "Mộc Châu" | "other">(
    searchParams?.from === "Mộc Châu"
      ? "Mộc Châu"
      : searchParams?.from && searchParams.from !== "Hà Nội" && searchParams.from !== "Mộc Châu"
        ? "other"
        : "Hà Nội"
  );
  const [customFrom, setCustomFrom] = useState<string>(
    searchParams?.from && searchParams.from !== "Hà Nội" && searchParams.from !== "Mộc Châu" ? searchParams.from : ""
  );

  const [toType, setToType] = useState<"Hà Nội" | "Mộc Châu" | "other">(
    searchParams?.to === "Hà Nội"
      ? "Hà Nội"
      : searchParams?.to && searchParams.to !== "Hà Nội" && searchParams.to !== "Mộc Châu"
        ? "other"
        : "Mộc Châu"
  );
  const [customTo, setCustomTo] = useState<string>(
    searchParams?.to && searchParams.to !== "Hà Nội" && searchParams.to !== "Mộc Châu" ? searchParams.to : ""
  );

  const [date, setDate] = useState(() => {
    const todayVN = getVietnamToday();
    if (searchParams?.date && searchParams.date >= todayVN) return searchParams.date;
    return todayVN;
  });

  const [returnDate, setReturnDate] = useState(() => {
    const todayVN = getVietnamToday();
    const d = new Date(`${todayVN}T12:00:00+07:00`);
    d.setDate(d.getDate() + 1);
    return d.toISOString().slice(0, 10);
  });

  const [selectedTimeFilter, setSelectedTimeFilter] = useState(
    searchParams?.time && searchParams.time !== "all" && searchParams.time !== "morning" && searchParams.time !== "afternoon"
      ? searchParams.time
      : "07:00"
  );

  const effectiveFrom = fromType === "other" ? customFrom.trim() || "Tỉnh khác" : fromType;
  const effectiveTo = toType === "other" ? customTo.trim() || "Tỉnh khác" : toType;
  const from = effectiveFrom;
  const to = effectiveTo;
  const isStandardRoute = (from === "Hà Nội" && to === "Mộc Châu") || (from === "Mộc Châu" && to === "Hà Nội");

  useEffect(() => {
    if (fromType !== "Mộc Châu" && toType !== "Mộc Châu") {
      setToType("Mộc Châu");
    }
  }, [fromType, toType]);

  // Availability from server
  const [availabilityMap, setAvailabilityMap] = useState<Record<string, TripAvailabilityItem>>({});
  const [returnAvailabilityList, setReturnAvailabilityList] = useState<TripAvailabilityItem[]>([]);

  const reloadAvailability = async () => {
    if (!isStandardRoute) return;
    try {
      const routeStr = `${from} ➔ ${to}`;
      const res = await fetchTripAvailability(date, routeStr);
      const map: Record<string, TripAvailabilityItem> = {};
      for (const t of res.trips || []) {
        map[t.departureTime] = t;
      }
      setAvailabilityMap(map);

      if (tripType === "round_trip") {
        const retRoute = `${to} ➔ ${from}`;
        const retRes = await fetchTripAvailability(returnDate >= date ? returnDate : date, retRoute);
        setReturnAvailabilityList(retRes.trips || []);
      }
    } catch {
      // keep existing map
    }
  };

  useEffect(() => {
    void reloadAvailability();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [date, from, to, tripType, returnDate, isStandardRoute]);

  const [selectedTrip, setSelectedTrip] = useState<LimousineTrip | null>(null);
  const [selectedReturnTime, setSelectedReturnTime] = useState<string>("14:00");
  const [seatCount, setSeatCount] = useState<number>(1);

  // Endpoints & Surcharges
  const [pickupEndpoint, setPickupEndpoint] = useState<EndpointSelection>(() =>
    defaultEndpointForCity(from === "Mộc Châu" ? "Mộc Châu" : "Hà Nội", searchParams?.pickup)
  );
  const [dropoffEndpoint, setDropoffEndpoint] = useState<EndpointSelection>(() =>
    defaultEndpointForCity(to === "Mộc Châu" ? "Mộc Châu" : "Hà Nội", searchParams?.dropoff)
  );
  const [pickupSurcharge, setPickupSurcharge] = useState<EndpointSurchargeResult>({
    surcharge: 0,
    needsManualSurchargeCheck: false,
    reason: "Điểm cố định / Trung tâm (0đ)",
  });
  const [dropoffSurcharge, setDropoffSurcharge] = useState<EndpointSurchargeResult>({
    surcharge: 0,
    needsManualSurchargeCheck: false,
    reason: "Trung tâm 2 thị trấn Mộc Châu (0đ)",
  });

  // Return leg endpoints when round-trip
  const [returnPickupEndpoint, setReturnPickupEndpoint] = useState<EndpointSelection>(() =>
    defaultEndpointForCity(to === "Mộc Châu" ? "Mộc Châu" : "Hà Nội")
  );
  const [returnDropoffEndpoint, setReturnDropoffEndpoint] = useState<EndpointSelection>(() =>
    defaultEndpointForCity(from === "Mộc Châu" ? "Mộc Châu" : "Hà Nội")
  );
  const [returnPickupSurcharge, setReturnPickupSurcharge] = useState<EndpointSurchargeResult>({
    surcharge: 0,
    needsManualSurchargeCheck: false,
    reason: "Trung tâm 2 thị trấn Mộc Châu (0đ)",
  });
  const [returnDropoffSurcharge, setReturnDropoffSurcharge] = useState<EndpointSurchargeResult>({
    surcharge: 0,
    needsManualSurchargeCheck: false,
    reason: "Điểm cố định Ngõ 90 Nguyễn Tuân (0đ)",
  });

  // Reset endpoints cleanly when direction flips
  useEffect(() => {
    if (from === "Hà Nội" || from === "Mộc Châu") {
      setPickupEndpoint(defaultEndpointForCity(from, searchParams?.pickup));
      setPickupSurcharge({
        surcharge: 0,
        needsManualSurchargeCheck: false,
        reason: from === "Hà Nội" ? `Đón tại ${HANOI_FIXED_HUB.shortName} (0đ)` : "Trung tâm 2 thị trấn Mộc Châu (0đ)",
      });
      setReturnDropoffEndpoint(defaultEndpointForCity(from));
      setReturnDropoffSurcharge({
        surcharge: 0,
        needsManualSurchargeCheck: false,
        reason: from === "Hà Nội" ? `Trả tại ${HANOI_FIXED_HUB.shortName} (0đ)` : "Trung tâm 2 thị trấn Mộc Châu (0đ)",
      });
    }
    if (to === "Hà Nội" || to === "Mộc Châu") {
      setDropoffEndpoint(defaultEndpointForCity(to, searchParams?.dropoff));
      setDropoffSurcharge({
        surcharge: 0,
        needsManualSurchargeCheck: false,
        reason: to === "Hà Nội" ? `Trả tại ${HANOI_FIXED_HUB.shortName} (0đ)` : "Trung tâm 2 thị trấn Mộc Châu (0đ)",
      });
      setReturnPickupEndpoint(defaultEndpointForCity(to));
      setReturnPickupSurcharge({
        surcharge: 0,
        needsManualSurchargeCheck: false,
        reason: to === "Mộc Châu" ? "Trung tâm 2 thị trấn Mộc Châu (0đ)" : `Đón tại ${HANOI_FIXED_HUB.shortName} (0đ)`,
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [from, to]);

  const handleSwapRoute = () => {
    const prevFrom = fromType;
    const prevCustomFrom = customFrom;
    setFromType(toType);
    setCustomFrom(customTo);
    setToType(prevFrom);
    setCustomTo(prevCustomFrom);
    setSelectedTimeFilter(prevFrom === "Hà Nội" ? "14:00" : "07:00");
    setSelectedTrip(null);
  };

  // Passenger states
  const [passengerName, setPassengerName] = useState("");
  const [passengerPhone, setPassengerPhone] = useState("");
  const [passengerEmail, setPassengerEmail] = useState("");
  const [notes, setNotes] = useState("");

  useEffect(() => {
    if (currentUser && currentUser.role === "customer") {
      setPassengerName((prev) => prev || currentUser.name || "");
      setPassengerPhone((prev) => prev || currentUser.phone || "");
      setPassengerEmail((prev) => prev || currentUser.email || "");
    }
  }, [currentUser]);

  // Voucher, points, reserved 6-month credit
  const [usePoints, setUsePoints] = useState(false);
  const [couponCodeInput, setCouponCodeInput] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState<any>(null);
  const [couponError, setCouponError] = useState("");
  const [selectedCreditId, setSelectedCreditId] = useState<string>("");

  const activeCredits = useMemo(() => {
    const now = Date.now();
    return (reservedCredits || []).filter(
      (c) => c.status === "active" && c.remainingAmount > 0 && Date.parse(c.expiresAt) > now
    );
  }, [reservedCredits]);

  const handleApplyCoupon = () => {
    setCouponError("");
    if (!eligibleForNextBookingReward(currentUser)) {
      setCouponError("Voucher chỉ được dùng từ lần đặt vé thứ hai, sau khi vé đầu tiên được xác nhận.");
      return;
    }
    if (!couponCodeInput.trim()) return;
    const found = coupons.find(
      (c) => c.code.toUpperCase() === couponCodeInput.trim().toUpperCase() && c.isActive !== false && c.isPublished === true
    );
    if (found) {
      const eligibility = couponDecision(found, currentUser);
      if (!eligibility.eligible) {
        setCouponError(eligibility.reason);
        setAppliedCoupon(null);
        return;
      }
      if (currentUser && currentUser.usedCoupons?.includes(found.code.toUpperCase())) {
        setCouponError("Bạn đã sử dụng mã giảm giá này rồi.");
        return;
      }
      setAppliedCoupon(found);
    } else {
      setCouponError("Mã giảm giá không hợp lệ hoặc chưa công bố!");
    }
  };

  const usablePoints = redeemablePoints(currentUser);
  const isEligibleForPointsDeduction = usablePoints >= 1 && currentUser?.role === "customer";

  const [errorMsg, setErrorMsg] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [mathA] = useState(() => Math.floor(Math.random() * 9) + 2);
  const [mathB] = useState(() => Math.floor(Math.random() * 9) + 2);
  const [spamAnswer, setSpamAnswer] = useState("");

  const [bookingClock, setBookingClock] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setBookingClock(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (date && date < getVietnamToday(bookingClock)) {
      setDate(getVietnamToday(bookingClock));
      setSelectedTrip(null);
      return;
    }
    if (selectedTrip && !isFutureDeparture(date, selectedTrip.departureTime, bookingClock)) {
      setSelectedTrip(null);
    }
  }, [date, selectedTrip, bookingClock]);

  const scheduleTimes = getOfficialSchedulesForRoute(from, to, date, limousineConfig).filter((time) =>
    isFutureDeparture(date, time, bookingClock)
  );

  const parseTimeToMinutes = (timeStr: string): number => {
    const [h, m] = timeStr.split(":").map(Number);
    return (h || 0) * 60 + (m || 0);
  };

  const targetMinutes = parseTimeToMinutes(selectedTimeFilter);
  const sortedSchedules = [...scheduleTimes].sort(
    (a, b) => Math.abs(parseTimeToMinutes(a) - targetMinutes) - Math.abs(parseTimeToMinutes(b) - targetMinutes)
  );
  const closestTime = sortedSchedules[0];

  const pricingBadge = getLimousinePricingBadge(date, limousineConfig, "standard");
  const getDynamicPrice = (targetDate = date) => resolveLimousinePrice(targetDate, limousineConfig, "standard");

  const filteredTrips: Array<LimousineTrip & { availability?: TripAvailabilityItem }> = scheduleTimes.map((time) => {
    const avail = availabilityMap[time];
    return {
      id: `trip_custom_${time.replace(":", "_")}`,
      from,
      to,
      departureTime: time,
      duration: "4.5 giờ",
      priceStandard: getDynamicPrice(date),
      priceVip: getDynamicPrice(date),
      busCompany: "QT Limousine VIP",
      facilities: ["Ghế thương gia", "Nước suối", "Cổng sạc USB", "Wifi 4G"],
      recommendationLabel: time === closestTime ? "Gần giờ chọn nhất ⭐" : "",
      availability: avail,
    };
  });

  const selectedOutboundAvail = selectedTrip ? availabilityMap[selectedTrip.departureTime] : undefined;
  const selectedReturnAvail =
    tripType === "round_trip"
      ? returnAvailabilityList.find((t) => t.departureTime === selectedReturnTime)
      : undefined;

  const maxSeatsAvailable = useMemo(() => {
    const outRem = selectedOutboundAvail ? selectedOutboundAvail.remainingSeats : 9;
    if (tripType === "round_trip" && selectedReturnAvail) {
      return Math.max(0, Math.min(outRem, selectedReturnAvail.remainingSeats));
    }
    return Math.max(0, outRem);
  }, [selectedOutboundAvail, selectedReturnAvail, tripType]);

  useEffect(() => {
    if (maxSeatsAvailable > 0 && seatCount > maxSeatsAvailable) {
      setSeatCount(maxSeatsAvailable);
    }
  }, [maxSeatsAvailable, seatCount]);

  // Price calculations
  const outboundBase = isStandardRoute ? seatCount * getDynamicPrice(date) : 0;
  const returnBase = tripType === "round_trip" && isStandardRoute ? seatCount * getDynamicPrice(returnDate) : 0;
  const combinedBase = outboundBase + returnBase;

  const couponDiscount = appliedCoupon ? Math.round((combinedBase * appliedCoupon.discountPercentage) / 100) : 0;
  const pointsDiscount =
    usePoints && isEligibleForPointsDeduction
      ? Math.min(usablePoints * POINT_VALUE_VND, Math.max(0, combinedBase - couponDiscount))
      : 0;

  const outboundTotal =
    Math.max(0, outboundBase - Math.round((couponDiscount + pointsDiscount) * (tripType === "round_trip" ? 0.5 : 1))) +
    (pickupSurcharge.surcharge || 0) +
    (dropoffSurcharge.surcharge || 0);

  const returnTotal =
    tripType === "round_trip"
      ? Math.max(0, returnBase - Math.round((couponDiscount + pointsDiscount) * 0.5)) +
        (returnPickupSurcharge.surcharge || 0) +
        (returnDropoffSurcharge.surcharge || 0)
      : 0;

  const grandTotal = outboundTotal + returnTotal;
  const rawDeposit = Math.round(outboundTotal * 0.5) + (tripType === "round_trip" ? Math.round(returnTotal * 0.5) : 0);
  const selectedCredit = activeCredits.find((c) => c.id === selectedCreditId);
  const creditApplied = selectedCredit ? Math.min(selectedCredit.remainingAmount, rawDeposit) : 0;
  const depositDueNow = Math.max(0, rawDeposit - creditApplied);

  const anyManualSurchargeCheck =
    pickupSurcharge.needsManualSurchargeCheck ||
    dropoffSurcharge.needsManualSurchargeCheck ||
    (tripType === "round_trip" && (returnPickupSurcharge.needsManualSurchargeCheck || returnDropoffSurcharge.needsManualSurchargeCheck));

  const handleTripSelect = (trip: LimousineTrip & { availability?: TripAvailabilityItem }) => {
    if (!isFutureDeparture(date, trip.departureTime)) {
      setErrorMsg(PAST_DEPARTURE_MESSAGE);
      return;
    }
    if (trip.availability && (trip.availability.remainingSeats <= 0 || trip.availability.tripStatus === "cancelled" || trip.availability.tripStatus === "departed")) {
      setErrorMsg(`Chuyến ${trip.departureTime} đã hết chỗ hoặc ngừng nhận khách. Vui lòng chọn khung giờ khác.`);
      return;
    }
    setErrorMsg("");
    setSelectedTrip(trip);
    setSeatCount(1);
    if (window.matchMedia("(max-width: 1023px)").matches) {
      window.requestAnimationFrame(() => {
        document.getElementById("active_booking_form_parent")?.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    }
  };

  const handleBookingSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    if (isSubmitting) return;

    if (!selectedTrip) {
      setErrorMsg("Vui lòng chọn khung giờ khởi hành!");
      return;
    }
    if (!isFutureDeparture(date, selectedTrip.departureTime)) {
      setErrorMsg(PAST_DEPARTURE_MESSAGE);
      setSelectedTrip(null);
      return;
    }
    if (seatCount < 1 || (isStandardRoute && maxSeatsAvailable > 0 && seatCount > maxSeatsAvailable)) {
      setErrorMsg(`Số ghế vượt quá số chỗ còn lại (${maxSeatsAvailable} chỗ).`);
      return;
    }
    if (isStandardRoute && maxSeatsAvailable <= 0) {
      setErrorMsg("Chuyến này vừa hết chỗ. Vui lòng chọn chuyến khác.");
      return;
    }
    const trimmedName = passengerName.trim();
    const trimmedPhone = passengerPhone.trim();
    if (!trimmedName) {
      setErrorMsg("Vui lòng nhập họ tên hành khách!");
      return;
    }
    if (!/^(?:\+84|84|0)[35789]\d{8}$/.test(trimmedPhone.replace(/[\s.\-()]/g, ""))) {
      setErrorMsg("Số điện thoại Việt Nam không hợp lệ (10 số).");
      return;
    }
    if (!spamAnswer.trim() || parseInt(spamAnswer.trim(), 10) !== mathA + mathB) {
      setErrorMsg(`Xác thực chống spam không chính xác (${mathA} + ${mathB} = ?).`);
      return;
    }

    setIsSubmitting(true);
    try {
      if (!isStandardRoute) {
        const customBooking: Booking = {
          id: "bk_" + Math.random().toString(36).slice(2, 11),
          type: "limousine",
          bookingDate: new Date().toISOString(),
          travelDate: date,
          passengerName: trimmedName,
          passengerPhone: trimmedPhone,
          passengerEmail: passengerEmail.trim(),
          pickupPoint: pickupEndpoint.address || from,
          dropoffPoint: dropoffEndpoint.address || to,
          totalPrice: 0,
          status: "awaiting_payment",
          seatNumbers: [`${seatCount} ghế`],
          seatCount,
          departureTime: selectedTrip.departureTime,
          routeSelection: `${from} ➔ ${to}`,
          notes,
        };
        await onAddBooking(customBooking);
        onOpenPayment(customBooking, [customBooking]);
        setSelectedTrip(null);
        setSpamAnswer("");
        return;
      }

      const res = await createServerBooking({
        tripType,
        passengerName: trimmedName,
        passengerPhone: trimmedPhone,
        passengerEmail: passengerEmail.trim(),
        notes: notes.trim(),
        couponCode: appliedCoupon?.code,
        usePoints: usePoints && isEligibleForPointsDeduction ? usablePoints : 0,
        useReservedCreditId: selectedCreditId || undefined,
        outbound: {
          travelDate: date,
          departureTime: selectedTrip.departureTime,
          routeSelection: `${from} ➔ ${to}`,
          seatCount,
          pickup: pickupEndpoint,
          dropoff: dropoffEndpoint,
          pickupSurchargeVerified: pickupSurcharge,
          dropoffSurchargeVerified: dropoffSurcharge,
        },
        returnLeg:
          tripType === "round_trip"
            ? {
                travelDate: returnDate,
                departureTime: selectedReturnTime,
                routeSelection: `${to} ➔ ${from}`,
                seatCount,
                pickup: returnPickupEndpoint,
                dropoff: returnDropoffEndpoint,
                pickupSurchargeVerified: returnPickupSurcharge,
                dropoffSurchargeVerified: returnDropoffSurcharge,
              }
            : undefined,
      });

      const created = res.bookings || [];
      for (const bk of created) {
        rememberDeviceBooking(bk);
        await onAddBooking(bk).catch(() => undefined);
      }

      const deductedTotal = created.reduce((s, b) => s + Number(b.pointsDeducted || 0), 0);
      if (deductedTotal > 0) onDeductPoints(deductedTotal);

      await reloadAvailability();
      if (onRefreshServerState) await onRefreshServerState();

      if (created.length > 0) {
        onOpenPayment(created[0], created);
      }
      setSelectedTrip(null);
      setSeatCount(1);
      setUsePoints(false);
      setSpamAnswer("");
    } catch (err: any) {
      setErrorMsg(err?.message || "Không thể đặt vé lúc này. Vui lòng thử lại.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-8" id="limousine_booking_section">
      <div className="text-center max-w-2xl mx-auto mb-7">
        <h2 className="text-2xl sm:text-3xl font-extrabold text-[#1b4332] dark:text-emerald-300 tracking-tight">
          Đặt Vé Xe QT Limousine VIP
        </h2>
        <p className="text-stone-500 dark:text-stone-400 mt-1.5 text-sm">
          Tuyến {from} <span className="text-emerald-600 font-bold">⇌</span> {to} · Giữ chỗ tự động 10 phút · Sinh mã vé ngay
        </p>
      </div>

      {/* Trip Search & Direction Bar */}
      <div className="bg-stone-50 dark:bg-stone-900 border border-stone-200 dark:border-stone-700 p-4 sm:p-5 rounded-2xl shadow-xs mb-7 space-y-4">
        {/* One-way vs Round-trip Switcher */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex p-1 rounded-xl bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700">
            <button
              type="button"
              onClick={() => setTripType("one_way")}
              className={`min-h-[40px] px-4 py-1.5 rounded-lg text-xs font-extrabold transition-all ${
                tripType === "one_way"
                  ? "bg-[#1b4332] text-white shadow-xs"
                  : "text-stone-600 dark:text-stone-300"
              }`}
            >
              Một chiều
            </button>
            <button
              type="button"
              onClick={() => setTripType("round_trip")}
              className={`min-h-[40px] px-4 py-1.5 rounded-lg text-xs font-extrabold flex items-center gap-1.5 transition-all ${
                tripType === "round_trip"
                  ? "bg-[#1b4332] text-white shadow-xs"
                  : "text-stone-600 dark:text-stone-300"
              }`}
            >
              <Repeat className="w-3.5 h-3.5" /> Khứ hồi (2 vé độc lập)
            </button>
          </div>

          {isStandardRoute && (
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-extrabold border ${
                pricingBadge.isPeak
                  ? "bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-200 border-amber-200 dark:border-amber-800"
                  : "bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-200 border-emerald-200 dark:border-emerald-800"
              }`}
            >
              <CalendarCheck className="w-3.5 h-3.5 shrink-0" />
              <span>{pricingBadge.label}</span>
              <span className="opacity-75 font-semibold">· {pricingBadge.shortTag}</span>
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
          <div className="md:col-span-3 space-y-1">
            <label className="text-[10px] font-bold text-stone-500 dark:text-stone-400 uppercase block">Điểm xuất phát</label>
            <select
              value={fromType}
              onChange={(e) => {
                const val = e.target.value as "Hà Nội" | "Mộc Châu" | "other";
                setFromType(val);
                setToType(val !== "Mộc Châu" ? "Mộc Châu" : "Hà Nội");
                setSelectedTrip(null);
              }}
              className="w-full min-h-[44px] px-3 py-2 bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl text-xs font-bold text-[#1b4332] dark:text-stone-100"
            >
              <option value="Hà Nội">Hà Nội</option>
              <option value="Mộc Châu">Mộc Châu (Sơn La)</option>
              <option value="other">Tỉnh khác (tự nhập)</option>
            </select>
            {fromType === "other" && (
              <input
                type="text"
                value={customFrom}
                onChange={(e) => setCustomFrom(e.target.value)}
                placeholder="Nhập tỉnh/thành..."
                className="w-full mt-1 p-2 bg-white dark:bg-stone-800 border border-emerald-300 rounded-xl text-xs font-bold"
              />
            )}
          </div>

          <div className="md:col-span-1 flex justify-center">
            <button
              type="button"
              onClick={handleSwapRoute}
              className="min-h-[44px] min-w-[44px] p-2.5 bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 text-[#1b4332] dark:text-emerald-300 rounded-xl border border-emerald-200 dark:border-emerald-800 flex items-center justify-center"
              title="Đảo chiều tuyến đường"
            >
              <ArrowLeftRight className="w-5 h-5" />
            </button>
          </div>

          <div className="md:col-span-3 space-y-1">
            <label className="text-[10px] font-bold text-stone-500 dark:text-stone-400 uppercase block">Điểm đến</label>
            <select
              value={toType}
              onChange={(e) => {
                setToType(e.target.value as "Hà Nội" | "Mộc Châu" | "other");
                setSelectedTrip(null);
              }}
              className="w-full min-h-[44px] px-3 py-2 bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl text-xs font-bold text-[#1b4332] dark:text-stone-100"
            >
              {fromType === "Mộc Châu" ? (
                <>
                  <option value="Hà Nội">Hà Nội</option>
                  <option value="other">Tỉnh khác (tự nhập)</option>
                </>
              ) : (
                <option value="Mộc Châu">Mộc Châu (Sơn La)</option>
              )}
            </select>
            {toType === "other" && (
              <input
                type="text"
                value={customTo}
                onChange={(e) => setCustomTo(e.target.value)}
                placeholder="Nhập tỉnh/thành..."
                className="w-full mt-1 p-2 bg-white dark:bg-stone-800 border border-emerald-300 rounded-xl text-xs font-bold"
              />
            )}
          </div>

          <div className="md:col-span-3 space-y-1">
            <label className="text-[10px] font-bold text-stone-500 dark:text-stone-400 uppercase block">Ngày đi</label>
            <input
              type="date"
              value={date}
              min={getVietnamToday()}
              onChange={(e) => {
                setDate(e.target.value);
                if (returnDate < e.target.value) setReturnDate(e.target.value);
                setSelectedTrip(null);
              }}
              className="w-full min-h-[44px] px-3 py-2 bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl text-xs font-bold text-[#1b4332] dark:text-stone-100"
            />
          </div>

          <div className="md:col-span-2 space-y-1">
            <label className="text-[10px] font-bold text-stone-500 dark:text-stone-400 uppercase block">Giờ mong muốn</label>
            <input
              type="time"
              value={selectedTimeFilter}
              min={date === getVietnamToday(bookingClock) ? getVietnamNextDepartureTime(bookingClock) || "23:59" : undefined}
              onChange={(e) => setSelectedTimeFilter(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl text-xs font-bold text-[#1b4332] dark:text-stone-100"
            />
          </div>
        </div>

        {tripType === "round_trip" && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 border-t border-stone-200 dark:border-stone-700">
            <div className="space-y-1">
              <label className="text-[10px] font-bold text-emerald-700 dark:text-emerald-300 uppercase block">
                Ngày về ({to} ➔ {from})
              </label>
              <input
                type="date"
                value={returnDate}
                min={date}
                onChange={(e) => setReturnDate(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 bg-white dark:bg-stone-800 border border-emerald-300 dark:border-emerald-700 rounded-xl text-xs font-bold text-[#1b4332] dark:text-stone-100"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[10px] font-bold text-emerald-700 dark:text-emerald-300 uppercase block">
                Giờ chuyến về (còn chỗ thực tế)
              </label>
              <select
                value={selectedReturnTime}
                onChange={(e) => setSelectedReturnTime(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 bg-white dark:bg-stone-800 border border-emerald-300 dark:border-emerald-700 rounded-xl text-xs font-bold text-[#1b4332] dark:text-stone-100"
              >
                {(returnAvailabilityList.length > 0
                  ? returnAvailabilityList
                  : getOfficialSchedulesForRoute(to, from, returnDate, limousineConfig).map((t) => ({
                      departureTime: t,
                      remainingSeats: 9,
                      capacity: 9,
                    }))
                ).map((item) => (
                  <option key={item.departureTime} value={item.departureTime} disabled={item.remainingSeats <= 0}>
                    {item.departureTime} — Còn {item.remainingSeats}/{item.capacity} chỗ
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}
      </div>

      {/* Main Two-Column Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Step 1: Select Trip */}
        <div className="lg:col-span-5 space-y-3">
          <h3 className="text-sm font-extrabold text-stone-800 dark:text-stone-100 uppercase tracking-wider">
            BƯỚC 1: CHỌN CHUYẾN XE ({filteredTrips.length} chuyến)
          </h3>

          {filteredTrips.length === 0 && (
            <p className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs font-semibold text-amber-900">
              Không còn chuyến xe chưa khởi hành trong ngày đã chọn. Vui lòng chọn ngày khác.
            </p>
          )}

          <div className="space-y-3 max-h-[760px] overflow-y-auto pr-1">
            {filteredTrips.map((trip) => {
              const isChosen = selectedTrip?.id === trip.id;
              const avail = trip.availability;
              const rem = avail?.remainingSeats ?? 9;
              const cap = avail?.capacity ?? 9;
              const soldOut = rem <= 0 || avail?.tripStatus === "cancelled" || avail?.tripStatus === "departed";

              return (
                <button
                  key={trip.id}
                  type="button"
                  disabled={soldOut}
                  onClick={() => handleTripSelect(trip)}
                  className={`w-full p-4 rounded-2xl border-2 transition-all text-left relative ${
                    soldOut
                      ? "border-stone-200 dark:border-stone-800 bg-stone-100 dark:bg-stone-900/40 opacity-60 cursor-not-allowed"
                      : isChosen
                        ? "border-emerald-600 bg-emerald-50/60 dark:bg-emerald-950/40 shadow-md"
                        : "border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 hover:border-emerald-400"
                  }`}
                >
                  {isChosen && (
                    <span className="absolute top-0 right-0 bg-emerald-600 text-white text-[10px] font-bold px-2.5 py-1 rounded-bl-xl rounded-tr-xl flex items-center gap-1">
                      <Check className="w-3 h-3" /> Đã chọn
                    </span>
                  )}

                  <div className="flex justify-between items-start gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xl font-black font-mono text-[#1b4332] dark:text-emerald-300">
                          {trip.departureTime}
                        </span>
                        {trip.recommendationLabel && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-900">
                            {trip.recommendationLabel}
                          </span>
                        )}
                      </div>
                      <div className="text-xs font-semibold text-stone-600 dark:text-stone-300 mt-0.5">
                        {trip.from} ➔ {trip.to}
                      </div>
                    </div>

                    <div className="text-right">
                      <div className="text-sm font-black text-amber-600 dark:text-amber-300 font-mono">
                        {isStandardRoute ? `${trip.priceStandard.toLocaleString("vi-VN")}đ/ghế` : "Báo giá"}
                      </div>
                      <div
                        className={`text-[11px] font-extrabold mt-0.5 ${
                          soldOut
                            ? "text-rose-600"
                            : rem <= 3
                              ? "text-amber-600 dark:text-amber-300"
                              : "text-emerald-700 dark:text-emerald-400"
                        }`}
                      >
                        {soldOut ? "Hết chỗ" : `Còn ${rem}/${cap} chỗ`}
                      </div>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Step 2: Seat Quantity, Locations, Surcharge, Checkout */}
        <div className="lg:col-span-7">
          <AnimatePresence mode="wait">
            {!selectedTrip ? (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="bg-stone-50 dark:bg-stone-900 border border-dashed border-stone-300 dark:border-stone-700 rounded-3xl p-10 text-center text-stone-400 min-h-[380px] flex flex-col justify-center"
                id="seat_select_placeholder"
              >
                <Armchair className="w-12 h-12 mx-auto stroke-1 text-stone-300 mb-2.5" />
                <h4 className="text-[#1b4332] dark:text-emerald-300 font-extrabold text-base">
                  CHỌN CHUYẾN XE ĐỂ ĐẶT CHỖ
                </h4>
                <p className="text-xs mt-1.5 max-w-sm mx-auto">
                  Chọn một khung giờ ở cột bên trái để kiểm tra số chỗ trống thực tế, chọn điểm đón/trả và xem bảng giá + phụ phí minh bạch.
                </p>
              </motion.div>
            ) : (
              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 p-4 sm:p-6 rounded-3xl shadow-md space-y-5"
                id="active_booking_form_parent"
              >
                <div className="bg-gradient-to-r from-emerald-900 to-[#1b4332] text-white p-4 rounded-2xl flex justify-between items-center">
                  <div>
                    <span className="text-[10px] font-bold text-emerald-300 uppercase">
                      Chiều đi · {date}
                    </span>
                    <h4 className="font-extrabold text-base">
                      Chuyến {selectedTrip.departureTime} ({selectedTrip.from} ➔ {selectedTrip.to})
                    </h4>
                    <span className="text-[11px] opacity-90">
                      Còn {maxSeatsAvailable} chỗ có thể đặt
                      {tripType === "round_trip" ? ` · Chiều về ${returnDate} (${selectedReturnTime})` : ""}
                    </span>
                  </div>
                  <div className="text-right font-mono">
                    <span className="text-[10px] block opacity-75">Giá niêm yết</span>
                    <span className="text-sm font-black text-amber-300">
                      {selectedTrip.priceStandard.toLocaleString("vi-VN")}đ
                    </span>
                  </div>
                </div>

                {/* Seat Quantity Selector (bounded by actual remaining capacity) */}
                <div className="bg-stone-50 dark:bg-stone-800/60 p-4 rounded-2xl border border-stone-200 dark:border-stone-700">
                  <label className="text-xs font-extrabold text-stone-800 dark:text-stone-100 uppercase block mb-2.5">
                    Chọn số lượng ghế (không chọn số ghế cụ thể):
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {Array.from({ length: Math.max(1, maxSeatsAvailable) }, (_, idx) => idx + 1).map((num) => (
                      <button
                        key={num}
                        type="button"
                        onClick={() => setSeatCount(num)}
                        className={`min-h-[44px] min-w-[44px] px-3 rounded-xl font-mono font-bold text-xs transition-all ${
                          seatCount === num
                            ? "bg-[#1b4332] text-white shadow-md"
                            : "bg-white dark:bg-stone-800 text-stone-700 dark:text-stone-200 border border-stone-200 dark:border-stone-700"
                        }`}
                      >
                        {num}
                      </button>
                    ))}
                  </div>
                </div>

                <form onSubmit={handleBookingSubmit} className="space-y-4">
                  {/* Passenger Info */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-xs font-bold text-stone-700 dark:text-stone-200 block">
                        Họ và tên hành khách *
                      </label>
                      <div className="relative">
                        <User className="absolute left-3 top-3.5 w-4 h-4 text-stone-400" />
                        <input
                          type="text"
                          required
                          value={passengerName}
                          onChange={(e) => setPassengerName(e.target.value)}
                          placeholder="Nguyễn Văn A"
                          className="w-full min-h-[44px] pl-9 pr-3 py-2 border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 rounded-xl text-sm font-semibold"
                        />
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label className="text-xs font-bold text-stone-700 dark:text-stone-200 block">
                        Số điện thoại (Zalo) *
                      </label>
                      <div className="relative">
                        <Phone className="absolute left-3 top-3.5 w-4 h-4 text-stone-400" />
                        <input
                          type="tel"
                          required
                          value={passengerPhone}
                          onChange={(e) => setPassengerPhone(e.target.value)}
                          placeholder="09xxxxxxxx"
                          className="w-full min-h-[44px] pl-9 pr-3 py-2 border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 rounded-xl text-sm font-mono font-semibold"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-bold text-stone-700 dark:text-stone-200 block">
                      Email nhận thông tin vé (không bắt buộc)
                    </label>
                    <div className="relative">
                      <Mail className="absolute left-3 top-3.5 w-4 h-4 text-stone-400" />
                      <input
                        type="email"
                        value={passengerEmail}
                        onChange={(e) => setPassengerEmail(e.target.value)}
                        placeholder="ten@example.com"
                        className="w-full min-h-[44px] pl-9 pr-3 py-2 border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 rounded-xl text-sm"
                      />
                    </div>
                  </div>

                  {/* Outbound Location Pin Pickers */}
                  {isStandardRoute && (
                    <div className="space-y-3">
                      <LocationPinPicker
                        label={tripType === "round_trip" ? "Điểm đón chiều đi" : "Điểm đón"}
                        city={from as "Hà Nội" | "Mộc Châu"}
                        seatCount={seatCount}
                        value={pickupEndpoint}
                        surchargeResult={pickupSurcharge}
                        mocChauZones={limousineConfig.mocChauZones || DEFAULT_MOC_CHAU_ZONES}
                        onChange={(ep, sur) => {
                          setPickupEndpoint(ep);
                          setPickupSurcharge(sur);
                        }}
                      />

                      <LocationPinPicker
                        label={tripType === "round_trip" ? "Điểm trả chiều đi" : "Điểm trả"}
                        city={to as "Hà Nội" | "Mộc Châu"}
                        seatCount={seatCount}
                        value={dropoffEndpoint}
                        surchargeResult={dropoffSurcharge}
                        mocChauZones={limousineConfig.mocChauZones || DEFAULT_MOC_CHAU_ZONES}
                        onChange={(ep, sur) => {
                          setDropoffEndpoint(ep);
                          setDropoffSurcharge(sur);
                        }}
                      />

                      {tripType === "round_trip" && (
                        <div className="pt-2 border-t border-dashed border-stone-300 dark:border-stone-700 space-y-3">
                          <div className="text-xs font-extrabold text-emerald-700 dark:text-emerald-300 uppercase">
                            Điểm đón & trả chiều về ({returnDate} · {selectedReturnTime})
                          </div>
                          <LocationPinPicker
                            label="Điểm đón chiều về"
                            city={to as "Hà Nội" | "Mộc Châu"}
                            seatCount={seatCount}
                            value={returnPickupEndpoint}
                            surchargeResult={returnPickupSurcharge}
                            mocChauZones={limousineConfig.mocChauZones || DEFAULT_MOC_CHAU_ZONES}
                            onChange={(ep, sur) => {
                              setReturnPickupEndpoint(ep);
                              setReturnPickupSurcharge(sur);
                            }}
                          />
                          <LocationPinPicker
                            label="Điểm trả chiều về"
                            city={from as "Hà Nội" | "Mộc Châu"}
                            seatCount={seatCount}
                            value={returnDropoffEndpoint}
                            surchargeResult={returnDropoffSurcharge}
                            mocChauZones={limousineConfig.mocChauZones || DEFAULT_MOC_CHAU_ZONES}
                            onChange={(ep, sur) => {
                              setReturnDropoffEndpoint(ep);
                              setReturnDropoffSurcharge(sur);
                            }}
                          />
                        </div>
                      )}
                    </div>
                  )}

                  {/* Reserved 6-month deposit credit if customer has active credit */}
                  {activeCredits.length > 0 && (
                    <div className="p-3.5 rounded-xl border border-sky-200 dark:border-sky-800 bg-sky-50/70 dark:bg-sky-950/40 space-y-2">
                      <div className="text-xs font-extrabold text-sky-900 dark:text-sky-200">
                        Bạn đang có tiền cọc bảo lưu 6 tháng:
                      </div>
                      <select
                        value={selectedCreditId}
                        onChange={(e) => setSelectedCreditId(e.target.value)}
                        className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-sky-300 dark:border-sky-700 bg-white dark:bg-stone-800 text-xs font-bold"
                      >
                        <option value="">Không dùng tiền bảo lưu ở đơn này</option>
                        {activeCredits.map((c) => (
                          <option key={c.id} value={c.id}>
                            Dùng bảo lưu {c.remainingAmount.toLocaleString("vi-VN")}đ (từ vé {c.sourceTicketCode} · HSD {c.expiresAt.slice(0, 10)})
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  {/* Coupon & Points */}
                  <div className="bg-emerald-50/60 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 p-3.5 rounded-xl space-y-2">
                    <label className="text-xs font-extrabold text-[#1b4332] dark:text-emerald-300 block">
                      Mã khuyến mãi / Voucher (nếu đủ điều kiện)
                    </label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={couponCodeInput}
                        onChange={(e) => setCouponCodeInput(e.target.value)}
                        disabled={!!appliedCoupon}
                        placeholder="Nhập mã voucher..."
                        className="flex-1 min-h-[44px] px-3 py-2 text-xs font-bold border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 rounded-lg uppercase"
                      />
                      {!appliedCoupon ? (
                        <button
                          type="button"
                          onClick={handleApplyCoupon}
                          className="min-h-[44px] px-4 py-2 text-xs font-bold bg-[#1b4332] text-white rounded-lg"
                        >
                          Áp dụng
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setAppliedCoupon(null);
                            setCouponCodeInput("");
                            setCouponError("");
                          }}
                          className="min-h-[44px] px-4 py-2 text-xs font-bold bg-amber-100 text-amber-800 rounded-lg"
                        >
                          Hủy mã
                        </button>
                      )}
                    </div>
                    {couponError && <p className="text-[11px] text-rose-600 font-semibold">{couponError}</p>}
                    {appliedCoupon && (
                      <p className="text-[11px] text-emerald-700 dark:text-emerald-300 font-bold">
                        Đã áp dụng {appliedCoupon.code}: Giảm {appliedCoupon.discountPercentage}% giá vé
                      </p>
                    )}
                  </div>

                  {isEligibleForPointsDeduction && (
                    <label className="flex items-center gap-2 p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs font-bold text-amber-900 dark:text-amber-200 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={usePoints}
                        onChange={(e) => setUsePoints(e.target.checked)}
                        className="w-4 h-4"
                      />
                      <span>Dùng {usablePoints} điểm VIP (-{(usablePoints * POINT_VALUE_VND).toLocaleString("vi-VN")}đ)</span>
                    </label>
                  )}

                  {/* Price & 50% Deposit Summary */}
                  {isStandardRoute && (
                    <div className="rounded-2xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800/70 p-4 space-y-2 text-xs">
                      <div className="flex justify-between">
                        <span className="text-stone-600 dark:text-stone-300">
                          Giá vé gốc ({seatCount} ghế{tripType === "round_trip" ? " × 2 chiều" : ""}):
                        </span>
                        <span className="font-mono font-bold">{combinedBase.toLocaleString("vi-VN")}đ</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-stone-600 dark:text-stone-300">Tổng phụ phí đón/trả đã xác định:</span>
                        <span className="font-mono font-bold">
                          {(
                            (pickupSurcharge.surcharge || 0) +
                            (dropoffSurcharge.surcharge || 0) +
                            (tripType === "round_trip"
                              ? (returnPickupSurcharge.surcharge || 0) + (returnDropoffSurcharge.surcharge || 0)
                              : 0)
                          ).toLocaleString("vi-VN")}
                          đ
                        </span>
                      </div>
                      {couponDiscount + pointsDiscount > 0 && (
                        <div className="flex justify-between text-emerald-700 dark:text-emerald-300 font-bold">
                          <span>Giảm giá / Điểm thưởng:</span>
                          <span className="font-mono">-{(couponDiscount + pointsDiscount).toLocaleString("vi-VN")}đ</span>
                        </div>
                      )}
                      {anyManualSurchargeCheck && (
                        <div className="p-2 rounded-lg bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200 text-[11px] flex items-start gap-1.5">
                          <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-600" />
                          <span>Một điểm đón/trả cần Admin kiểm tra phụ phí thực tế (tạm tính 0đ).</span>
                        </div>
                      )}
                      <div className="pt-2 border-t border-stone-200 dark:border-stone-700 flex justify-between font-extrabold text-sm">
                        <span>Tổng thanh toán:</span>
                        <span className="font-mono text-[#1b4332] dark:text-emerald-300">
                          {grandTotal.toLocaleString("vi-VN")}đ
                        </span>
                      </div>
                      <div className="flex justify-between font-black text-amber-700 dark:text-amber-300">
                        <span>Tiền cọc 50% cần chuyển ngay:</span>
                        <span className="font-mono">{depositDueNow.toLocaleString("vi-VN")}đ</span>
                      </div>
                      {creditApplied > 0 && (
                        <div className="flex justify-between text-[11px] text-sky-700 dark:text-sky-300 font-bold">
                          <span>Đã trừ tiền bảo lưu 6 tháng:</span>
                          <span className="font-mono">-{creditApplied.toLocaleString("vi-VN")}đ</span>
                        </div>
                      )}
                      <div className="flex justify-between text-[11px] text-stone-500 dark:text-stone-400">
                        <span>Còn lại thanh toán khi lên xe:</span>
                        <span className="font-mono">{Math.max(0, grandTotal - rawDeposit).toLocaleString("vi-VN")}đ</span>
                      </div>
                    </div>
                  )}

                  {/* Boarding reminder & notes */}
                  <div className="space-y-2">
                    <div className="flex items-center gap-2 text-[11px] font-bold text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 px-3 py-2 rounded-xl">
                      <Clock className="w-4 h-4 shrink-0" />
                      <span>Lưu ý: Quý khách vui lòng có mặt trước giờ xe chạy 30 phút.</span>
                    </div>
                    <input
                      type="text"
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Ghi chú hành lý, trẻ em, yêu cầu thêm..."
                      className="w-full min-h-[44px] px-3 py-2 text-xs border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 rounded-xl"
                    />
                  </div>

                  {/* Anti-spam check */}
                  <div className="bg-stone-50 dark:bg-stone-800/60 border border-stone-200 dark:border-stone-700 p-3 rounded-xl space-y-1.5">
                    <label className="text-xs font-bold text-stone-700 dark:text-stone-200 block">
                      Xác thực nhanh: <span className="font-mono font-extrabold text-[#1b4332] dark:text-emerald-300">{mathA} + {mathB} = ?</span>
                    </label>
                    <input
                      type="number"
                      required
                      value={spamAnswer}
                      onChange={(e) => setSpamAnswer(e.target.value)}
                      placeholder="Nhập kết quả..."
                      className="w-full min-h-[44px] px-3 py-2 text-xs font-bold border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 rounded-lg"
                    />
                  </div>

                  {errorMsg && (
                    <div className="p-3 bg-rose-50 dark:bg-rose-950 text-rose-700 dark:text-rose-200 border border-rose-200 dark:border-rose-800 rounded-xl text-xs font-semibold">
                      {errorMsg}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="w-full min-h-[52px] py-3.5 bg-gradient-to-r from-emerald-600 to-[#1b4332] text-white rounded-2xl font-extrabold text-sm uppercase tracking-wider shadow-lg flex items-center justify-center gap-2 disabled:opacity-70"
                  >
                    {isSubmitting ? (
                      <>
                        <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                        <span>Đang giữ chỗ & tạo mã vé...</span>
                      </>
                    ) : (
                      <>
                        <ShieldCheck className="w-4 h-4 text-amber-300" />
                        <span>
                          Xác Nhận Giữ Chỗ ({seatCount} ghế{tripType === "round_trip" ? " khứ hồi" : ""})
                        </span>
                      </>
                    )}
                  </button>
                </form>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
