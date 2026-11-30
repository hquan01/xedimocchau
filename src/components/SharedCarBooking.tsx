import {getVietnamToday, getVietnamNextDepartureTime, isFutureDeparture, PAST_DEPARTURE_MESSAGE} from "../lib/bookingTime";
import React, { useState, useEffect, useMemo } from "react";
import {eligibleForNextBookingReward, redeemablePoints, POINT_VALUE_VND} from "../lib/loyalty";
import {couponDecision} from "../lib/couponEligibility";
import { Seat, SharedCarConfig, LocationPoint } from "../types";
import { getSharedCarPricingBadge, resolveSharedCarPrice } from "../lib/pricing";
import { Users, User, Phone, Mail, MapPin, Armchair, ChevronRight, Check, Compass, Info, ShieldCheck, Award, Tag, ArrowLeftRight, CalendarCheck } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";

interface SharedCarBookingProps {
  onAddBooking: (booking: any) => Promise<void>;
  searchParams: { from: string; to: string; date: string; time?: string } | null;
  onOpenPayment: (booking: any) => void;
  bookings: any[];
  currentUser: any | null;
  onDeductPoints: (deducted: number) => void;
  blockedSeats?: any[];
  sharedCarConfig: SharedCarConfig;
  coupons?: any[];
  locations?: LocationPoint[];
}

// Initial 6 passenger seats template for a 7-seat SUV (Innova, Fortuner style where driver sits front left)
const INITIAL_SEATS_SHARED: Seat[] = [
  { id: "s1", number: "A1", type: "front", price: 350000, isBooked: false }, // Front passenger
  { id: "s2", number: "B1", type: "vip_massage", price: 350000, isBooked: false }, // Row 2 Left
  { id: "s3", number: "B2", type: "vip_massage", price: 350000, isBooked: false }, // Row 2 Middle
  { id: "s4", number: "B3", type: "vip_massage", price: 350000, isBooked: false }, // Row 2 Right
  { id: "s5", number: "C1", type: "standard", price: 350000, isBooked: false }, // Row 3 Left
  { id: "s6", number: "C2", type: "standard", price: 350000, isBooked: false }, // Row 3 Right
];

export function getSharedCarSchedules(): string[] {
  return [
    "05:00", "06:00", "07:00", "08:00", "09:00", "10:00",
    "11:00", "12:00", "13:00", "14:00", "15:00", "16:00",
    "17:00", "18:00", "19:00", "20:00", "21:00", "22:00"
  ];
}

const provinceOptions = (
  <>
    <optgroup label="Cao nguyên Xanh">
      <option value="Mộc Châu">Mộc Châu (Sơn La)</option>
    </optgroup>
    <optgroup label="Hành lang Đồng bằng sông Hồng">
      <option value="Hà Nội">Hà Nội</option>
      <option value="Bắc Ninh">Bắc Ninh</option>
      <option value="Hưng Yên">Hưng Yên</option>
      <option value="Hải Phòng">Hải Phòng</option>
      <option value="Quảng Ninh">Quảng Ninh</option>
      <option value="Hải Dương">Hải Dương</option>
      <option value="Thái Bình">Thái Bình</option>
      <option value="Nam Định">Nam Định</option>
      <option value="Ninh Bình">Ninh Bình</option>
      <option value="Hà Nam">Hà Nam</option>
    </optgroup>
    <optgroup label="Trung du & Tây - Đông Bắc Bộ">
      <option value="Hòa Bình">Hòa Bình</option>
      <option value="Sơn La">Sơn La (Các huyện khác)</option>
      <option value="Vĩnh Phúc">Vĩnh Phúc</option>
      <option value="Phú Thọ">Phú Thọ</option>
      <option value="Bắc Giang">Bắc Giang</option>
      <option value="Thái Nguyên">Thái Nguyên</option>
      <option value="Lạng Sơn">Lạng Sơn</option>
      <option value="Yên Bái">Yên Bái</option>
      <option value="Lào Cai">Lào Cai (Sapa)</option>
      <option value="Hà Giang">Hà Giang</option>
      <option value="Tuyên Quang">Tuyên Quang</option>
      <option value="Cao Bằng">Cao Bằng</option>
    </optgroup>
  </>
);

