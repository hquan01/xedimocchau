import React, { useMemo, useState } from "react";
import { Booking, type User as CustomerUser } from "../types";
import { doc, getDoc } from "firebase/firestore";
import { db } from "../firebase";
import { getDeviceId } from "../lib/firebaseUtils";
import {
  findMyDeviceBookings,
  isCompleteBookingPhone,
  normalizeBookingPhone,
  readDeviceBookingHistory,
  rememberDeviceBooking,
} from "../lib/deviceBookingHistory";
import {
  CalendarDays,
  MapPin,
  Ticket,
  Trash2,
  X,
  Printer,
  Info,
  Search,
  Clock,
  ShieldCheck,
  UserCheck,
  BellRing,
  Repeat,
  AlertTriangle,
} from "lucide-react";
import { motion } from "motion/react";
import { INITIAL_COMBOS } from "../data/combos";
import { getBookingStatusMeta, isHoldExpired, normalizeBookingStatus } from "../lib/bookingStatus";
import { evaluateCancelPolicy } from "../lib/cancelPolicy";
import { getCustomerTripReminders } from "../lib/tripReminders";
import { lookupBookingsApi, requestPassengerChangeApi } from "../lib/bookingApi";
import { STATIC_BANK_INFO } from "../lib/vietqrStatic";

interface BookingListProps {
  bookings: Booking[];
  allBookings?: Booking[];
  currentUser?: CustomerUser | null;
  isOpen: boolean;
  onClose: () => void;
  onOpenPayment?: (booking: Booking, related?: Booking[]) => void;
  onCancelBooking?: (id: string) => void; // Kept optional for backward compatibility; customer self-cancel is disabled
  onDeleteBooking?: (id: string) => void;
}

