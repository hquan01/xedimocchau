import React, { useMemo, useState } from "react";
import {
  Booking,
  Driver,
  LimousineConfig,
  TripOperationConfig,
  VehicleItem,
} from "../../types";
import {
  AlertTriangle,
  BellRing,
  Bus,
  Calendar,
  Car,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Eye,
  EyeOff,
  MapPin,
  MessageCircle,
  PhoneCall,
  Repeat,
  ShieldCheck,
  UserCheck,
  X,
  XCircle,
} from "lucide-react";
import {
  getBookingStatusMeta,
  isHoldExpired,
  isHoldingSeats,
  isConfirmedOrCompleted,
  normalizeBookingStatus,
} from "../../lib/bookingStatus";
import { bookingDay,bookingTime,bookedSeats } from "../../lib/dayDispatch";
import { evaluateCancelPolicy } from "../../lib/cancelPolicy";
import { getAdminUpcoming24hTrips } from "../../lib/tripReminders";
import {
  adminConfirmPaymentApi,
  adminProcessCancelApi,
  adminReviewPassengerChangeApi,
  adminSaveTripConfigApi,
  adminSetBookingStatusApi,
  adminSetSurchargeApi,
} from "../../lib/bookingApi";
import { getOfficialSchedulesForRoute } from "../LimousineBooking";
import { getVietnamToday } from "../../lib/bookingTime";

interface TripOperationsPanelProps {
  bookings: Booking[];
  vehicles: VehicleItem[];
  drivers: Driver[];
  tripOps: Record<string, TripOperationConfig>;
  limousineConfig: LimousineConfig;
  onRefreshServerState: () => Promise<void> | void;
  defaultDate?: string;
  initialTrip?:{date:string;time:string;route:string}|null;
  initialPaymentBookingId?: string | null;
  onPaymentRequestConsumed?: () => void;
}

function normalizeRouteCanon(route?: string): string {
  const r = String(route || "").toLowerCase();
  if (r === "mc_hn") return "Mộc Châu ➔ Hà Nội";
  if (r.includes("mộc châu") && r.indexOf("mộc châu") < r.indexOf("hà nội")) {
    return "Mộc Châu ➔ Hà Nội";
  }
  if (r.startsWith("mộc châu")) return "Mộc Châu ➔ Hà Nội";
  return "Hà Nội ➔ Mộc Châu";
}

function buildTripKey(date: string, route: string, time: string): string {
  return `${date}__${normalizeRouteCanon(route)}__${time}`;
}