export default function SharedCarBooking({
  onAddBooking,
  searchParams,
  onOpenPayment,
  bookings,
  currentUser,
  onDeductPoints,
  blockedSeats = [],
  sharedCarConfig,
  coupons = [],
  locations = []
}: SharedCarBookingProps) {
  // Query parameters
  const [from, setFrom] = useState(searchParams?.from || "Hà Nội");
  const [to, setTo] = useState(searchParams?.to || "Mộc Châu");
  const [date, setDate] = useState(() => {
    const todayVN = getVietnamToday();
    if (searchParams?.date && searchParams.date >= todayVN) {
      return searchParams.date;
    }
    return todayVN;
  });
  const [selectedTimeFilter, setSelectedTimeFilter] = useState(
    searchParams?.time && searchParams.time !== "all" && searchParams.time !== "morning" && searchParams.time !== "afternoon"
      ? searchParams.time
      : "08:00"
  );

  // Derive dynamic location lists for defaults based on route
  const finalPickupPoints = useMemo(() => {
    const safeLocations = Array.isArray(locations) ? locations : [];
    const currentPickups = safeLocations.filter(l => (l.city === from || (!l.city && from === "Hà Nội")) && l.type === "pickup" && (l.serviceType === "shared" || l.serviceType === "both" || !l.serviceType)).map(l => l.name);
    return currentPickups.length > 0 ? currentPickups : [`Đón tận nhà tại ${from}`];
  }, [from, locations]);

  const finalDropoffPoints = useMemo(() => {
    const safeLocations = Array.isArray(locations) ? locations : [];
    const currentDropoffs = safeLocations.filter(l => (l.city === to || (!l.city && to === "Hà Nội")) && l.type === "dropoff" && (l.serviceType === "shared" || l.serviceType === "both" || !l.serviceType)).map(l => l.name);
    return currentDropoffs.length > 0 ? currentDropoffs : [`Trả tận nhà tại ${to}`];
  }, [to, locations]);

  const pricingBadge = getSharedCarPricingBadge(date, sharedCarConfig);
  const currentPrice = resolveSharedCarPrice(date, sharedCarConfig);

  const getFreshSeats = (): Seat[] => [
    { id: "s1", number: "A1", type: "front", price: currentPrice, isBooked: false },
    { id: "s2", number: "B1", type: "vip_massage", price: currentPrice, isBooked: false },
    { id: "s3", number: "B2", type: "vip_massage", price: currentPrice, isBooked: false },
    { id: "s4", number: "B3", type: "vip_massage", price: currentPrice, isBooked: false },
    { id: "s5", number: "C1", type: "standard", price: currentPrice, isBooked: false },
    { id: "s6", number: "C2", type: "standard", price: currentPrice, isBooked: false },
  ];

  // Selection states
  const [selectedTrip, setSelectedTrip] = useState<any | null>(null);
  useEffect(() => {
    if (!selectedTrip || !window.matchMedia('(max-width: 1023px)').matches) return;
    const frame = window.requestAnimationFrame(() => {
      const form = document.getElementById('active_booking_form_parent');
      if (!form) return;
      const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      form.scrollIntoView({ behavior: reduceMotion ? 'instant' : 'smooth', block: 'start' });
      form.focus({ preventScroll: true });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [selectedTrip?.id]);
  const [seatCount, setSeatCount] = useState<number>(1);
  
  // Passenger states
  const [passengerName, setPassengerName] = useState("");
  const [passengerPhone, setPassengerPhone] = useState("");
  const [passengerEmail, setPassengerEmail] = useState("");
  const [pickupPoint, setPickupPoint] = useState("");
  const [dropoffPoint, setDropoffPoint] = useState("");
  const [customDetailAddress, setCustomDetailAddress] = useState("");

  // Point deduction state for customers
  const [usePoints, setUsePoints] = useState(false);

  // Coupon state
  const [couponCodeInput, setCouponCodeInput] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState<any>(null);
  const [couponError, setCouponError] = useState("");

  const handleApplyCoupon = () => {
    setCouponError("");
    if (!eligibleForNextBookingReward(currentUser)) {
      setCouponError("Voucher chỉ được dùng từ lần đặt vé thứ hai, sau khi vé đầu tiên được xác nhận.");
      return;
    }
    if (!couponCodeInput.trim()) return;
    
    // Find published coupon
    const found = coupons?.find(c => c.code.toUpperCase() === couponCodeInput.trim().toUpperCase() && c.isActive !== false && c.isPublished === true);
    
    if (found) {
      const eligibility=couponDecision(found,currentUser);
      if(!eligibility.eligible){setCouponError(eligibility.reason);setAppliedCoupon(null);return;}

       // Check if this coupon is already used by currentUser
       if (currentUser && currentUser.usedCoupons?.includes(found.code.toUpperCase())) {
          setCouponError("Bạn đã sử dụng mã giảm giá này rồi.");
          return;
       }
       setAppliedCoupon(found);
    } else {
       setCouponError("Mã giảm giá không hợp lệ hoặc chưa công bố!");
    }
  };

  const userBookingsCount = (bookings || []).filter((b: any) => 
    b.status !== "cancelled" && (
      (currentUser && b.userId === currentUser.id) || 
      (currentUser?.phone && b.passengerPhone === currentUser.phone)
    )
  ).length;
  
  const usablePoints = redeemablePoints(currentUser);
  const isEligibleForPointsDeduction = usablePoints >= 1 && currentUser?.role === "customer";

  // Form notifications and challenge elements
  const [errorMsg, setErrorMsg] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [mathA] = useState(() => Math.floor(Math.random() * 9) + 2);
  const [mathB] = useState(() => Math.floor(Math.random() * 9) + 2);
  const [spamAnswer, setSpamAnswer] = useState("");

  // Sync search parameters from Hero
  useEffect(() => {
    if (searchParams) {
      if (searchParams.from) setFrom(searchParams.from);
      if (searchParams.to) setTo(searchParams.to);
      if (searchParams.date) setDate(searchParams.date >= getVietnamToday() ? searchParams.date : getVietnamToday());
      if (searchParams.time && searchParams.time !== "all" && searchParams.time !== "morning" && searchParams.time !== "afternoon") {
        setSelectedTimeFilter(searchParams.time);
      }
    }
  }, [searchParams]);

  // Pre-populate passenger name and phone if profile exists
  useEffect(() => {
    if (currentUser && currentUser.role === "customer") {
      setPassengerName(currentUser.name);
      setPassengerPhone(currentUser.phone);
      setPassengerEmail(currentUser.email || "");
    }
  }, [currentUser]);



  // Sync state whenever searchParams changes
  useEffect(() => {
    if (searchParams) {
      setFrom(searchParams.from);
      setTo(searchParams.to);
      setDate(searchParams.date && searchParams.date >= getVietnamToday() ? searchParams.date : getVietnamToday());
      setSelectedTimeFilter(
        searchParams.time && searchParams.time !== "all" && searchParams.time !== "morning" && searchParams.time !== "afternoon"
          ? searchParams.time
          : "08:00"
      );
      setSelectedTrip(null);
    }
  }, [searchParams]);

  // Handle pickup/dropoff defaults based on direct path
  useEffect(() => {
    if (finalPickupPoints.length > 0) {
      const isValid = finalPickupPoints.includes(pickupPoint);
      if (!isValid) {
        const doorToDoor = finalPickupPoints.find(p => p.toLowerCase().includes("tận nơi") || p.toLowerCase().includes("tận nhà"));
        setPickupPoint(doorToDoor || finalPickupPoints[0]);
      }
    }
  }, [from, finalPickupPoints]);

  useEffect(() => {
    if (finalDropoffPoints.length > 0) {
      const isValid = finalDropoffPoints.includes(dropoffPoint);
      if (!isValid) {
        const doorToDoor = finalDropoffPoints.find(p => p.toLowerCase().includes("tận nơi") || p.toLowerCase().includes("tận nhà"));
        setDropoffPoint(doorToDoor || finalDropoffPoints[0]);
      }
    }
  }, [to, finalDropoffPoints]);

  // Dynamic retrieval of matching official operator schedules
  const [bookingClock, setBookingClock] = useState(() => Date.now());
  const scheduleTimes = getSharedCarSchedules().filter(time => isFutureDeparture(date, time, bookingClock));

  const parseTimeToMinutes = (timeStr: string): number => {
    const [h, m] = timeStr.split(":").map(Number);
    return (h || 0) * 60 + (m || 0);
  };

  // Refresh near real-time: expired departures must disappear even if this tab stays open.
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
    if (date === getVietnamToday(bookingClock) &&
        !isFutureDeparture(date, selectedTimeFilter, bookingClock)) {
      const nextTime = getVietnamNextDepartureTime(bookingClock);
      if (nextTime !== selectedTimeFilter) {
        setSelectedTimeFilter(nextTime);
        setSelectedTrip(null);
      }
    }
    if (selectedTrip && !isFutureDeparture(date, selectedTrip.departureTime, bookingClock))
      setSelectedTrip(null);
  }, [date, selectedTimeFilter, selectedTrip, bookingClock]);

  const targetMinutes = parseTimeToMinutes(selectedTimeFilter);

  // Chronological matching
  const precedingSchedules = scheduleTimes.filter((s) => parseTimeToMinutes(s) <= targetMinutes);
  precedingSchedules.sort((a, b) => parseTimeToMinutes(b) - parseTimeToMinutes(a));

  const succeedingSchedules = scheduleTimes.filter((s) => parseTimeToMinutes(s) >= targetMinutes);
  succeedingSchedules.sort((a, b) => parseTimeToMinutes(a) - parseTimeToMinutes(b));

  const beforeTime = precedingSchedules[0] || scheduleTimes[scheduleTimes.length - 1];
  const afterTime = succeedingSchedules[0] || scheduleTimes[0];

  let closestTime = scheduleTimes[0];
  let minDiff = Infinity;
  scheduleTimes.forEach((s) => {
    const diff = Math.abs(parseTimeToMinutes(s) - targetMinutes);
    if (diff < minDiff) {
      minDiff = diff;
      closestTime = s;
    }
  });

  const uniqueRecs = new Set<string>();
  if (beforeTime) uniqueRecs.add(beforeTime);
  if (closestTime) uniqueRecs.add(closestTime);
  if (afterTime) uniqueRecs.add(afterTime);

  if (uniqueRecs.size < 3 && precedingSchedules[1]) uniqueRecs.add(precedingSchedules[1]);
  if (uniqueRecs.size < 3 && succeedingSchedules[1]) uniqueRecs.add(succeedingSchedules[1]);

  while (uniqueRecs.size < 3 && scheduleTimes.length >= 3) {
    for (const time of scheduleTimes) {
      uniqueRecs.add(time);
      if (uniqueRecs.size === 3) break;
    }
  }

  const finalHourList = Array.from(uniqueRecs).sort((a, b) => parseTimeToMinutes(a) - parseTimeToMinutes(b));

  let filteredTrips = finalHourList.map((time) => {
    let recLabel = "";
    if (time === closestTime) {
      recLabel = "Gần giờ lựa chọn nhất ⭐";
    } else if (parseTimeToMinutes(time) < targetMinutes) {
      recLabel = "Trước giờ lựa chọn";
    } else if (parseTimeToMinutes(time) > targetMinutes) {
      recLabel = "Sau giờ lựa chọn";
    }

    return {
      id: `trip_shared_${time.replace(":", "_")}`,
      from,
      to,
      departureTime: time,
      duration: "5.0 giờ",
      pricePerSeat: currentPrice,
      busCompany: "Xe Ghép Du Lịch Mộc Châu 24/7",
      facilities: ["Đón tận cửa nhà", "Điều hòa mát mẻ", "Không khói thuốc", "Lái xe lịch sự"],
      recommendationLabel: recLabel
    };
  });

  const handleTripSelect = (trip: any) => {
    if (!isFutureDeparture(date, trip.departureTime)) {
      setErrorMsg(PAST_DEPARTURE_MESSAGE);
      return;
    }
    setErrorMsg("");
    setSelectedTrip(trip);
    setSeatCount(1);
  };

  const getSelectedSeatsPrice = () => {
    return seatCount * currentPrice;
  };

  const handleBookingSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");

    if (isSubmitting) return;

    if (!selectedTrip) {
      setErrorMsg("Vui lòng chọn khung giờ di chuyển phù hợp bên trái!");
      return;
    }
    if (!isFutureDeparture(date, selectedTrip.departureTime)) {
      setErrorMsg(PAST_DEPARTURE_MESSAGE);
      setSelectedTrip(null);
      return;
    }
    if (!seatCount || seatCount < 1) {
      setErrorMsg("Vui lòng chọn số lượng ghế!");
      return;
    }

    const trimmedName = passengerName.trim();
    if (!trimmedName) {
      setErrorMsg("Vui lòng nhập họ và tên hành khách!");
      return;
    }
    const nameRegex = /^[a-zA-ZÀ-ỹ\s]{2,50}$/;
    if (!nameRegex.test(trimmedName)) {
      setErrorMsg("Họ và tên không hợp lệ! Chỉ sử dụng chữ cái Tiếng Việt trống dâu.");
      return;
    }

    const trimmedPhone = passengerPhone.trim();
    if (!trimmedPhone) {
      setErrorMsg("Vui lòng nhập số điện thoại liên hệ đón!");
      return;
    }
    const phoneRegex = /^(0|\+84)(3|5|7|8|9|2)[0-9]{8}$/;
    if (!phoneRegex.test(trimmedPhone)) {
      setErrorMsg("Số điện thoại không đúng định dạng Việt Nam!");
      return;
    }

    if (!pickupPoint) {
      setErrorMsg("Vui lòng chọn điểm đón!");
      return;
    }
    if (!dropoffPoint) {
      setErrorMsg("Vui lòng chọn điểm trả!");
      return;
    }

    const isPickupCustom = pickupPoint.toLowerCase().includes("tận nhà") || pickupPoint.toLowerCase().includes("tận nơi") || pickupPoint.toLowerCase().includes("tại nhà");
    const isDropoffCustom = dropoffPoint.toLowerCase().includes("tận nhà") || dropoffPoint.toLowerCase().includes("tận nơi") || dropoffPoint.toLowerCase().includes("tại nhà");
    const needsDetail = isPickupCustom || isDropoffCustom;
    
    if (needsDetail && !customDetailAddress.trim()) {
      setErrorMsg("Vui lòng nhập địa chỉ đón/trả chi tiết!");
      return;
    }

    // Checking anti-spam challenge
    if (!spamAnswer.trim()) {
      setErrorMsg("Vui lòng giải câu hỏi bảo mật chống spam!");
      return;
    }
    if (parseInt(spamAnswer.trim(), 10) !== (mathA + mathB)) {
      setErrorMsg(`Kết quả phép tính bảo mật chưa chính xác! Hãy tính lại: ${mathA} + ${mathB} = ?`);
      return;
    }

    setIsSubmitting(true);

    const seatNumbers = [`${seatCount} chỗ Xe ghép`];
    const originalTotalPrice = getSelectedSeatsPrice();

    let pointsDeducted = 0;
    let pointsDiscountAmount = 0;
    if (usePoints && isEligibleForPointsDeduction) {
       pointsDiscountAmount = usablePoints * POINT_VALUE_VND;
       pointsDeducted = usablePoints; 
       if (pointsDiscountAmount > originalTotalPrice) {
          pointsDiscountAmount = originalTotalPrice;
          pointsDeducted = Math.ceil(originalTotalPrice / POINT_VALUE_VND);
       }
    }

    let couponDiscountAmount = 0;
    if (appliedCoupon) {
       couponDiscountAmount = (originalTotalPrice * appliedCoupon.discountPercentage) / 100;
    }

    const totalDiscount = pointsDiscountAmount + couponDiscountAmount;
    const finalPrice = Math.max(0, originalTotalPrice - totalDiscount);
    // Points are deducted only after successful Firestore booking submission.

    const isPickupCustomNow = pickupPoint.toLowerCase().includes("tận nhà") || pickupPoint.toLowerCase().includes("tận nơi") || pickupPoint.toLowerCase().includes("tại nhà");
    const isDropoffCustomNow = dropoffPoint.toLowerCase().includes("tận nhà") || dropoffPoint.toLowerCase().includes("tận nơi") || dropoffPoint.toLowerCase().includes("tại nhà");
    const pickupDetail = isPickupCustomNow ? `${pickupPoint} (${customDetailAddress})` : pickupPoint;
    const dropoffDetail = isDropoffCustomNow ? `${dropoffPoint} (${customDetailAddress})` : dropoffPoint;

    const bookingData = {
      id: "sh_" + Math.random().toString(36).substr(2, 9),
      type: 'shared_car',
      bookingDate: new Date().toLocaleDateString('vi-VN'),
      travelDate: date,
      passengerName: trimmedName,
      passengerPhone: trimmedPhone,
      passengerEmail: passengerEmail.trim() || undefined,
      pickupPoint: pickupDetail,
      dropoffPoint: dropoffDetail,
      totalPrice: finalPrice,
      originalPrice: originalTotalPrice, 
      couponCode: appliedCoupon ? appliedCoupon.code : undefined,
        couponId: appliedCoupon?.id,
      pointsDeducted: pointsDeducted > 0 ? pointsDeducted : undefined,
      discountAmount: totalDiscount > 0 ? totalDiscount : undefined,
      status: 'pending',
      seatNumbers,
      seatCount,
      departureTime: selectedTrip.departureTime,
      routeSelection: `${from} ➔ ${to}`
    };

    try {
      await onAddBooking(bookingData);
      if (pointsDeducted > 0) onDeductPoints(pointsDeducted);
      onOpenPayment(bookingData);
      setSelectedTrip(null);
      setSeatCount(1);
      setUsePoints(false);
      setSpamAnswer("");
      if (!currentUser) {
        setPassengerName("");
        setPassengerPhone("");
        setPassengerEmail("");
      }
    } catch (err) {
      console.error("Could not save shared car booking:", err);
      setErrorMsg("Không gửi được đơn đặt xe lên hệ thống. Vui lòng thử lại; chưa có vé nào được xác nhận.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const isHanoiMocChau = (from === "Hà Nội" && to === "Mộc Châu") || (from === "Mộc Châu" && to === "Hà Nội");

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10" id="shared_car_booking_section">
      <div className="text-center max-w-2xl mx-auto mb-10">
        <h2 className="text-2xl sm:text-3xl font-extrabold text-[#1b4332] tracking-tight">Đặt Vé Xe Ghép 7 Chỗ Đón Tận Nhà</h2>
        <p className="text-stone-500 mt-2 text-sm font-sans">
          Đi xe ghép SUV 7 chỗ tiện lợi và tiết kiệm (320k ngày thường • 350k cuối tuần/Lễ Tết). Đón trả tận nhà nhanh chóng, an toàn và cực kỳ thoải mái tuyến Hà Nội <span className="text-emerald-600 font-bold">⇌</span> Mộc Châu.
        </p>
      </div>

      {/* Filter / Search panel */}
      <div className="bg-stone-50 border border-stone-100 p-5 rounded-2xl flex flex-wrap gap-4 items-center justify-between shadow-xs mb-8">
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center space-x-2 bg-white px-3 py-2 border border-stone-200 rounded-lg">
            <span className="text-xs text-stone-400 font-bold">Từ:</span>
            <select
              value={from}
              onChange={(e) => {
                const val = e.target.value;
                setFrom(val);
                setSelectedTrip(null);
              }}
              className="text-xs font-semibold text-[#1b4332] bg-transparent focus:outline-none w-28 sm:w-36 text-stone-800 cursor-pointer"
            >
              {provinceOptions}
            </select>
          </div>

          <button
            type="button"
            onClick={() => {
              const prevFrom = from;
              const prevTo = to;
              setFrom(prevTo);
              setTo(prevFrom);
              setSelectedTrip(null);
            }}
            className="p-2 bg-emerald-50 hover:bg-emerald-100 text-[#1b4332] rounded-xl border border-emerald-200 transition-all cursor-pointer flex items-center justify-center"
            title="Đảo chiều tuyến đường"
          >
            <ArrowLeftRight className="w-4 h-4" />
          </button>

          <div className="flex items-center space-x-2 bg-white px-3 py-2 border border-stone-200 rounded-lg">
            <span className="text-xs text-stone-400 font-bold">Đến:</span>
            <select
              value={to}
              onChange={(e) => {
                const val = e.target.value;
                setTo(val);
                setSelectedTrip(null);
              }}
              className="text-xs font-semibold text-[#1b4332] bg-transparent focus:outline-none w-28 sm:w-36 text-stone-800 cursor-pointer"
            >
              {provinceOptions}
            </select>
          </div>

          <div className="flex items-center space-x-2 bg-white px-3 py-2 border border-stone-200 rounded-lg">
            <span className="text-xs text-stone-400 font-bold">Ngày:</span>
            <input
              type="date"
              value={date}
              min={getVietnamToday()}
              onChange={(e) => {
                if (e.target.value && e.target.value < getVietnamToday()) {
                  setErrorMsg(PAST_DEPARTURE_MESSAGE);
                  return;
                }
                setErrorMsg("");
                setDate(e.target.value);
                setSelectedTrip(null);
              }}
              className="text-sm font-semibold text-[#1b4332] bg-transparent focus:outline-none cursor-pointer font-sans"
            />
          </div>

          <div className="flex items-center space-x-2 bg-white px-3 py-2 border border-stone-200 rounded-lg">
            <span className="text-xs text-stone-400 font-bold">Giờ đi:</span>
            <input
              type="time"
              required
              value={selectedTimeFilter}
              min={date === getVietnamToday(bookingClock) ? (getVietnamNextDepartureTime(bookingClock) || "23:59") : undefined}
              onChange={(e) => {
                if (e.target.value && !isFutureDeparture(date, e.target.value)) {
                  setErrorMsg(PAST_DEPARTURE_MESSAGE);
                  return;
                }
                setErrorMsg("");
                setSelectedTimeFilter(e.target.value);
                setSelectedTrip(null);
              }}
              className="text-sm font-semibold text-[#1b4332] bg-transparent focus:outline-none cursor-pointer w-24 px-1"
            />
          </div>
        </div>

        <div className="text-xs text-stone-500 font-sans flex flex-wrap items-center gap-2">
          {isHanoiMocChau ? (
            <>
              <span>Tìm thấy <span className="font-bold text-[#1b4332]">{filteredTrips.length}</span> chuyến chạy trong ngày</span>
              <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-extrabold border ${
                pricingBadge.isPeak
                  ? "bg-amber-50 text-amber-800 border-amber-200"
                  : "bg-emerald-50 text-emerald-800 border-emerald-200"
              }`}>
                <CalendarCheck className="w-3.5 h-3.5 shrink-0" />
                <span>{pricingBadge.label}</span>
              </span>
            </>
          ) : (
            <span className="font-bold text-amber-700">Tuyến đặc biệt</span>
          )}
        </div>
      </div>
      {isHanoiMocChau ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left column: List of Trips */}
        <div className="lg:col-span-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
            <h3 className="text-base font-bold text-stone-800 uppercase tracking-wider flex items-center space-x-2">
              <span>BƯỚC 1: CHỌN GIỜ ĐI KHỞI HÀNH XE GHÉP</span>
            </h3>
            <span className={`text-[11px] font-extrabold px-2.5 py-1 rounded-lg border ${
              pricingBadge.isPeak
                ? "bg-amber-50 text-amber-800 border-amber-200"
                : "bg-emerald-50 text-emerald-800 border-emerald-200"
            }`}>
              {pricingBadge.label}
            </span>
          </div>

          {filteredTrips.length === 0 && (
            <p role="status" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm font-semibold text-amber-900">
              Không còn chuyến xe chưa khởi hành trong ngày đã chọn. Vui lòng chọn ngày khác.
            </p>
          )}
          {filteredTrips.map((trip) => {
            const isChosen = selectedTrip?.id === trip.id;
            return (
              <motion.div
                key={trip.id}
                id={`trip_card_${trip.id}`}
                whileHover={{ scale: 1.01 }}
                onClick={() => handleTripSelect(trip)}
                className={`p-5 rounded-2xl border-2 transition-all cursor-pointer text-left relative overflow-hidden ${
                  isChosen
                    ? "border-emerald-600 bg-emerald-50/40 shadow-md"
                    : "border-stone-100 bg-white hover:border-emerald-200 hover:shadow-xs"
                }`}
              >
                {isChosen && (
                  <div className="absolute top-0 right-0 bg-emerald-600 text-white text-[10px] uppercase font-bold tracking-wider px-3 py-1 rounded-bl-xl flex items-center space-x-1">
                    <Check className="w-3.5 h-3.5" />
                    <span>Đã chọn</span>
                  </div>
                )}

                {trip.recommendationLabel && (
                  <div className={`inline-flex items-center gap-1.5 text-[10px] font-extrabold uppercase px-2.5 py-0.5 rounded-full mb-3 tracking-wide select-none ${
                    trip.recommendationLabel.includes("Gần")
                      ? "bg-amber-100 text-amber-800 border border-amber-200"
                      : "bg-emerald-50 text-emerald-800 border border-emerald-200"
                  }`}>
                    {trip.recommendationLabel.includes("Gần") && <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />}
                    <span>{trip.recommendationLabel}</span>
                  </div>
                )}

                <div className="flex justify-between items-center">
                  <div className="space-y-1">
                    <div className="flex items-baseline space-x-2">
                      <span className="text-2xl font-extrabold text-[#1b4332] font-mono">{trip.departureTime}</span>
                      <span className="text-xs text-stone-400 font-sans">({trip.duration})</span>
                    </div>
                    <p className="text-xs text-stone-600 font-bold">
                      {trip.from} ➔ {trip.to}
                    </p>
                  </div>

                  <div className="text-right">
                    <div className="text-[10px] text-stone-400 font-bold uppercase tracking-wider">Đồng giá vé</div>
                    <span className="text-lg font-extrabold text-[#1b4332] font-mono">
                      {trip.pricePerSeat.toLocaleString()} VNĐ
                    </span>
                  </div>
                </div>

                <div className="mt-4 pt-4 border-t border-stone-100/60 flex flex-wrap gap-1">
                  {trip.facilities.map((fac, i) => (
                    <span key={i} className="text-[10px] px-2 py-0.5 bg-stone-100 text-stone-600 rounded-md font-sans">
                      {fac}
                    </span>
                  ))}
                </div>

                <div className="mt-3 text-[11px] text-emerald-800 font-medium flex items-center space-x-1">
                  <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-ping mr-1" />
                  <span>Dòng xe SUV 7 chỗ tiện nghi (Innova / Fortuner) thơm tho</span>
                </div>
              </motion.div>
            );
          })}

          {filteredTrips.length === 0 && (
            <div className="p-10 border border-dashed border-stone-200 rounded-2xl text-center text-stone-400">
              <Compass className="w-10 h-10 mx-auto opacity-30 mb-2 stroke-1" />
              <p className="text-sm font-semibold">Không tìm thấy chuyến xe ghép nào</p>
              <p className="text-xs mt-1">Vui lòng quay lại hoặc chọn giờ xuất bến khác để hệ thống kích hoạt xe ghép mới</p>
            </div>
          )}
        </div>

        {/* Right column: Interactive SUV Seating Chart & Checkout Form */}
        <div className="lg:col-span-6 space-y-6">
          <AnimatePresence mode="wait">
            {!selectedTrip ? (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="bg-stone-50 border border-stone-200 border-dashed rounded-3xl p-10 text-center text-stone-400 min-h-[400px] flex flex-col justify-center"
                id="seat_select_placeholder"
              >
                <Armchair className="w-12 h-12 mx-auto stroke-1 text-stone-300 mb-2.5 animate-bounce" />
                <h4 className="text-[#1b4332] font-extrabold text-base">SƠ ĐỒ CHỖ NGỒI VÀ THÔNG TIN</h4>
                <p className="text-stone-400 text-xs mt-1.5 max-w-sm mx-auto">
                  Mời quý khách chọn một giờ khởi hành phù hợp ở bên trái để hiển thị chi tiết sơ đồ xe ghép 7 chỗ ngồi và điền thông tin đặt vé.
                </p>
              </motion.div>
            ) : (
              <motion.div
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className="bg-white border border-stone-200 p-4 sm:p-6 rounded-3xl shadow-md space-y-6 scroll-mt-28 focus:outline-none"
                id="active_booking_form_parent"
                tabIndex={-1}
                aria-label="Bước tiếp theo: chọn số ghế và nhập thông tin đặt xe"
              >
                {/* Header info of chosen trip */}
                <div className="bg-gradient-to-r from-emerald-950 to-[#122e22] text-white p-4 rounded-2xl flex justify-between items-center text-left">
                  <div>
                    <span className="text-[10px] font-bold text-emerald-300 uppercase block tracking-widest">Đang chọn chuyến</span>
                    <h4 className="font-extrabold text-base leading-tight">Chuyến xe ghép {selectedTrip.departureTime}</h4>
                    <span className="text-[11px] opacity-85 font-sans">{date} - Tuyến {selectedTrip.from} đến {selectedTrip.to}</span>
                  </div>
                  <div className="bg-white/10 px-3 py-1.5 rounded-lg text-center font-mono">
                    <span className="text-xs block opacity-75">Giá vé</span>
                    <span className="text-sm font-bold text-emerald-300">{currentPrice.toLocaleString('vi-VN')}đ/ghế</span>
                  </div>
                </div>

                {/* Seat Quantity Selector */}
                <div className="bg-stone-50 p-5 rounded-2xl border border-stone-200">
                  <h4 className="text-xs font-bold text-stone-800 uppercase tracking-widest mb-3">
                    CHỌN SỐ LƯỢNG GHẾ ĐẶT (XE GHÉP SUV 7 CHỖ)
                  </h4>
                  <div className="flex items-center space-x-2 sm:space-x-3 overflow-x-auto pb-2">
                    {[1, 2, 3, 4, 5, 6].map((num) => (
                      <button
                        key={num}
                        type="button"
                        onClick={() => setSeatCount(num)}
                        className={`w-10 h-10 rounded-xl font-mono font-bold text-sm transition-all cursor-pointer flex-shrink-0 ${
                          seatCount === num
                            ? "bg-[#1b4332] text-white shadow-md scale-105"
                            : "bg-white text-stone-700 border border-stone-200 hover:bg-stone-100"
                        }`}
                      >
                        {num}
                      </button>
                    ))}
                  </div>
                  <p className="text-[11px] text-stone-500 mt-2.5 font-sans leading-relaxed">
                    💡 <strong>Lưu ý:</strong> Quý khách chỉ cần chọn số lượng ghế. Tài xế và nhân viên điều hành sẽ sắp xếp vị trí ghế ngồi tốt nhất và phù hợp nhất cho quý khách (Không cần chọn trước sơ đồ ghế).
                  </p>
                </div>

                {/* Selected summary */}
                <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-2xl flex justify-between items-center text-left">
                  <div>
                    <span className="text-xs text-emerald-800 font-bold block">Số lượng đặt:</span>
                    <span className="font-extrabold text-[#1b4332] text-sm font-mono">
                      {seatCount} ghế Xe ghép SUV
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="text-xs text-stone-500 block">Tổng tạm tính</span>
                    <span className="font-extrabold text-emerald-700 text-base font-mono">
                      {getSelectedSeatsPrice().toLocaleString()}đ
                    </span>
                  </div>
                </div>

                {/* Form inputs for passenger details */}
                <form onSubmit={handleBookingSubmit} className="space-y-4 text-left border-t border-stone-100 pt-6">
                  <h4 className="text-xs font-bold text-stone-800 uppercase tracking-widest">
                    THÔNG TIN CHI TIẾT HÀNH KHÁCH XE GHÉP
                  </h4>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label className="text-xs text-stone-700 font-semibold block">Họ và Tên</label>
                      <div className="relative">
                        <User className="absolute left-3 top-3 w-4 h-4 text-stone-400" />
                        <input
                          type="text"
                          required
                          value={passengerName}
                          onChange={(e) => setPassengerName(e.target.value)}
                          placeholder="Nguyễn Văn A"
                          className="w-full pl-9 pr-2.5 py-2 border border-stone-200 rounded-lg text-sm font-semibold focus:outline-none focus:border-emerald-500"
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs text-stone-700 font-semibold block">Số Điện Thoại Nhận Đón</label>
                      <div className="relative font-mono">
                        <Phone className="absolute left-3 top-3 w-4 h-4 text-stone-400" />
                        <input
                          type="tel"
                          required
                          value={passengerPhone}
                          onChange={(e) => setPassengerPhone(e.target.value)}
                          placeholder="0912xxxxxx"
                          className="w-full pl-9 pr-2.5 py-2 border border-stone-200 rounded-lg text-sm font-semibold focus:outline-none focus:border-emerald-500"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs text-stone-700 font-semibold block">Email Nhận Vé Đi (Không bắt buộc)</label>
                    <div className="relative font-mono">
                      <Mail className="absolute left-3 top-3 w-4 h-4 text-stone-400" />
                      <input
                        type="email"
                        value={passengerEmail}
                        onChange={(e) => setPassengerEmail(e.target.value)}
                        placeholder="ten@example.com"
                        className="w-full pl-9 pr-2.5 py-2 border border-stone-200 rounded-lg text-sm font-semibold focus:outline-none focus:border-emerald-500"
                      />
                    </div>
                  </div>

                  <div className="space-y-3">
                    <div className="space-y-1.5">
                      <label className="text-xs text-stone-700 font-bold block flex items-center gap-1.5 text-emerald-950">
                        <MapPin className="w-3.5 h-3.5 text-emerald-600" />
                        <span>Điểm đón tại {from}:</span>
                      </label>
                      <select 
                        value={pickupPoint}
                        onChange={(e) => setPickupPoint(e.target.value)}
                        className="w-full px-3 py-2 border border-stone-200 rounded-lg text-sm focus:outline-none focus:border-emerald-500 cursor-pointer text-stone-800 font-medium"
                      >
                        {finalPickupPoints.map((p, i) => (
                          <option key={i} value={p}>
                            {p}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs text-stone-700 font-bold block flex items-center gap-1.5 text-emerald-950">
                        <MapPin className="w-3.5 h-3.5 text-emerald-600" />
                        <span>Điểm trả tại {to}:</span>
                      </label>
                      <select 
                        value={dropoffPoint}
                        onChange={(e) => setDropoffPoint(e.target.value)}
                        className="w-full px-3 py-2 border border-stone-200 rounded-lg text-sm focus:outline-none focus:border-emerald-500 cursor-pointer text-stone-800 font-medium"
                      >
                        {finalDropoffPoints.map((p, i) => (
                          <option key={i} value={p}>
                            {p}
                          </option>
                        ))}
                      </select>
                    </div>

                    {(pickupPoint.toLowerCase().includes("tận nhà") || pickupPoint.toLowerCase().includes("tận nơi") || pickupPoint.toLowerCase().includes("tại nhà") || dropoffPoint.toLowerCase().includes("tận nhà") || dropoffPoint.toLowerCase().includes("tận nơi") || dropoffPoint.toLowerCase().includes("tại nhà")) && (
                      <div className="space-y-1.5 p-3.5 bg-emerald-50/50 border border-emerald-200 rounded-xl">
                        <label className="text-xs text-[#1b4332] font-bold block">Địa chỉ chi tiết (Dành cho dịch vụ Đón/Trả tận nơi)</label>
                        <input
                          type="text"
                          required
                          value={customDetailAddress}
                          onChange={(e) => setCustomDetailAddress(e.target.value)}
                          placeholder="Mời nhập số nhà, tên ngõ/phố, quận huyện chi tiết..."
                          className="w-full px-3 py-2 border border-emerald-300 rounded-lg text-xs font-semibold focus:outline-none focus:border-emerald-500 bg-white text-stone-800"
                        />
                      </div>
                    )}
                  </div>

                  {/* Coupon Code Section */}
                   <div className="bg-emerald-50/70 border border-emerald-200 p-4 rounded-xl space-y-2 text-left">
                      <label className="text-xs font-extrabold text-[#1b4332] block">
                         Nhập mã giảm giá (Nếu có)
                      </label>
                      <div className="flex gap-2">
                         <input
                           type="text"
                           value={couponCodeInput}
                           onChange={(e) => setCouponCodeInput(e.target.value)}
                           disabled={!!appliedCoupon}
                           placeholder="Nhập mã giảm giá..."
                           className="flex-1 px-3 py-2 text-xs font-bold border border-stone-200 rounded-lg focus:border-emerald-500 focus:outline-none disabled:bg-stone-100 uppercase"
                         />
                         {!appliedCoupon ? (
                           <button
                             type="button"
                             onClick={handleApplyCoupon}
                             className="px-4 py-2 text-xs font-bold bg-[#1b4332] text-white rounded-lg hover:bg-emerald-800 transition-colors"
                           >
                             Áp dụng
                           </button>
                         ) : (
                           <button
                             type="button"
                             onClick={() => { setAppliedCoupon(null); setCouponCodeInput(""); setCouponError(""); }}
                             className="px-4 py-2 text-[10px] font-bold bg-amber-100 text-amber-700 rounded-lg hover:bg-amber-200 transition-colors uppercase"
                           >
                             Hủy
                           </button>
                         )}
                      </div>
                      {couponError && <p className="text-[10px] text-red-500 font-bold">{couponError}</p>}
                      {appliedCoupon && (
                         <p className="text-[10px] text-emerald-700 font-bold">
                           ✓ Áp dụng mã {appliedCoupon.code} giảm {appliedCoupon.discountPercentage}% (-{((getSelectedSeatsPrice() * appliedCoupon.discountPercentage) / 100).toLocaleString()}đ)
                         </p>
                      )}
                   </div>

                  {/* Loyalty points deduction */}
                  {currentUser && currentUser.role === "customer" && currentUser.points > 0 && (
                    <div className="bg-emerald-50/70 border border-emerald-200 p-4 rounded-xl space-y-2 text-left" id="shared_car_points_redemption_box">
                      {isEligibleForPointsDeduction ? (
                        <>
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-extrabold text-[#1b4332] flex items-center gap-1">
                              <Award className="w-4 h-4 text-emerald-600" />
                              Phần thưởng tích lũy: Sẵn có {currentUser.points} điểm ({ (currentUser.points * POINT_VALUE_VND).toLocaleString() }đ)
                            </span>
                            <label className="relative inline-flex items-center cursor-pointer">
                              <input
                                type="checkbox"
                                checked={usePoints}
                                onChange={(e) => setUsePoints(e.target.checked)}
                                className="sr-only peer"
                              />
                              <div className="w-9 h-5 bg-stone-200 rounded-full peer peer-focus:ring-2 peer-focus:ring-emerald-300 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-0.5 after:left-[2px] after:bg-white after:border-stone-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-emerald-600"></div>
                            </label>
                          </div>
                          <p className="text-[10px] text-stone-500">
                            * Sau khi nhà xe xác nhận {seatCount} ghế: +{seatCount} điểm hội viên (1 ghế = 1 điểm). Điểm giảm giá dùng từ đơn thứ hai.
                          </p>
                          {usePoints && (
                            <div className="p-2 bg-white rounded-lg border border-emerald-200 flex justify-between items-center text-xs text-emerald-800 font-bold font-sans">
                              <span>Số tiền được giảm:</span>
                              <span className="font-mono text-red-600">-{ Math.min(getSelectedSeatsPrice(), currentUser.points * POINT_VALUE_VND).toLocaleString() } VNĐ</span>
                            </div>
                          )}
                        </>
                      ) : (
                        <div className="space-y-1.5">
                          <div className="flex items-start gap-1 pb-1">
                            <Award className="w-4 h-4 text-stone-400 shrink-0 mt-0.5" />
                            <div>
                              <span className="text-xs font-bold text-stone-600">
                                Sử dụng điểm trực tiếp (Đang khóa 🔒)
                              </span>
                              <span className="text-[10px] text-stone-500 block">Ví điểm khả dụng: {currentUser.points} điểm (~{(currentUser.points * POINT_VALUE_VND).toLocaleString()}đ)</span>
                            </div>
                          </div>
                          <div className="bg-amber-50 border border-amber-100 p-2.5 rounded-lg text-[10px] text-amber-800 leading-normal font-sans font-medium">
                            Điểm và voucher áp dụng từ đơn thứ hai, sau khi vé đầu được nhà xe xác nhận.
                            <br />
                            <span className="text-stone-600 mt-1 block">Hiện đã xác nhận: {currentUser.rewardedBookingIds?.length || currentUser.completedBookingsCount || 0} đơn.</span>
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Summary dynamic pricing display */}
                  <div className="bg-stone-50 p-4 rounded-xl border border-stone-200 text-xs space-y-1.5" id="shared_car_checkout_totals">
                    <div className="flex justify-between text-stone-600">
                      <span>Số lượng ghế đặt:</span>
                      <span className="font-mono font-bold text-stone-800">{seatCount} ghế Xe ghép SUV</span>
                    </div>
                    <div className="flex justify-between text-stone-600">
                      <span>Đơn giá vé:</span>
                      <span className="font-mono">{currentPrice.toLocaleString()}đ / ghế</span>
                    </div>

                    {appliedCoupon && (
                      <div className="flex justify-between text-emerald-700 font-bold">
                        <span>Mã giảm giá ({appliedCoupon.discountPercentage}%):</span>
                        <span className="font-mono">- {((getSelectedSeatsPrice() * appliedCoupon.discountPercentage) / 100).toLocaleString()}đ</span>
                      </div>
                    )}

                    {usePoints && isEligibleForPointsDeduction && currentUser && currentUser.role === "customer" && (
                      <div className="flex justify-between text-emerald-700 font-bold">
                        <span>Giảm trừ điểm tích lũy ({Math.min(getSelectedSeatsPrice() / 1000, usablePoints)} điểm):</span>
                        <span className="font-mono">- {Math.min(getSelectedSeatsPrice(), usablePoints * POINT_VALUE_VND).toLocaleString()}đ</span>
                      </div>
                    )}
                    <div className="h-px bg-stone-200 my-2" />
                    <div className="flex justify-between items-center">
                      <span className="text-sm font-extrabold text-stone-850">Tổng thanh toán:</span>
                      <span className="text-lg font-black text-[#1b4332] font-mono">
                        {Math.max(0, getSelectedSeatsPrice() - ((appliedCoupon ? (getSelectedSeatsPrice() * appliedCoupon.discountPercentage) / 100 : 0) + (usePoints && isEligibleForPointsDeduction ? Math.min(getSelectedSeatsPrice(), usablePoints * POINT_VALUE_VND) : 0))).toLocaleString()}đ
                      </span>
                    </div>
                  </div>

                  {/* Informational advice */}
                  <div className="bg-stone-50 p-3 rounded-xl border border-stone-200 flex items-start space-x-2.5 text-stone-500 text-[11px] leading-relaxed">
                    <Info className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span>
                      * Dịch vụ xe ghép 7 chỗ đưa đón tận cổng nhà nội thành Hà Nội & thị trấn Mộc Châu. Tài xế sẽ chủ động liên hệ hẹn trước giờ đón khoảng 30-45 phút. Quý khách vui lòng lưu ý điện thoại.
                    </span>
                  </div>

                  {/* Anti-spam Verification math block */}
                  <div className="p-3 bg-amber-50/40 border border-amber-200/60 rounded-xl space-y-2">
                    <label className="text-xs font-bold text-amber-900 flex items-center gap-1">
                      🛡️ Xác minh chống spam (Câu hỏi bảo mật):
                    </label>
                    <div className="flex items-center space-x-2 animate-bounce">
                      <span className="text-xs font-bold bg-white border border-stone-200 px-2.5 py-1.5 rounded-lg font-mono">
                        {mathA} + {mathB} =
                      </span>
                      <input
                        type="text"
                        required
                        value={spamAnswer}
                        onChange={(e) => setSpamAnswer(e.target.value)}
                        placeholder="Nhập kết quả"
                        className="w-24 px-2.5 py-1.5 border border-stone-200 rounded-lg text-xs font-bold focus:outline-none focus:border-amber-500 font-mono text-center bg-white"
                      />
                      <span className="text-[10px] text-stone-500 font-medium">*(Nhập số chính xác)*</span>
                    </div>
                  </div>

                  {errorMsg && (
                    <div className="text-center text-xs font-bold text-red-600 bg-red-50 p-2 rounded-lg">
                      ⚠ {errorMsg}
                    </div>
                  )}

                  {/* Booking Trigger Button */}
                  <button
                    type="submit"
                    id="submit_booking_shared_car"
                    disabled={isSubmitting}
                    className={`w-full py-3.5 bg-gradient-to-r from-emerald-600 to-[#1b4332] text-white rounded-xl font-bold text-sm tracking-wide transition-all flex items-center justify-center space-x-2 cursor-pointer ${
                      isSubmitting ? "opacity-60 cursor-not-allowed" : "shadow-md shadow-emerald-800/20 hover:from-emerald-700 hover:to-[#122e22]"
                    }`}
                  >
                    <ShieldCheck className="w-4.5 h-4.5" />
                    <span>{isSubmitting ? "Đang xử lý giữ chỗ..." : "Xác Nhận Giữ Ghế & Đặt Xe Ghép"}</span>
                  </button>
                </form>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
        </div>
      ) : (
        <div className="bg-stone-50 p-8 rounded-3xl border border-stone-200 text-center shadow-sm mt-8">
          <div className="text-emerald-700 font-bold mb-4">Để đặt xe cho tuyến này ( {from} ➔ {to} ), vui lòng liên hệ chúng tôi qua:</div>
          <div className="flex justify-center gap-4">
            <a href="tel:0971050324" className="bg-emerald-600 text-white px-6 py-3 rounded-full font-bold">Hotline: 0971050324</a>
            <a href="https://zalo.me/0971050324" className="bg-sky-600 text-white px-6 py-3 rounded-full font-bold">Zalo: 0971050324</a>
          </div>
        </div>
      )}
    </div>
  );
}