export default function BookingList({
  bookings,
  allBookings,
  currentUser,
  isOpen,
  onClose,
  onOpenPayment,
  onDeleteBooking,
}: BookingListProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [recoveryCode, setRecoveryCode] = useState("");
  const [recoveryError, setRecoveryError] = useState("");
  const [recovering, setRecovering] = useState(false);
  const [recovered, setRecovered] = useState<Booking[]>([]);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Passenger name/phone change request modal state
  const [changeTarget, setChangeTarget] = useState<Booking | null>(null);
  const [reqName, setReqName] = useState("");
  const [reqPhone, setReqPhone] = useState("");
  const [reqNote, setReqNote] = useState("");
  const [reqSubmitting, setReqSubmitting] = useState(false);
  const [reqFeedback, setReqFeedback] = useState("");

  const isSearchActive = searchQuery.trim().length > 0;
  const phoneComplete = isCompleteBookingPhone(searchQuery);
  const deviceHistory = [...recovered, ...readDeviceBookingHistory()];
  const authenticatedId = currentUser?.role === "customer" ? currentUser.id : undefined;

  const combinedResults = useMemo(() => {
    const base = findMyDeviceBookings(
      searchQuery,
      deviceHistory,
      bookings,
      allBookings || [],
      authenticatedId,
      getDeviceId()
    );
    const operatorMatches =
      currentUser?.role === "operator" && phoneComplete
        ? (allBookings || []).filter(
            (item) => normalizeBookingPhone(item.passengerPhone) === normalizeBookingPhone(searchQuery)
          )
        : [];
    for (const row of operatorMatches) {
      if (!base.some((x) => x.id === row.id)) base.push(row);
    }
    return base;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchQuery, recovered, bookings, allBookings, authenticatedId, currentUser?.role]);

  const reminders = useMemo(() => getCustomerTripReminders(combinedResults), [combinedResults]);

  if (!isOpen) return null;

  const recoverTicket = async () => {
    setRecoveryError("");
    if (!phoneComplete) {
      setRecoveryError("Vui lòng nhập đúng số điện thoại đặt vé (10 số) trước.");
      return;
    }
    const code = recoveryCode.trim().replace(/^#/, "");
    if (!code) {
      setRecoveryError("Vui lòng nhập mã đặt vé (VD: QT20261130001).");
      return;
    }
    setRecovering(true);
    try {
      try {
        const res = await lookupBookingsApi({ ticketCode: code, phone: searchQuery });
        if (res.bookings?.length) {
          for (const b of res.bookings) rememberDeviceBooking(b);
          setRecovered((prev) => {
            const ids = new Set(res.bookings.map((x) => x.id));
            return [...res.bookings, ...prev.filter((p) => !ids.has(p.id))];
          });
          setRecoveryCode("");
          return;
        }
      } catch {
        // Fallback to direct Firestore doc read for legacy tickets
      }

      const alternatives = [code, ...(code.toLowerCase() !== code ? [code.toLowerCase()] : [])];
      let found: Booking | null = null;
      for (const candidate of alternatives) {
        const result = await getDoc(doc(db, "bookings", candidate));
        if (result.exists()) {
          found = { ...result.data(), id: result.id } as Booking;
          break;
        }
      }
      if (!found || normalizeBookingPhone(found.passengerPhone) !== normalizeBookingPhone(searchQuery)) {
        setRecoveryError("Không tìm thấy vé khớp với SĐT và mã vé đã nhập.");
        return;
      }
      rememberDeviceBooking(found);
      setRecovered((prev) => [found!, ...prev.filter((b) => b.id !== found!.id)]);
      setRecoveryCode("");
    } catch {
      setRecoveryError("Không tra cứu được vé lúc này. Vui lòng thử lại hoặc liên hệ Zalo 0971050324.");
    } finally {
      setRecovering(false);
    }
  };

  const handleSubmitPassengerChange = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!changeTarget || reqSubmitting) return;
    setReqFeedback("");
    setReqSubmitting(true);
    try {
      const res = await requestPassengerChangeApi({
        bookingId: changeTarget.id,
        requestedName: reqName,
        requestedPhone: reqPhone,
        note: reqNote,
        verifyPhone: changeTarget.passengerPhone,
      });
      rememberDeviceBooking(res.booking);
      setRecovered((prev) => [res.booking, ...prev.filter((b) => b.id !== res.booking.id)]);
      setReqFeedback(res.message);
      setTimeout(() => {
        setChangeTarget(null);
        setReqFeedback("");
      }, 1500);
    } catch (err: any) {
      setReqFeedback(err?.message || "Không thể gửi yêu cầu lúc này.");
    } finally {
      setReqSubmitting(false);
    }
  };

  const onlineMatched = bookings.filter((item) => combinedResults.some((row) => row.id === item.id));
  const liveIds = new Set([
    ...onlineMatched.map((item) => item.id),
    ...(authenticatedId ? (allBookings || []).filter((item) => item.userId === authenticatedId).map((item) => item.id) : []),
  ]);

  return (
    <div className="fixed inset-0 z-50 bg-stone-900/50 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
      <motion.div
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.96 }}
        className="bg-white dark:bg-stone-900 rounded-3xl p-4 sm:p-6 shadow-2xl w-full max-w-3xl max-h-[92vh] overflow-y-auto flex flex-col justify-between text-left border border-stone-200 dark:border-stone-700"
        id="bookings_list_modal"
      >
        <div>
          {/* Header */}
          <div className="flex justify-between items-center border-b border-stone-200 dark:border-stone-700 pb-4 mb-4">
            <div>
              <h3 className="text-lg font-extrabold text-[#1b4332] dark:text-emerald-300 flex items-center gap-2">
                <Ticket className="w-5 h-5 text-emerald-600" />
                <span>Vé Điện Tử & Tra Cứu Vé QT Limousine</span>
              </h3>
              <p className="text-stone-500 dark:text-stone-400 text-xs mt-0.5">
                Kiểm tra mã vé QT, trạng thái cọc 50%, giờ chạy và thông tin đón/trả chính thức.
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800"
              id="close_bookings_list_btn"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* 24h / 2h Departure Reminders Banner */}
          {reminders.length > 0 && (
            <div className="mb-4 space-y-2">
              {reminders.map((rem) => (
                <div
                  key={`rem_${rem.booking.id}`}
                  className={`rounded-2xl p-3 border text-xs flex items-start gap-2.5 ${
                    rem.window === "2h"
                      ? "bg-rose-50 dark:bg-rose-950/50 border-rose-200 dark:border-rose-800 text-rose-900 dark:text-rose-200"
                      : "bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200"
                  }`}
                >
                  <BellRing className="w-4 h-4 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-extrabold">
                      {rem.window === "2h" ? "NHẮC CHUYẾN SẮP KHỞI HÀNH (2 GIỜ)" : "NHẮC CHUYẾN NGÀY MAI (24 GIỜ)"} · Mã{" "}
                      {(rem.booking.ticketCode || rem.booking.id).toUpperCase()}
                    </div>
                    <div className="mt-0.5">
                      Còn khoảng <b>{rem.hoursLabel}</b> đến giờ chạy ({rem.booking.departureTime} ngày {rem.booking.travelDate}). {rem.boardEarlyNote}
                    </div>
                    {rem.showDriverInfo && (
                      <div className="mt-1 font-bold">
                        Xe: {rem.booking.vehiclePlate} · Tài xế: {rem.booking.driverName} ({rem.booking.driverPhone})
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Lookup Search Bar */}
          <div className="bg-emerald-50/50 dark:bg-emerald-950/30 p-4 rounded-2xl border border-emerald-200 dark:border-emerald-800 flex flex-col sm:flex-row gap-3 items-center mb-4">
            <div className="w-10 h-10 rounded-xl bg-[#1b4332] text-white flex items-center justify-center shrink-0">
              <Search className="w-5 h-5" />
            </div>
            <div className="flex-1 text-center sm:text-left">
              <span className="block text-xs font-bold text-[#1b4332] dark:text-emerald-300 uppercase">
                Tra Cứu Vé Bằng SĐT & Mã Vé
              </span>
              <p className="text-[11px] text-stone-500 dark:text-stone-400">
                Nhập đủ 10 số điện thoại đã đặt vé (hoặc nhập thêm mã QTYYYYMMDDNNN để tra cứu từ thiết bị khác).
              </p>
            </div>
            <input
              type="tel"
              inputMode="numeric"
              placeholder="SĐT đặt vé (10 số)"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full sm:w-52 min-h-[44px] px-3 py-2 bg-white dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-xs font-bold text-stone-900 dark:text-stone-100"
              id="search_ticket_input"
            />
          </div>

          {phoneComplete && (
            <div className="mb-4 rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50/80 dark:bg-amber-950/40 px-4 py-3 space-y-2">
              <p className="text-xs font-bold text-amber-900 dark:text-amber-200">
                Tra cứu vé bằng Mã đặt vé (QT...) + Số điện thoại:
              </p>
              <div className="flex flex-wrap sm:flex-nowrap gap-2">
                <input
                  aria-label="Mã vé"
                  className="rounded-lg border border-amber-300 dark:border-amber-700 bg-white dark:bg-stone-800 px-3 py-2 text-xs font-mono font-bold w-full min-h-[44px]"
                  value={recoveryCode}
                  onChange={(e) => setRecoveryCode(e.target.value)}
                  placeholder="VD: QT20261130001"
                />
                <button
                  disabled={recovering || !recoveryCode.trim()}
                  type="button"
                  onClick={() => void recoverTicket()}
                  className="min-h-[44px] rounded-lg bg-[#1b4332] text-white px-4 py-2 text-xs font-bold shrink-0 disabled:opacity-50"
                >
                  {recovering ? "Đang tra..." : "Tra cứu vé"}
                </button>
              </div>
              {recoveryError && <p className="text-xs text-rose-700 dark:text-rose-300 font-semibold">{recoveryError}</p>}
            </div>
          )}

          {/* Passenger change request dialog */}
          {changeTarget && (
            <form
              onSubmit={handleSubmitPassengerChange}
              className="mb-4 rounded-2xl border-2 border-sky-400 bg-sky-50/70 dark:bg-sky-950/50 p-4 space-y-3"
            >
              <div className="flex justify-between items-center">
                <h4 className="text-xs font-extrabold text-sky-900 dark:text-sky-200 flex items-center gap-1.5">
                  <UserCheck className="w-4 h-4" />
                  Yêu cầu đổi tên / SĐT người đi — Vé {(changeTarget.ticketCode || changeTarget.id).toUpperCase()}
                </h4>
                <button
                  type="button"
                  onClick={() => setChangeTarget(null)}
                  className="text-xs font-bold text-stone-500"
                >
                  Đóng
                </button>
              </div>
              <p className="text-[11px] text-stone-600 dark:text-stone-300">
                Không thể tự sửa ngày, giờ, điểm đón/trả hoặc số ghế sau khi xác nhận. Thông tin hành khách cũ vẫn giữ hiệu lực cho tới khi Admin duyệt yêu cầu này.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="text"
                  required
                  value={reqName}
                  onChange={(e) => setReqName(e.target.value)}
                  placeholder="Họ tên hành khách mới"
                  className="min-h-[44px] px-3 py-2 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-xs font-semibold"
                />
                <input
                  type="tel"
                  required
                  value={reqPhone}
                  onChange={(e) => setReqPhone(e.target.value)}
                  placeholder="SĐT hành khách mới (10 số)"
                  className="min-h-[44px] px-3 py-2 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-xs font-mono font-semibold"
                />
              </div>
              <input
                type="text"
                value={reqNote}
                onChange={(e) => setReqNote(e.target.value)}
                placeholder="Lý do đổi (VD: Đổi người thân đi thay)..."
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-xs"
              />
              {reqFeedback && <p className="text-xs font-bold text-emerald-700 dark:text-emerald-300">{reqFeedback}</p>}
              <button
                type="submit"
                disabled={reqSubmitting}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-sky-700 text-white text-xs font-bold"
              >
                {reqSubmitting ? "Đang gửi..." : "Gửi yêu cầu cho Admin duyệt"}
              </button>
            </form>
          )}

          {/* Tickets list */}
          <div className="space-y-4">
            {combinedResults.length === 0 ? (
              <div className="text-center py-12 text-stone-400 border border-dashed border-stone-300 dark:border-stone-700 rounded-2xl">
                <Ticket className="w-10 h-10 mx-auto stroke-1 mb-2 opacity-40" />
                <h4 className="font-extrabold text-[#1b4332] dark:text-emerald-300 text-sm">
                  Chưa tìm thấy vé nào
                </h4>
                <p className="text-xs mt-1 px-4">
                  {isSearchActive
                    ? "Vui lòng nhập đủ 10 số điện thoại đặt vé + mã vé QT... nếu tra cứu từ thiết bị khác."
                    : "Các vé bạn đặt trên thiết bị này hoặc thuộc tài khoản đăng nhập sẽ hiển thị tại đây."}
                </p>
              </div>
            ) : (
              combinedResults.map((bk, idx) => {
                const statusMeta = getBookingStatusMeta(bk.status, bk.paymentReported);
                const holdExpired = isHoldExpired(bk);
                const canonical = statusMeta.canonical;
                const depositPaid = Number(bk.depositAmount ?? bk.actualAmountReceived ?? 0);
                const remainingDue = Math.max(0, Number(bk.totalPrice || 0) - depositPaid);
                const cancelInfo = evaluateCancelPolicy({
                  travelDate: bk.travelDate,
                  depositPaid: depositPaid || Math.round((bk.totalPrice || 0) * 0.5),
                  confirmedAt: bk.confirmedAt || bk.bookingDate,
                });
                const canManageThisBooking = liveIds.has(bk.id);
                const showDriverDetails = Boolean(bk.driverPublished && (bk.driverName || bk.vehiclePlate));

                return (
                  <div
                    key={bk.id || `comb_res_${idx}`}
                    id={`saved_ticket_${bk.id}`}
                    className="border border-stone-200 dark:border-stone-700 rounded-2xl overflow-hidden shadow-xs bg-white dark:bg-stone-800/70"
                  >
                    {/* Header bar */}
                    <div className="px-4 py-2.5 bg-gradient-to-r from-[#1b4332] to-emerald-800 text-white text-xs font-bold flex flex-wrap justify-between items-center gap-2">
                      <div className="flex items-center gap-2">
                        <span className="uppercase">
                          {bk.type === "limousine"
                            ? "Vé QT Limousine VIP"
                            : bk.type === "shared_car"
                              ? "Vé Xe Ghép"
                              : bk.type === "private_charter"
                                ? "Vé Thuê Xe Riêng"
                                : "Combo Du Lịch"}
                        </span>
                        {bk.roundTripGroupId && (
                          <span className="bg-amber-400 text-stone-950 text-[10px] font-black px-2 py-0.5 rounded-full inline-flex items-center gap-1">
                            <Repeat className="w-3 h-3" />
                            {bk.legType === "outbound" ? "Khứ hồi · Chiều đi" : "Khứ hồi · Chiều về"}
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => navigator.clipboard?.writeText(bk.ticketCode || bk.id)}
                        className="font-mono text-xs bg-white/20 px-2.5 py-0.5 rounded hover:bg-white/30"
                      >
                        Mã vé: {(bk.ticketCode || bk.id).toUpperCase()}
                      </button>
                    </div>

                    <div className="p-4 grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
                      <div className="md:col-span-8 space-y-2.5 text-xs">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-bold ${statusMeta.badgeClass}`}>
                            <span className={`w-2 h-2 rounded-full mr-1.5 ${statusMeta.dotClass}`} />
                            {holdExpired ? "Hết hạn giữ chỗ 10 phút" : statusMeta.label}
                          </span>
                          <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300 flex items-center gap-1">
                            <Clock className="w-3.5 h-3.5" /> Có mặt trước giờ xe chạy 30 phút
                          </span>
                        </div>

                        <div className="flex items-center gap-1.5 font-extrabold text-[#1b4332] dark:text-emerald-300">
                          <CalendarDays className="w-4 h-4 shrink-0" />
                          <span>
                            {bk.routeSelection || ""} · {bk.travelDate} lúc {bk.departureTime || "07:00"} ·{" "}
                            {bk.seatCount || bk.seatNumbers?.length || 1} ghế
                          </span>
                        </div>

                        <div className="space-y-1 text-stone-700 dark:text-stone-300">
                          <div className="flex items-start gap-1.5">
                            <MapPin className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                            <span>
                              <b>Đón:</b> {bk.pickupPoint}
                            </span>
                          </div>
                          <div className="flex items-start gap-1.5">
                            <MapPin className="w-3.5 h-3.5 text-rose-500 shrink-0 mt-0.5" />
                            <span>
                              <b>Trả:</b> {bk.dropoffPoint}
                            </span>
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-2 bg-stone-50 dark:bg-stone-900/60 p-2.5 rounded-xl border border-stone-200 dark:border-stone-700">
                          <div>
                            <span className="text-[10px] text-stone-400 block uppercase font-bold">Hành khách</span>
                            <span className="font-bold text-stone-800 dark:text-stone-100">{bk.passengerName}</span>
                          </div>
                          <div>
                            <span className="text-[10px] text-stone-400 block uppercase font-bold">Số điện thoại</span>
                            <span className="font-mono font-bold text-stone-800 dark:text-stone-100">{bk.passengerPhone}</span>
                          </div>
                        </div>

                        {/* Passenger Change Request Pending/Status */}
                        {bk.passengerChangeRequest && (
                          <div className="p-2.5 rounded-xl bg-sky-50 dark:bg-sky-950/50 border border-sky-200 dark:border-sky-800 text-[11px] text-sky-900 dark:text-sky-200">
                            <b>Yêu cầu đổi người đi:</b> {bk.passengerChangeRequest.requestedName} ({bk.passengerChangeRequest.requestedPhone}) —{" "}
                            <span className="uppercase font-extrabold">
                              {bk.passengerChangeRequest.status === "pending"
                                ? "Đang chờ Admin duyệt (thông tin cũ vẫn có hiệu lực)"
                                : bk.passengerChangeRequest.status === "approved"
                                  ? "Đã duyệt"
                                  : "Từ chối"}
                            </span>
                          </div>
                        )}

                        {/* Driver & Vehicle ONLY when driverPublished === true */}
                        <div className="p-2.5 rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50/70 dark:bg-stone-900/50 text-[11px]">
                          {showDriverDetails ? (
                            <div className="font-bold text-emerald-800 dark:text-emerald-300 flex items-center gap-1.5">
                              <ShieldCheck className="w-4 h-4 shrink-0" />
                              <span>
                                Xe: {bk.vehiclePlate || "Đang cập nhật"} · Tài xế: {bk.driverName} ({bk.driverPhone})
                              </span>
                            </div>
                          ) : (
                            <div className="text-stone-500 dark:text-stone-400 flex items-center gap-1.5">
                              <Info className="w-3.5 h-3.5 shrink-0" />
                              <span>Thông tin biển số xe & tài xế sẽ hiển thị sau khi Admin công bố điều hành.</span>
                            </div>
                          )}
                        </div>

                        {/* Cancel Policy Summary */}
                        <div className="p-2.5 rounded-xl bg-amber-50/70 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-[11px] text-amber-900 dark:text-amber-200">
                          <div className="font-bold flex items-center gap-1">
                            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                            <span>Chính sách hủy/đổi hiện tại: {cancelInfo.title}</span>
                          </div>
                          <div className="opacity-90 mt-0.5">{cancelInfo.description}</div>
                        </div>

                        {bk.type === "combo" && (
                          <div className="text-[11px] text-stone-600 dark:text-stone-300">
                            Combo: {INITIAL_COMBOS.find((c) => c.id === bk.comboId)?.name || bk.accommodationName}
                          </div>
                        )}
                      </div>

                      {/* Right column: financials & allowed actions */}
                      <div className="md:col-span-4 border-t md:border-t-0 md:border-l border-dashed border-stone-200 dark:border-stone-700 pt-3 md:pt-0 md:pl-4 space-y-2.5 text-center">
                        <div>
                          <span className="text-[10px] uppercase font-bold text-stone-400 block">Tổng tiền vé</span>
                          <span className="font-mono text-lg font-black text-[#1b4332] dark:text-emerald-300">
                            {Number(bk.totalPrice || 0).toLocaleString("vi-VN")}đ
                          </span>
                        </div>

                        <div className="bg-stone-50 dark:bg-stone-900/60 border border-stone-200 dark:border-stone-700 rounded-xl p-2 text-[11px] font-mono space-y-1">
                          <div className="flex justify-between">
                            <span className="font-sans text-stone-500">Đã cọc xác nhận:</span>
                            <span className="font-bold text-emerald-700 dark:text-emerald-300">
                              {depositPaid.toLocaleString("vi-VN")}đ
                            </span>
                          </div>
                          <div className="flex justify-between border-t border-stone-200 dark:border-stone-700 pt-1">
                            <span className="font-sans text-stone-500">Còn lại trên xe:</span>
                            <span className="font-black text-rose-600 dark:text-rose-400">
                              {remainingDue.toLocaleString("vi-VN")}đ
                            </span>
                          </div>
                        </div>

                        {bk.needsManualSurchargeCheck && (
                          <div className="text-[10px] font-bold text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/60 px-2 py-1 rounded-lg border border-amber-200 dark:border-amber-800">
                            Phụ phí đón/trả đang chờ Admin xác minh
                          </div>
                        )}

                        <div className="flex flex-col gap-2 pt-1">
                          {canonical === "awaiting_payment" && onOpenPayment && (
                            <button
                              type="button"
                              onClick={() => onOpenPayment(bk)}
                              className="min-h-[44px] w-full px-3 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-bold"
                            >
                              Chuyển cọc 50% ngay
                            </button>
                          )}

                          {(canonical === "confirmed" || canonical === "pending_admin_confirmation") && (
                            <button
                              type="button"
                              onClick={() => {
                                setChangeTarget(bk);
                                setReqName(bk.passengerName);
                                setReqPhone(bk.passengerPhone);
                                setReqNote("");
                                setReqFeedback("");
                              }}
                              className="min-h-[44px] w-full px-3 py-2 border border-sky-300 dark:border-sky-700 text-sky-800 dark:text-sky-300 hover:bg-sky-50 dark:hover:bg-sky-950 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5"
                            >
                              <UserCheck className="w-3.5 h-3.5" />
                              <span>Đổi tên / SĐT người đi</span>
                            </button>
                          )}

                          {/* NO self-cancel button on website; redirect to Zalo 0971050324 */}
                          <a
                            href={STATIC_BANK_INFO.supportZaloUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="min-h-[44px] w-full px-3 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5"
                          >
                            <span>💬 Zalo Hủy / Đổi vé ({STATIC_BANK_INFO.supportZaloPhone})</span>
                          </a>

                          <button
                            type="button"
                            onClick={() => window.print()}
                            className="min-h-[44px] w-full px-3 py-2 border border-stone-300 dark:border-stone-600 text-stone-700 dark:text-stone-200 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5"
                          >
                            <Printer className="w-3.5 h-3.5" />
                            <span>In Vé Điện Tử</span>
                          </button>

                          {normalizeBookingStatus(bk.status, bk.paymentReported) === "cancelled" &&
                            canManageThisBooking &&
                            onDeleteBooking && (
                              <button
                                type="button"
                                onClick={() => {
                                  if (confirmDeleteId === bk.id) {
                                    onDeleteBooking(bk.id);
                                    setConfirmDeleteId(null);
                                  } else {
                                    setConfirmDeleteId(bk.id);
                                    setTimeout(() => setConfirmDeleteId(null), 4000);
                                  }
                                }}
                                className="min-h-[40px] w-full px-3 py-1.5 border border-rose-200 text-rose-600 rounded-xl text-xs font-semibold flex items-center justify-center gap-1"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>{confirmDeleteId === bk.id ? "Bấm lại để xóa" : "Xóa vé đã hủy"}</span>
                              </button>
                            )}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        <div className="mt-5 border-t border-stone-200 dark:border-stone-700 pt-3 flex items-start gap-2 text-[11px] text-stone-500 dark:text-stone-400">
          <Info className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
          <span>
            Để hủy hoặc đổi chuyến sau khi đã giữ chỗ/xác nhận, vui lòng nhắn trực tiếp Zalo cá nhân nhà xe{" "}
            <b>0971 050 324</b> kèm mã vé <b>QT...</b> để Admin đối chiếu điều kiện bảo lưu hoặc hoàn cọc.
          </span>
        </div>
      </motion.div>
    </div>
  );
}