export default function TripOperationsPanel({
  bookings,
  vehicles,
  drivers,
  tripOps,
  limousineConfig,
  onRefreshServerState,
  defaultDate,initialTrip,initialPaymentBookingId,onPaymentRequestConsumed,
}: TripOperationsPanelProps) {
  const [selectedDate, setSelectedDate] = useState<string>(initialTrip?.date||defaultDate || getVietnamToday());
  const [selectedRoute, setSelectedRoute] = useState<string>(initialTrip?normalizeRouteCanon(initialTrip.route):"Hà Nội ➔ Mộc Châu");
  const [selectedTime, setSelectedTime] = useState<string>(initialTrip?.time||"07:00");
  const [toast, setToast] = useState<string>("");
  const [copiedKey, setCopiedKey] = useState<string>("");
  const [busyAction, setBusyAction] = useState<boolean>(false);
  const dispatchSection = React.useRef<HTMLDivElement>(null);
  const [dispatchError, setDispatchError] = useState("");
  const [savedVisibility, setSavedVisibility] = useState<Record<string, {value:boolean; updatedAt?:string}>>({});

  // Trip dispatch form overrides
  const [dispatchVehicleId, setDispatchVehicleId] = useState<string>("");
  const [dispatchDriverId, setDispatchDriverId] = useState<string>("");
  const [dispatchCapacity, setDispatchCapacity] = useState<number>(11);
  const [dispatchPublished, setDispatchPublished] = useState<boolean>(false);
  const [dispatchStatus, setDispatchStatus] = useState<TripOperationConfig["tripStatus"]>("open");

  // Confirm Payment Modal state
  const [confirmTarget, setConfirmTarget] = useState<Booking | null>(null);
  const [confirmLegs, setConfirmLegs] = useState<Booking[]>([]);
  const [selectedConfirmIds, setSelectedConfirmIds] = useState<string[]>([]);
  const [txCode, setTxCode] = useState<string>("");
  const [actualAmount, setActualAmount] = useState<number>(0);
  const [manualVerified,setManualVerified]=useState(false);
  const [bankReceivedAt, setBankReceivedAt] = useState<string>("");
  const [txNote, setTxNote] = useState<string>("");
  const [txError, setTxError] = useState<string>("");

  // Cancel / Reserve Modal state
  const [cancelTarget, setCancelTarget] = useState<Booking | null>(null);
  const [cancelAction, setCancelAction] = useState<
    "auto" | "refund" | "reschedule_free" | "reserve_6_months" | "forfeit"
  >("auto");
  const [rescheduleDate, setRescheduleDate] = useState<string>("");
  const [rescheduleTime, setRescheduleTime] = useState<string>("07:00");
  const [cancelNote, setCancelNote] = useState<string>("");
  const [cancelError, setCancelError] = useState<string>("");

  // Manual Surcharge Modal state
  const [surchargeTarget, setSurchargeTarget] = useState<Booking | null>(null);
  const [pickupFeeInput, setPickupFeeInput] = useState<number>(0);
  const [dropoffFeeInput, setDropoffFeeInput] = useState<number>(0);
  const [surchargeNote, setSurchargeNote] = useState<string>("");

  // Quick Ticket View Modal
  const [viewTicket, setViewTicket] = useState<Booking | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(""), 4000);
  };

  const copyText = (key: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey(""), 2000);
  };

  // Upcoming 24h trips for Admin reminder panel
  const upcoming24h = useMemo(
    () => getAdminUpcoming24hTrips(bookings.filter(b => b.type === "limousine").map(b => ({...b,routeSelection:normalizeRouteCanon(b.routeSelection)})), tripOps),
    [bookings, tripOps]
  );

  // Action Queue bookings (proof sent, invalid payment, manual surcharge, passenger change requests)
  const issueQueue = useMemo(() => {
    return bookings.filter((b) => {
      const canonical = normalizeBookingStatus(b.status, b.paymentReported);
      const hasPendingChange = b.passengerChangeRequest?.status === "pending";
      const issuedAwaitingPayment = canonical === "awaiting_payment" && Boolean(b.ticketCode);
      return (
        issuedAwaitingPayment ||
        canonical === "pending_admin_confirmation" ||
        canonical === "payment_invalid" ||
        Boolean(b.needsManualSurchargeCheck) ||
        hasPendingChange
      );
    });
  }, [bookings]);

  // Available departure times for selected date & route
  const scheduleTimes = useMemo(() => {
    const [fromCity, toCity] =
      selectedRoute.startsWith("Mộc Châu") ? ["Mộc Châu", "Hà Nội"] : ["Hà Nội", "Mộc Châu"];
    const base = getOfficialSchedulesForRoute(fromCity, toCity, selectedDate, limousineConfig);
    const bookedTimes = bookings
      .filter(
        (b) =>
          b.type === "limousine" && !b.adminArchivedAt && bookingDay(b.travelDate) === selectedDate &&
          normalizeRouteCanon(b.routeSelection) === selectedRoute &&
          bookingTime(b.departureTime)
      )
      .map((b) => bookingTime(b.departureTime));
    return Array.from(new Set([...base, ...bookedTimes])).sort();
  }, [selectedDate, selectedRoute, limousineConfig, bookings]);

  React.useEffect(() => {
    if (scheduleTimes.length > 0 && !scheduleTimes.includes(selectedTime)) {
      setSelectedTime(scheduleTimes[0]);
    }
  }, [scheduleTimes, selectedTime]);

  const activeTripKey = buildTripKey(selectedDate, selectedRoute, selectedTime);
  const activeTripOp = tripOps[activeTripKey];

  const tripBookings = useMemo(() => {
    const seen = new Set<string>();
    return bookings.filter(
      (b) =>
        b.type === "limousine" && !b.adminArchivedAt && b.id && !seen.has(b.id) && bookingDay(b.travelDate) === selectedDate &&
        normalizeRouteCanon(b.routeSelection) === selectedRoute &&
        bookingTime(b.departureTime) === selectedTime && !!seen.add(b.id)
    );
  }, [bookings, selectedDate, selectedRoute, selectedTime]);

  // Sync dispatch form inputs when selected trip changes
  React.useEffect(() => {
    const matchedVehicle = vehicles.find((v) => v.id === activeTripOp?.vehicleId);
    const matchedDriver = drivers.find((d) => d.id === activeTripOp?.driverId);
    setDispatchVehicleId(activeTripOp?.vehicleId || "");
    setDispatchDriverId(activeTripOp?.driverId || "");
    setDispatchCapacity(
      activeTripOp?.capacity || matchedVehicle?.capacity || 11
    );
    setDispatchPublished(Boolean(activeTripOp?.driverPublished));
    setDispatchStatus(String(activeTripOp?.tripStatus) === "completed" ? "departed" : (["open","full","departed","cancelled"].includes(String(activeTripOp?.tripStatus)) ? activeTripOp!.tripStatus : "open"));
    if (!matchedDriver && tripBookings[0]?.driverName) {
      const byName = drivers.find((d) => d.name === tripBookings[0].driverName);
      if (byName) setDispatchDriverId(byName.id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTripKey, activeTripOp?.vehicleId, activeTripOp?.driverId, activeTripOp?.capacity, activeTripOp?.driverPublished, activeTripOp?.tripStatus]);

  React.useEffect(() => { setDispatchError(""); }, [activeTripKey]);

  // Trip seat metrics
  const seatStats = useMemo(() => {
    let confirmedSeats = 0;
    let heldSeats = 0;
    const now = Date.now();
    for (const bk of tripBookings) {
      const qty = bookedSeats(bk);
      if (isConfirmedOrCompleted(bk.status)) {
        confirmedSeats += qty;
      } else if (isHoldingSeats(bk, now)) {
        heldSeats += qty;
      }
    }
    const capacity = Math.max(1, Number(dispatchCapacity) || 11);
    const remainingSeats = Math.max(0, capacity - confirmedSeats - heldSeats);
    return { capacity, confirmedSeats, heldSeats, remainingSeats, overCapacity: Math.max(0,confirmedSeats+heldSeats-capacity), unknownSeats:tripBookings.filter(b=>(isConfirmedOrCompleted(b.status)||isHoldingSeats(b,now))&&!bookedSeats(b)).length };
  }, [tripBookings, dispatchCapacity]);

  // Suggest only from configured, visible fleet; no automatic assignment or save.
  // Conservative planning buffer, not a measured journey duration. Includes midnight crossings.
  const [dispatchBufferHours,setDispatchBufferHours]=useState(6);
  const conflictFor=(vehicleId:string,driverId:string)=>{
    const start=Date.parse(selectedDate+"T"+selectedTime+":00+07:00");
    if(!Number.isFinite(start))return [];
    return Object.entries(tripOps).filter(([key,op])=>{
      if(key===activeTripKey||op.tripStatus==="cancelled"||String(op.tripStatus)==="completed")return false;
      if(!((vehicleId&&op.vehicleId===vehicleId)||(driverId&&op.driverId===driverId)))return false;
      const date=bookingDay(op.travelDate),time=bookingTime(op.departureTime);
      const at=Date.parse(date+"T"+time+":00+07:00");
      return !Number.isFinite(at)||Math.abs(at-start)<dispatchBufferHours*3600000;
    }).map(([,op])=>op);
  };
  const conflicts=conflictFor(dispatchVehicleId,dispatchDriverId);
  const suggestedVehicles = vehicles.filter(v=>!v.isHidden && Number.isInteger(v.capacity) && v.capacity>0 && v.capacity>=seatStats.confirmedSeats+seatStats.heldSeats && !conflictFor(v.id,"").length).sort((a,b)=>a.capacity-b.capacity||a.id.localeCompare(b.id));
  const suggestVehicle=()=>{const v=suggestedVehicles[0];if(!v||seatStats.unknownSeats)return;setDispatchVehicleId(v.id);setDispatchCapacity(v.capacity);setDispatchError("");showToast("Đã điền xe gợi ý. Kiểm tra lịch xe và tài xế trước khi lưu.");};
  const handleSaveTripConfig = async () => {
    if (busyAction) return;
    if (dispatchStatus==="open"||dispatchStatus==="full") {if(conflicts.length){setDispatchError("Xe hoặc tài xế có lịch trong khoảng đệm. Kiểm tra và đổi phân công trước khi lưu.");return;}}
    if (!Number.isInteger(dispatchCapacity)||dispatchCapacity<1||dispatchCapacity>45) {setDispatchError("Sức chứa phải là số nguyên từ 1 đến 45.");return;}
    if (dispatchStatus==="open"&&(seatStats.overCapacity||seatStats.unknownSeats)) {setDispatchError("Kiểm tra số ghế thực tế và vé chưa rõ số ghế trước khi mở chuyến.");return;}
    setBusyAction(true);
    setDispatchError("");
    try {
      const selectedVehicle = vehicles.find((v) => v.id === dispatchVehicleId);
      const selectedDriver = drivers.find((d) => d.id === dispatchDriverId);
      const saved = await adminSaveTripConfigApi({
        tripKey: activeTripKey,
        travelDate: selectedDate,
        routeSelection: selectedRoute,
        departureTime: selectedTime,
        capacity: Math.max(1, Number(dispatchCapacity) || 11),
        vehicleId: selectedVehicle?.id || "",
        vehiclePlate: selectedVehicle?.plate || selectedDriver?.plate || "",
        driverId: selectedDriver?.id || "",
        driverName: selectedDriver?.name || "",
        driverPhone: selectedDriver?.phone || "",
        driverPublished: dispatchPublished,
        tripStatus: dispatchStatus,
      });
      setSavedVisibility(prev => ({...prev,[activeTripKey]:{value:saved.tripOp.driverPublished,updatedAt:saved.tripOp.updatedAt}}));
      await onRefreshServerState();
      showToast("Đã lưu điều phối xe, tài xế & sức chứa chuyến (giữ nguyên toàn bộ vé khách).");
    } catch (err: any) {
      setDispatchError(err?.message || "Không lưu được điều phối. Vui lòng thử lại.");
      showToast("Lỗi lưu điều phối: " + (err?.message || "Thử lại"));
    } finally {
      setBusyAction(false);
    }
  };

  const getPublished = (grp: (typeof upcoming24h)[number]) => {
    const key = buildTripKey(grp.travelDate, grp.routeSelection, grp.departureTime);
    const op = tripOps[key];
    const saved = savedVisibility[key];
    if (saved && (!op?.updatedAt || (saved.updatedAt || "") >= op.updatedAt)) return saved.value;
    return op?.driverPublished ?? grp.driverPublished;
  };

  const toggleTripVisibility = async (grp: (typeof upcoming24h)[number]) => {
    const key = buildTripKey(grp.travelDate, grp.routeSelection, grp.departureTime);
    const publish = !getPublished(grp);
    setBusyAction(true);
    setDispatchError("");
    try {
      const saved = await adminSaveTripConfigApi({tripKey:key,travelDate:grp.travelDate,routeSelection:normalizeRouteCanon(grp.routeSelection),departureTime:grp.departureTime,driverPublished:publish});
      setSavedVisibility(prev=>({...prev,[key]:{value:saved.tripOp.driverPublished,updatedAt:saved.tripOp.updatedAt}}));
      if (key === activeTripKey) setDispatchPublished(saved.tripOp.driverPublished);
      await onRefreshServerState();
      showToast(publish ? "Đã công bố thông tin xe/tài xế cho khách." : "Đã ẩn thông tin xe/tài xế với khách.");
    } catch (err:any) {
      setDispatchError(err?.message || "Không đổi được chế độ hiển thị.");
      showToast("Lỗi: " + (err?.message || "Không đổi được chế độ hiển thị."));
    } finally {setBusyAction(false);}
  };

  const openConfirmPaymentModal = (bk: Booking) => {
    const related = bk.roundTripGroupId
      ? bookings.filter((x) => x.roundTripGroupId === bk.roundTripGroupId)
      : [bk];
    const unconfirmed = related.filter(
      (x) => !isConfirmedOrCompleted(x.status) && normalizeBookingStatus(x.status) !== "cancelled"
    );
    const targets = unconfirmed.length > 0 ? unconfirmed : [bk];
    setConfirmTarget(bk);
    setConfirmLegs(targets);
    setSelectedConfirmIds(targets.map((t) => t.id));
    setTxCode(bk.transactionCode || "");setManualVerified(false);
    // Never prefill a presumed 50% deposit for a manual reconciliation.
    // Use an amount already recorded; otherwise require the operator to enter the actual receipt.
    setActualAmount(Number(bk.actualAmountReceived || bk.depositAmount || 0));
    setBankReceivedAt(bk.bankReceivedAt || new Date().toISOString().slice(0, 16));
    setTxNote("");
    setTxError("");
  };

  React.useEffect(() => {
    if (!initialPaymentBookingId) return;
    const target = bookings.find((item) => item.id === initialPaymentBookingId);
    if (!target) return;
    openConfirmPaymentModal(target);
    onPaymentRequestConsumed?.();
  }, [initialPaymentBookingId, bookings]);

  const handleConfirmPaymentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!txCode.trim()&&!manualVerified) {
      setTxError("Nhập mã giao dịch hoặc tích xác nhận đã đối chiếu tiền thực nhận.");
      return;
    }
    if (actualAmount <= 0) {
      setTxError("Số tiền thực nhận phải lớn hơn 0đ.");
      return;
    }
    if (selectedConfirmIds.length === 0) {
      setTxError("Vui lòng chọn ít nhất 1 vé để đối soát.");
      return;
    }
    setBusyAction(true);
    setTxError("");
    try {
      const res = await adminConfirmPaymentApi({
        bookingIds: selectedConfirmIds,
        transactionCode: txCode.trim(),manualVerified,
        actualAmountReceived: Number(actualAmount),
        bankReceivedAt: bankReceivedAt ? new Date(bankReceivedAt).toISOString() : undefined,
        operatorNotes: txNote.trim() || undefined,
      });
      await onRefreshServerState();
      showToast(res.allocation.reason || "Đã đối soát ngân hàng & xác nhận vé thành công.");
      setConfirmTarget(null);
    } catch (err: any) {
      setTxError(err?.message || "Không thể xác nhận thanh toán.");
    } finally {
      setBusyAction(false);
    }
  };

  const handleSetOperationalStatus = async (bookingId: string, status: Booking["status"]) => {
    setBusyAction(true);
    try {
      await adminSetBookingStatusApi({ bookingId, status });
      await onRefreshServerState();
      showToast(
        status === "no_show"
          ? "Đã đánh dấu Không đến (không tính vào hoàn thành/doanh thu)."
          : status === "completed"
            ? "Đã xác nhận hoàn thành chuyến đi."
            : "Đã cập nhật trạng thái vé."
      );
    } catch (err: any) {
      showToast("Lỗi cập nhật: " + (err?.message || "Thử lại"));
    } finally {
      setBusyAction(false);
    }
  };

  const openCancelModal = (bk: Booking) => {
    setCancelTarget(bk);
    setCancelAction("auto");
    setRescheduleDate(bk.travelDate);
    setRescheduleTime(bk.departureTime || "07:00");
    setCancelNote("");
    setCancelError("");
  };

  const handleCancelSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cancelTarget) return;
    setBusyAction(true);
    setCancelError("");
    try {
      await adminProcessCancelApi({
        bookingId: cancelTarget.id,
        action: cancelAction,
        newTravelDate: cancelAction === "reschedule_free" ? rescheduleDate : undefined,
        newDepartureTime: cancelAction === "reschedule_free" ? rescheduleTime : undefined,
        note: cancelNote.trim() || undefined,
      });
      await onRefreshServerState();
      showToast("Đã xử lý hủy/bảo lưu/đổi vé theo đúng chính sách.");
      setCancelTarget(null);
    } catch (err: any) {
      setCancelError(err?.message || "Không thể xử lý hủy/đổi vé.");
    } finally {
      setBusyAction(false);
    }
  };

  const handleManualSurchargeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!surchargeTarget) return;
    setBusyAction(true);
    try {
      await adminSetSurchargeApi({
        bookingId: surchargeTarget.id,
        pickupSurcharge: Math.max(0, Number(pickupFeeInput) || 0),
        dropoffSurcharge: Math.max(0, Number(dropoffFeeInput) || 0),
        note: surchargeNote.trim() || undefined,
      });
      await onRefreshServerState();
      showToast("Đã chốt phụ phí đón/trả và cập nhật tổng vé.");
      setSurchargeTarget(null);
    } catch (err: any) {
      showToast("Lỗi chốt phụ phí: " + (err?.message || "Thử lại"));
    } finally {
      setBusyAction(false);
    }
  };

  const handleReviewPassengerChange = async (
    bookingId: string,
    decision: "approve" | "reject"
  ) => {
    setBusyAction(true);
    try {
      await adminReviewPassengerChangeApi({
        bookingId,
        decision,
        rejectionReason: decision === "reject" ? "Admin từ chối yêu cầu đổi thông tin" : undefined,
      });
      await onRefreshServerState();
      showToast(decision === "approve" ? "Đã duyệt đổi tên/SĐT khách đi." : "Đã từ chối yêu cầu đổi thông tin.");
    } catch (err: any) {
      showToast("Lỗi duyệt yêu cầu: " + (err?.message || "Thử lại"));
    } finally {
      setBusyAction(false);
    }
  };

  return (
    <div className="space-y-6 text-left">
      {toast && (
        <div className="fixed top-20 right-4 z-50 bg-stone-900 text-white px-4 py-3 rounded-2xl shadow-xl border border-emerald-500 text-xs font-bold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {/* A. Upcoming 24h Trips for Admin */}
      <div className="bg-gradient-to-br from-emerald-50 to-amber-50/40 border border-emerald-200 rounded-2xl p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BellRing className="w-5 h-5 text-emerald-700" />
            <div>
              <h3 className="text-sm font-black text-[#1b4332] uppercase">
                Danh sách chuyến sắp chạy trong 24 giờ tới ({upcoming24h.length} chuyến)
              </h3>
              <p className="text-[11px] text-stone-600">
                Bấm vào chuyến để kiểm tra danh sách hành khách, phân công xe/tài xế và công bố cho khách.
              </p>
            </div>
          </div>
        </div>

        {upcoming24h.length === 0 ? (
          <p className="text-xs text-stone-500 italic">
            Chưa có chuyến nào có khách trong 24 giờ tới.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {upcoming24h.map((grp) => (
              <div
                key={grp.tripKey}
                className="bg-white rounded-xl border border-emerald-200 p-3.5 space-y-2 shadow-2xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono font-black text-xs text-[#1b4332] bg-emerald-100 px-2 py-0.5 rounded-md">
                    {grp.travelDate} · {grp.departureTime}
                  </span>
                  <span className="text-[10px] font-bold text-amber-800 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200">
                    {grp.minutesUntilDeparture <= 0
                      ? "Đang khởi hành"
                      : `Còn ${Math.floor(grp.minutesUntilDeparture / 60)}g ${grp.minutesUntilDeparture % 60}p`}
                  </span>
                </div>
                <p className="text-xs font-extrabold text-stone-900">{grp.routeSelection}</p>
                <p className="text-[11px] text-stone-600">
                  <strong>{grp.bookings.length}</strong> đơn · <strong>{grp.totalSeats}</strong> ghế ·{" "}
                  {grp.driverName ? `LX ${grp.driverName} (${grp.vehiclePlate || ""})` : "Chưa gán xe/tài xế"}
                </p>
                <div className="flex items-center justify-between pt-1 border-t border-stone-100">
                  <button type="button" disabled={busyAction} onClick={() => void toggleTripVisibility(grp)} aria-pressed={getPublished(grp)} title={getPublished(grp) ? "Ẩn thông tin xe và tài xế" : "Công bố thông tin xe và tài xế"} className={`px-2 py-1 rounded-lg border text-[10px] font-bold disabled:opacity-50 ${getPublished(grp) ? "text-emerald-800 bg-emerald-50 border-emerald-300" : "text-amber-800 bg-amber-50 border-amber-300"}`}>{getPublished(grp) ? "Ẩn thông tin xe/TX" : "Hiện thông tin xe/TX"}</button>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedDate(grp.travelDate);
                      setSelectedRoute(normalizeRouteCanon(grp.routeSelection));
                      setSelectedTime(grp.departureTime);
                      window.requestAnimationFrame(() => dispatchSection.current?.scrollIntoView({behavior:"smooth",block:"start"}));
                    }}
                    className="px-2.5 py-1 bg-[#1b4332] text-white rounded-lg text-[10px] font-bold cursor-pointer hover:bg-emerald-800"
                  >
                    Điều phối
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* B. Issue & Verification Queue */}
      {issueQueue.length > 0 && (
        <div className="bg-amber-50/70 border border-amber-300 rounded-2xl p-5 space-y-3">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-amber-700" />
            <h3 className="text-sm font-black text-amber-950 uppercase">
              Hàng đợi đối chiếu & xử lý ({issueQueue.length} đơn)
            </h3>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            {issueQueue.map((bk) => {
              const meta = getBookingStatusMeta(bk.status, bk.paymentReported);
              const canonical = normalizeBookingStatus(bk.status, bk.paymentReported);
              return (
                <div
                  key={bk.id}
                  className="bg-white rounded-xl border border-amber-200 p-3.5 space-y-2.5 shadow-2xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="font-mono font-black text-xs text-[#1b4332]">
                        {bk.ticketCode || bk.id}
                      </span>{" "}
                      <span className="text-xs font-bold text-stone-900">· {bk.passengerName}</span>
                      <p className="text-[11px] text-stone-500">
                        {bk.passengerPhone} · {bk.routeSelection} · {bk.travelDate} {bk.departureTime} ({bk.seatCount || 1} ghế)
                      </p>
                    </div>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${meta.badgeClass}`}>
                      {meta.shortLabel}
                    </span>
                  </div>

                  {bk.paymentProofNote && (
                    <p className="text-[11px] text-stone-700 bg-stone-50 p-2 rounded-lg border border-stone-200">
                      💬 Khách ghi chú CK: "{bk.paymentProofNote}"
                    </p>
                  )}

                  {bk.paymentProofUrl && (
                    <a
                      href={bk.paymentProofUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-[11px] font-bold text-blue-700 underline"
                    >
                      <Eye className="w-3.5 h-3.5" /> Xem ảnh biên lai khách tải lên
                    </a>
                  )}

                  {bk.needsManualSurchargeCheck && (
                    <p className="text-[11px] font-bold text-rose-700">
                      ⚠ Điểm đón/trả ngoài vùng tự động — cần Admin chốt phụ phí.
                    </p>
                  )}

                  {bk.passengerChangeRequest?.status === "pending" && (
                    <div className="bg-indigo-50 border border-indigo-200 rounded-lg p-2.5 text-[11px] space-y-1.5">
                      <p className="font-bold text-indigo-950">
                        Yêu cầu đổi khách đi sang: {bk.passengerChangeRequest.requestedName} (
                        {bk.passengerChangeRequest.requestedPhone})
                      </p>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          disabled={busyAction}
                          onClick={() => handleReviewPassengerChange(bk.id, "approve")}
                          className="px-2.5 py-1 bg-emerald-600 text-white rounded-lg text-[10px] font-bold cursor-pointer"
                        >
                          Duyệt đổi
                        </button>
                        <button
                          type="button"
                          disabled={busyAction}
                          onClick={() => handleReviewPassengerChange(bk.id, "reject")}
                          className="px-2.5 py-1 bg-rose-600 text-white rounded-lg text-[10px] font-bold cursor-pointer"
                        >
                          Từ chối
                        </button>
                      </div>
                    </div>
                  )}

                  <div className="flex flex-wrap gap-2 pt-1">
                    {(canonical === "awaiting_payment" || canonical === "pending_admin_confirmation" || canonical === "payment_invalid") && (
                      <button
                        type="button"
                        disabled={busyAction}
                        onClick={() => openConfirmPaymentModal(bk)}
                        className="px-3 py-1.5 bg-[#1b4332] hover:bg-emerald-800 text-white rounded-lg text-[11px] font-bold cursor-pointer disabled:opacity-50"
                      >
                        {canonical === "awaiting_payment" ? "Xác nhận đã thu cọc" : "Đối chiếu & Xác nhận vé"}
                      </button>
                    )}
                    {bk.needsManualSurchargeCheck && (
                      <button
                        type="button"
                        onClick={() => {
                          setSurchargeTarget(bk);
                          setPickupFeeInput(bk.pickupSurcharge || 0);
                          setDropoffFeeInput(bk.dropoffSurcharge || 0);
                          setSurchargeNote("");
                        }}
                        className="px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-[11px] font-bold cursor-pointer"
                      >
                        Chốt phụ phí
                      </button>
                    )}
                    {canonical === "payment_invalid" && (
                      <button
                        type="button"
                        onClick={() => openCancelModal(bk)}
                        className="px-3 py-1.5 bg-stone-100 hover:bg-stone-200 text-stone-800 rounded-lg text-[11px] font-bold cursor-pointer"
                      >
                        Hoàn/Hủy vé
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* C. Trip Dispatch & Passenger Manifest */}
      <div ref={dispatchSection} className="scroll-mt-24 bg-white rounded-2xl border border-stone-200 shadow-sm p-5 sm:p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-stone-100 pb-4">
          <div>
            <span className="text-[10px] font-black uppercase tracking-wider text-emerald-800 bg-emerald-100 px-2.5 py-0.5 rounded-full">
              ĐIỀU PHỐI CHUYẾN & DANH SÁCH HÀNH KHÁCH
            </span>
            <h3 className="text-lg font-black text-[#1b4332] mt-1">
              Sức chứa linh hoạt · Phân công Xe/Tài xế · Bảng hành khách
            </h3>
          </div>

          <div className="flex flex-wrap gap-2">
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="px-3 py-2 rounded-xl border border-stone-300 text-xs font-bold bg-stone-50"
            />
            <select
              value={selectedRoute}
              onChange={(e) => setSelectedRoute(e.target.value)}
              className="px-3 py-2 rounded-xl border border-stone-300 text-xs font-bold bg-stone-50"
            >
              <option value="Hà Nội ➔ Mộc Châu">Hà Nội ➔ Mộc Châu</option>
              <option value="Mộc Châu ➔ Hà Nội">Mộc Châu ➔ Hà Nội</option>
            </select>
            <select
              value={selectedTime}
              onChange={(e) => setSelectedTime(e.target.value)}
              className="px-3 py-2 rounded-xl border border-stone-300 text-xs font-mono font-bold bg-stone-50"
            >
              {scheduleTimes.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Live Capacity Metrics */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="p-3 rounded-xl bg-stone-50 border border-stone-200">
            <span className="text-[10px] font-bold text-stone-500 uppercase">Sức chứa chuyến</span>
            <p className="text-xl font-black font-mono text-stone-900 mt-0.5">{seatStats.capacity} ghế</p>
          </div>
          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200">
            <span className="text-[10px] font-bold text-emerald-800 uppercase">Đã xác nhận</span>
            <p className="text-xl font-black font-mono text-emerald-700 mt-0.5">{seatStats.confirmedSeats} ghế</p>
          </div>
          <div className="p-3 rounded-xl bg-amber-50 border border-amber-200">
            <span className="text-[10px] font-bold text-amber-800 uppercase">Đang giữ chỗ</span>
            <p className="text-xl font-black font-mono text-amber-700 mt-0.5">{seatStats.heldSeats} ghế</p>
          </div>
          <div className="p-3 rounded-xl bg-blue-50 border border-blue-200">
            <span className="text-[10px] font-bold text-blue-800 uppercase">Còn lại</span>
            <p className="text-xl font-black font-mono text-blue-700 mt-0.5">{seatStats.remainingSeats} ghế</p>
          </div>
        </div>

        {(seatStats.overCapacity>0||seatStats.unknownSeats>0)&&<p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-bold text-red-800">{seatStats.overCapacity>0?`Vượt sức chứa ${seatStats.overCapacity} ghế. `:""}{seatStats.unknownSeats>0?`${seatStats.unknownSeats} đơn chưa rõ số ghế. `:""}Kiểm tra lại trước khi mở chuyến.</p>}
        {/* Vehicle & Driver Assignment Bar (preserves passengers, codes, deposits, statuses) */}
        <div className="bg-stone-50 border border-stone-200 rounded-2xl p-4 space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <div>
              <label className="text-[10px] font-black text-stone-600 uppercase block mb-1">
                Xe phân công
              </label>
              <select
                value={dispatchVehicleId}
                onChange={(e) => {
                  const vid = e.target.value;
                  setDispatchVehicleId(vid);
                  const found = vehicles.find((v) => v.id === vid);
                  if (found) setDispatchCapacity(found.capacity);
                }}
                className="w-full px-3 py-2 rounded-xl border border-stone-300 bg-white text-xs font-bold"
              >
                <option value="">-- Chọn xe --</option>
                {vehicles
                  .filter((v) => !v.isHidden || v.id === dispatchVehicleId)
                  .map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.model} ({v.plate} · {v.capacity} chỗ){v.isHidden ? " [Đang ẩn]" : ""}
                    </option>
                  ))}
              </select>
            </div>

            <div>
              <label className="text-[10px] font-black text-stone-600 uppercase block mb-1">
                Tài xế phân công
              </label>
              <select
                value={dispatchDriverId}
                onChange={(e) => setDispatchDriverId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-stone-300 bg-white text-xs font-bold"
              >
                <option value="">-- Chọn tài xế --</option>
                {drivers
                  .filter((d) => !d.isHidden || d.id === dispatchDriverId)
                  .map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name} ({d.phone}){d.isHidden ? " [Đang ẩn]" : ""}
                    </option>
                  ))}
              </select>
            </div>

            <div>
              <label className="text-[10px] font-black text-stone-600 uppercase block mb-1">
                Sức chứa thực tế (ghế)
              </label>
              <input
                type="number"
                min={1}
                max={45}
                value={dispatchCapacity}
                onChange={(e) => setDispatchCapacity(Math.max(1, Number(e.target.value) || 1))}
                className="w-full px-3 py-2 rounded-xl border border-stone-300 bg-white text-xs font-mono font-black"
              />
            </div>

            <div>
              <label className="text-[10px] font-black text-stone-600 uppercase block mb-1">
                Trạng thái chuyến
              </label>
              <select
                value={dispatchStatus}
                onChange={(e) => setDispatchStatus(e.target.value as TripOperationConfig["tripStatus"])}
                className="w-full px-3 py-2 rounded-xl border border-stone-300 bg-white text-xs font-bold"
              >
                <option value="open">Đang mở / Dự kiến chạy</option>
                <option value="full">Đã đủ chỗ</option>
                <option value="departed">Đang khởi hành</option>
                <option value="cancelled">Đã hủy chuyến</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-stone-200">
            <label className="flex items-center gap-2 text-xs font-bold text-stone-800 cursor-pointer">
              <input
                type="checkbox"
                checked={dispatchPublished}
                onChange={(e) => setDispatchPublished(e.target.checked)}
                className="w-4 h-4 accent-emerald-700"
              />
              {dispatchPublished ? (
                <span className="inline-flex items-center gap-1 text-emerald-800">
                  <Eye className="w-3.5 h-3.5" /> Đang CÔNG BỐ thông tin xe & tài xế cho khách xem
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-stone-600">
                  <EyeOff className="w-3.5 h-3.5" /> Đang ẨN thông tin xe & tài xế với khách (chỉ Admin xem)
                </span>
              )}
            </label>

            <button
              type="button"
              disabled={busyAction}
              onClick={handleSaveTripConfig}
              className="px-4 py-2 bg-[#1b4332] hover:bg-emerald-800 text-white rounded-xl text-xs font-black uppercase tracking-wide cursor-pointer disabled:opacity-50"
            >
              Lưu điều phối chuyến
            </button>
          </div>
          {dispatchError && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-bold text-red-800">{dispatchError}</p>}
          <p className="text-[11px] text-stone-500">
            Lưu ý: Khi đổi xe hoặc tài xế cho chuyến, toàn bộ danh sách hành khách, mã vé, tiền cọc và trạng thái vé được giữ nguyên.
          </p>
        </div>

        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 space-y-2"><p className="font-bold text-xs text-emerald-900">Gợi ý xe theo số ghế đã xác nhận và đang giữ</p><p className="text-xs text-stone-700">{seatStats.unknownSeats?"Cần bổ sung số ghế trước khi gợi ý.":suggestedVehicles.length?`${suggestedVehicles[0].model} · ${suggestedVehicles[0].plate} · ${suggestedVehicles[0].capacity} ghế`:"Chưa có xe phù hợp trong danh mục."}</p><p className="text-[11px] text-stone-600">Loại xe ẩn và xe có lịch trong khoảng đệm hai chiều, kể cả qua ngày. Đây là khoảng đệm do điều hành viên chọn, không phải thời gian di chuyển đo thực tế. Chỉ kiểm tra lịch đã lưu trong danh mục chuyến limousine.</p><label className="flex flex-wrap items-center gap-2 text-xs font-bold">Khoảng đệm mỗi phía (giờ)<select value={dispatchBufferHours} onChange={e=>setDispatchBufferHours(Number(e.target.value))} className="min-h-[44px] border rounded-lg px-2 bg-white">{[4,5,6,7,8,10,12].map(h=><option key={h} value={h}>{h} giờ</option>)}</select></label>{conflicts.length>0&&<div role="alert" className="rounded-lg bg-red-50 border border-red-200 p-2 text-xs text-red-900"><b>Trùng lịch xe/tài xế trong khoảng đệm:</b>{conflicts.map(op=><p key={op.tripKey}>{op.travelDate} · {op.departureTime} · {op.routeSelection} · {op.vehiclePlate||op.vehicleId} · {op.driverName||op.driverId}</p>)}</div>}<button type="button" disabled={busyAction||!!seatStats.unknownSeats||!suggestedVehicles.length} onClick={suggestVehicle} className="min-h-[44px] px-3 rounded-xl bg-emerald-900 text-white text-xs font-bold disabled:opacity-50">Dùng xe gợi ý</button></div>
        {/* Passenger Manifest List */}
        {tripBookings.length === 0 ? (
          <div className="p-8 text-center border border-dashed border-stone-200 rounded-2xl text-xs text-stone-500">
            Chưa có khách đặt vé trên chuyến {selectedRoute} ({selectedTime} ngày {selectedDate}).
          </div>
        ) : (
          <div className="space-y-3">
            {tripBookings.map((bk) => {
              const meta = getBookingStatusMeta(bk.status, bk.paymentReported);
              const canonical = normalizeBookingStatus(bk.status, bk.paymentReported);
              const expired = isHoldExpired(bk);
              const deposit = Number(bk.depositAmount ?? bk.actualAmountReceived ?? 0);
              const remaining = Math.max(0, (bk.totalPrice || 0) - deposit);
              const phoneDigits = (bk.passengerPhone || "").replace(/[^0-9+]/g, "");
              const addrSummary = `Đón: ${bk.pickupPoint} | Trả: ${bk.dropoffPoint}`;

              return (
                <div
                  key={bk.id}
                  className="border border-stone-200 rounded-2xl p-4 bg-white hover:border-emerald-300 transition-colors space-y-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono font-black text-xs bg-emerald-100 text-[#1b4332] px-2 py-0.5 rounded-md">
                          {bk.ticketCode || bk.id}
                        </span>
                        <span className="font-black text-sm text-stone-900">{bk.passengerName}</span>
                        <span className="font-mono text-xs font-bold text-stone-600">{bk.passengerPhone}</span>
                        {bk.roundTripGroupId && (
                          <span className="text-[10px] font-bold bg-indigo-50 text-indigo-800 px-2 py-0.5 rounded-full">
                            Khứ hồi ({bk.legType === "return" ? "Chiều về" : "Chiều đi"})
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-stone-700">
                        <strong>Số ghế:</strong> {bookedSeats(bk)||"Chưa rõ"} ·{" "}
                        <strong>Đón:</strong> {bk.pickupPoint} → <strong>Trả:</strong> {bk.dropoffPoint}
                      </p>
                    </div>

                    <div className="text-right space-y-1">
                      <span className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold ${meta.badgeClass}`}>
                        {expired && canonical === "awaiting_payment" ? "Hết hạn giữ chỗ 10p" : meta.shortLabel}
                      </span>
                      <p className="text-xs font-mono">
                        Đã cọc: <strong className="text-emerald-700">{deposit.toLocaleString()}đ</strong> · Còn thu:{" "}
                        <strong className="text-red-700">{remaining.toLocaleString()}đ</strong>
                      </p>
                    </div>
                  </div>

                  {/* Quick Actions Row */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-stone-100">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <a
                        href={`tel:${phoneDigits}`}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-900 rounded-lg text-[11px] font-bold border border-emerald-200"
                      >
                        <PhoneCall className="w-3.5 h-3.5" /> Gọi điện
                      </a>
                      <button
                        type="button"
                        onClick={() => copyText(`ph_${bk.id}`, bk.passengerPhone)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-stone-100 hover:bg-stone-200 text-stone-800 rounded-lg text-[11px] font-bold cursor-pointer"
                      >
                        <Copy className="w-3.5 h-3.5" />
                        {copiedKey === `ph_${bk.id}` ? "Đã chép SĐT" : "Chép SĐT"}
                      </button>
                      <a
                        href={`https://zalo.me/${phoneDigits.replace(/^\+84/, "0")}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-sky-50 hover:bg-sky-100 text-sky-900 rounded-lg text-[11px] font-bold border border-sky-200"
                      >
                        <MessageCircle className="w-3.5 h-3.5" /> Zalo khách
                      </a>
                      <button
                        type="button"
                        onClick={() => setViewTicket(bk)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-stone-100 hover:bg-stone-200 text-stone-800 rounded-lg text-[11px] font-bold cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" /> Xem vé
                      </button>
                      <button
                        type="button"
                        onClick={() => copyText(`addr_${bk.id}`, addrSummary)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-stone-100 hover:bg-stone-200 text-stone-800 rounded-lg text-[11px] font-bold cursor-pointer"
                      >
                        <MapPin className="w-3.5 h-3.5" />
                        {copiedKey === `addr_${bk.id}` ? "Đã chép địa chỉ" : "Chép đón/trả"}
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {!isConfirmedOrCompleted(bk.status) && canonical !== "cancelled" && canonical !== "no_show" && (
                        <button
                          type="button"
                          onClick={() => openConfirmPaymentModal(bk)}
                          className="px-3 py-1.5 bg-[#1b4332] hover:bg-emerald-800 text-white rounded-lg text-[11px] font-bold cursor-pointer"
                        >
                          Xác nhận thu cọc
                        </button>
                      )}
                      {canonical === "confirmed" && (
                        <>
                          <button
                            type="button"
                            disabled={busyAction}
                            onClick={() => handleSetOperationalStatus(bk.id, "completed")}
                            className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-[11px] font-bold cursor-pointer"
                          >
                            Hoàn thành
                          </button>
                          <button
                            type="button"
                            disabled={busyAction}
                            onClick={() => handleSetOperationalStatus(bk.id, "no_show")}
                            className="px-3 py-1.5 bg-stone-600 hover:bg-stone-700 text-white rounded-lg text-[11px] font-bold cursor-pointer"
                          >
                            Không đến
                          </button>
                        </>
                      )}
                      {canonical !== "cancelled" && canonical !== "completed" && canonical !== "no_show" && (
                        <button
                          type="button"
                          onClick={() => openCancelModal(bk)}
                          className="px-3 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-200 rounded-lg text-[11px] font-bold cursor-pointer"
                        >
                          Hủy / Bảo lưu
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Confirm Payment Modal */}
      {confirmTarget && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs z-[140] flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full overflow-hidden shadow-2xl border border-stone-200">
            <div className="bg-[#1b4332] text-white p-5 flex items-start justify-between">
              <div>
                <h4 className="text-base font-black">Đối chiếu ngân hàng & Xác nhận vé</h4>
                <p className="text-xs text-emerald-100 mt-0.5">
                  Chỉ xác nhận sau khi đã kiểm tra biến động số dư MB Bank 567866663456.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setConfirmTarget(null)}
                className="p-1.5 rounded-full bg-white/10 hover:bg-white/20 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleConfirmPaymentSubmit} className="p-5 space-y-4 max-h-[80vh] overflow-y-auto">
              {confirmLegs.length > 1 && (
                <div className="bg-indigo-50 border border-indigo-200 rounded-xl p-3 space-y-2">
                  <p className="text-xs font-black text-indigo-950">
                    Đơn khứ hồi gồm {confirmLegs.length} chiều — hệ thống sẽ đối chiếu số tiền thực nhận theo từng chiều:
                  </p>
                  {confirmLegs.map((leg) => (
                    <label key={leg.id} className="flex items-center gap-2 text-xs font-semibold text-stone-800">
                      <input
                        type="checkbox"
                        checked={selectedConfirmIds.includes(leg.id)}
                        onChange={(e) => {
                          setSelectedConfirmIds((prev) =>
                            e.target.checked ? [...prev, leg.id] : prev.filter((id) => id !== leg.id)
                          );
                        }}
                      />
                      <span>
                        {leg.ticketCode} ({leg.routeSelection} · {leg.travelDate} {leg.departureTime}) — Cọc yêu cầu{" "}
                        {Math.round((leg.totalPrice || 0) * 0.5).toLocaleString()}đ
                      </span>
                    </label>
                  ))}
                </div>
              )}

              {confirmTarget.paymentProofUrl && (
                <div className="space-y-1">
                  <span className="text-[11px] font-bold text-stone-600 block">Ảnh biên lai khách gửi:</span>
                  <img
                    src={confirmTarget.paymentProofUrl}
                    alt="Biên lai khách hàng"
                    className="max-h-40 rounded-xl border border-stone-200 object-contain"
                  />
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-bold text-stone-700 block mb-1">
                    Mã giao dịch ngân hàng
                  </label>
                  <input
                    type="text"
                    required={!manualVerified}
                    value={txCode}
                    onChange={(e) => setTxCode(e.target.value)}
                    placeholder="VD: FT26334..."
                    className="w-full px-3 py-2.5 border border-stone-300 rounded-xl text-xs font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-stone-700 block mb-1">
                    Số tiền thực nhận (VNĐ) *
                  </label>
                  <p className="text-[10px] text-stone-500 mb-1">Nhập đúng số tiền đã thực nhận theo sao kê; hệ thống không tự lấy 50% giá vé làm tiền cọc.</p>
                  <input
                    type="number"
                    required
                    min={1}
                    step={1}
                    value={actualAmount}
                    onChange={(e) => setActualAmount(Number(e.target.value) || 0)}
                    className="w-full px-3 py-2.5 border border-stone-300 rounded-xl text-xs font-mono font-bold"
                  />
                </div>
              </div>

              <label className="flex gap-2 items-start text-xs font-bold text-emerald-900 rounded-xl bg-emerald-50 p-3"><input type="checkbox" checked={manualVerified} onChange={e=>setManualVerified(e.target.checked)}/> Tôi đã kiểm tra sao kê và xác nhận tiền thực nhận. Nếu không có mã ngân hàng, lưu mã đối soát nội bộ.</label>
              <div>
                <label className="text-[11px] font-bold text-stone-700 block mb-1">
                  Thời điểm nhận tiền trên sao kê
                </label>
                <input
                  type="datetime-local"
                  value={bankReceivedAt}
                  onChange={(e) => setBankReceivedAt(e.target.value)}
                  className="w-full px-3 py-2.5 border border-stone-300 rounded-xl text-xs font-mono"
                />
              </div>

              <div>
                <label className="text-[11px] font-bold text-stone-700 block mb-1">
                  Ghi chú đối soát (tùy chọn)
                </label>
                <input
                  type="text"
                  value={txNote}
                  onChange={(e) => setTxNote(e.target.value)}
                  placeholder="VD: Đã khớp biến động MB Bank"
                  className="w-full px-3 py-2.5 border border-stone-300 rounded-xl text-xs"
                />
              </div>

              {txError && (
                <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 font-bold">
                  {txError}
                </div>
              )}

              <div className="flex gap-2 pt-2">
                <button
                  type="submit"
                  disabled={busyAction}
                  className="flex-1 py-3 bg-[#1b4332] hover:bg-emerald-800 text-white rounded-xl text-xs font-black uppercase cursor-pointer disabled:opacity-50"
                >
                  {busyAction ? "Đang xác nhận..." : "Xác nhận tiền đã vào TK"}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmTarget(null)}
                  className="px-4 py-3 bg-stone-100 text-stone-700 rounded-xl text-xs font-bold cursor-pointer"
                >
                  Đóng
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Cancel / 6-Month Reserve Modal */}
      {cancelTarget && (() => {
        const evalPolicy = evaluateCancelPolicy({
          travelDate: cancelTarget.travelDate,
          depositPaid: cancelTarget.depositAmount || 0,
          confirmedAt: cancelTarget.confirmedAt,
        });
        return (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-xs z-[140] flex items-center justify-center p-4">
            <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-stone-200 space-y-4">
              <div className="flex items-start justify-between">
                <div>
                  <h4 className="text-base font-black text-[#1b4332]">
                    Xử lý Hủy / Đổi / Bảo lưu vé
                  </h4>
                  <p className="text-xs text-stone-500">
                    Mã {cancelTarget.ticketCode || cancelTarget.id} · {cancelTarget.passengerName}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setCancelTarget(null)}
                  className="p-1.5 rounded-full hover:bg-stone-100 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs space-y-1">
                <p className="font-black text-amber-950">
                  Mức chính sách hiện tại ({evalPolicy.diffCalendarDays} ngày lịch VN trước khởi hành):
                </p>
                <p className="font-bold text-emerald-900">{evalPolicy.title}</p>
                <p className="text-stone-700">{evalPolicy.description}</p>
                {evalPolicy.canReserveSixMonths && evalPolicy.reservedCreditExpiresAt && (
                  <p className="text-indigo-900 font-bold">
                    Hạn bảo lưu 6 tháng đến: {evalPolicy.reservedCreditExpiresAt.slice(0, 10)} (
                    {evalPolicy.reservedCreditAmount.toLocaleString()}đ)
                  </p>
                )}
              </div>

              <form onSubmit={handleCancelSubmit} className="space-y-3">
                <div>
                  <label className="text-[11px] font-bold text-stone-700 block mb-1">
                    Hình thức xử lý
                  </label>
                  <select
                    value={cancelAction}
                    onChange={(e) => setCancelAction(e.target.value as any)}
                    className="w-full px-3 py-2.5 border border-stone-300 rounded-xl text-xs font-bold"
                  >
                    <option value="auto">Tự động theo chính sách ({evalPolicy.tier})</option>
                    <option value="refund">Hoàn 100% tiền cọc & Hủy vé</option>
                    <option value="reschedule_free">Đổi ngày/giờ miễn phí 01 lần</option>
                    <option value="reserve_6_months">Bảo lưu cọc 6 tháng & Hủy vé</option>
                    <option value="forfeit">Hủy vé – Không hoàn/không bảo lưu</option>
                  </select>
                </div>

                {cancelAction === "reschedule_free" && (
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[10px] font-bold text-stone-600 block mb-1">Ngày mới</label>
                      <input
                        type="date"
                        required
                        value={rescheduleDate}
                        onChange={(e) => setRescheduleDate(e.target.value)}
                        className="w-full px-3 py-2 border border-stone-300 rounded-xl text-xs font-bold"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-bold text-stone-600 block mb-1">Giờ mới</label>
                      <input
                        type="time"
                        required
                        value={rescheduleTime}
                        onChange={(e) => setRescheduleTime(e.target.value)}
                        className="w-full px-3 py-2 border border-stone-300 rounded-xl text-xs font-bold"
                      />
                    </div>
                  </div>
                )}

                <div>
                  <label className="text-[11px] font-bold text-stone-700 block mb-1">Ghi chú xử lý</label>
                  <input
                    type="text"
                    value={cancelNote}
                    onChange={(e) => setCancelNote(e.target.value)}
                    placeholder="VD: Khách báo qua Zalo..."
                    className="w-full px-3 py-2.5 border border-stone-300 rounded-xl text-xs"
                  />
                </div>

                {cancelError && (
                  <p className="text-xs text-rose-700 font-bold bg-rose-50 p-2 rounded-lg">{cancelError}</p>
                )}

                <div className="flex gap-2 pt-2">
                  <button
                    type="submit"
                    disabled={busyAction}
                    className="flex-1 py-2.5 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-black cursor-pointer disabled:opacity-50"
                  >
                    {busyAction ? "Đang xử lý..." : "Xác nhận xử lý"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setCancelTarget(null)}
                    className="px-4 py-2.5 bg-stone-100 text-stone-700 rounded-xl text-xs font-bold cursor-pointer"
                  >
                    Đóng
                  </button>
                </div>
              </form>
            </div>
          </div>
        );
      })()}

      {/* Manual Surcharge Modal */}
      {surchargeTarget && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs z-[140] flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-stone-200 space-y-4">
            <h4 className="text-base font-black text-[#1b4332]">
              Chốt phụ phí ngoài vùng ({surchargeTarget.ticketCode || surchargeTarget.id})
            </h4>
            <p className="text-xs text-stone-600">
              Đón: {surchargeTarget.pickupPoint} · Trả: {surchargeTarget.dropoffPoint}
            </p>
            <form onSubmit={handleManualSurchargeSubmit} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-bold text-stone-700 block mb-1">Phụ phí đón (VNĐ)</label>
                  <input
                    type="number"
                    min={0}
                    step={10000}
                    value={pickupFeeInput}
                    onChange={(e) => setPickupFeeInput(Number(e.target.value) || 0)}
                    className="w-full px-3 py-2 border border-stone-300 rounded-xl text-xs font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-stone-700 block mb-1">Phụ phí trả (VNĐ)</label>
                  <input
                    type="number"
                    min={0}
                    step={10000}
                    value={dropoffFeeInput}
                    onChange={(e) => setDropoffFeeInput(Number(e.target.value) || 0)}
                    className="w-full px-3 py-2 border border-stone-300 rounded-xl text-xs font-mono font-bold"
                  />
                </div>
              </div>
              <input
                type="text"
                value={surchargeNote}
                onChange={(e) => setSurchargeNote(e.target.value)}
                placeholder="Ghi chú khoảng cách / thỏa thuận khách"
                className="w-full px-3 py-2 border border-stone-300 rounded-xl text-xs"
              />
              <div className="flex gap-2">
                <button
                  type="submit"
                  disabled={busyAction}
                  className="flex-1 py-2.5 bg-[#1b4332] text-white rounded-xl text-xs font-black cursor-pointer"
                >
                  Lưu phụ phí & Cập nhật tổng vé
                </button>
                <button
                  type="button"
                  onClick={() => setSurchargeTarget(null)}
                  className="px-4 py-2.5 bg-stone-100 rounded-xl text-xs font-bold cursor-pointer"
                >
                  Đóng
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Quick E-Ticket Modal */}
      {viewTicket && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs z-[140] flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-stone-200 space-y-3">
            <div className="flex justify-between items-start border-b border-stone-100 pb-3">
              <div>
                <span className="text-[10px] font-black text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded">
                  VÉ ĐIỆN TỬ QT LIMOUSINE
                </span>
                <h4 className="text-lg font-mono font-black text-[#1b4332] mt-1">
                  {viewTicket.ticketCode || viewTicket.id}
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setViewTicket(null)}
                className="p-1.5 rounded-full hover:bg-stone-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="text-xs space-y-1.5 text-stone-700">
              <p><strong>Khách hàng:</strong> {viewTicket.passengerName} ({viewTicket.passengerPhone})</p>
              <p><strong>Hành trình:</strong> {viewTicket.routeSelection}</p>
              <p><strong>Khởi hành:</strong> {viewTicket.travelDate} lúc {viewTicket.departureTime}</p>
              <p><strong>Số ghế:</strong> {viewTicket.seatCount || viewTicket.seatNumbers?.length || 1} ghế</p>
              <p><strong>Điểm đón:</strong> {viewTicket.pickupPoint}</p>
              <p><strong>Điểm trả:</strong> {viewTicket.dropoffPoint}</p>
              <p><strong>Tổng tiền:</strong> {(viewTicket.totalPrice || 0).toLocaleString()}đ</p>
              <p><strong>Đã cọc:</strong> {(viewTicket.depositAmount || 0).toLocaleString()}đ · <strong>Còn thu:</strong> {Math.max(0, (viewTicket.totalPrice || 0) - (viewTicket.depositAmount || 0)).toLocaleString()}đ</p>
              <p><strong>Xe / Tài xế:</strong> {viewTicket.driverName || "Chưa gán"} ({viewTicket.vehiclePlate || "—"}) · {viewTicket.driverPublished ? "Đã công bố cho khách" : "Đang ẩn với khách"}</p>
              <p className="text-emerald-800 font-bold pt-1">⏰ Có mặt trước giờ xe chạy 30 phút</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
