import React, { useEffect, useMemo, useState } from "react";
import { Booking, Coupon } from "../types";
import {
  ShieldCheck,
  CreditCard,
  Copy,
  X,
  AlertCircle,
  RefreshCw,
  Clock,
  Upload,
  CheckCircle2,
  AlertTriangle,
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { STATIC_BANK_INFO } from "../lib/vietqrStatic";
import { getRequiredDeposit } from "../lib/roundTripPayment";
import { submitPaymentProofApi } from "../lib/bookingApi";

interface PaymentModalProps {
  booking: Booking | null;
  relatedBookings?: Booking[];
  staticQrUrl?: string;
  onClose: (wasSuccessful?: boolean, updatedBookings?: Booking[]) => void;
  onConfirmSuccess?: (id: string, newTotal?: number, updatedBookings?: Booking[]) => void;
  coupons?: Coupon[];
}

function compressReceiptImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxSide = 720;
        let { width, height } = img;
        if (width > maxSide || height > maxSide) {
          if (width >= height) {
            height = Math.round((height * maxSide) / width);
            width = maxSide;
          } else {
            width = Math.round((width * maxSide) / height);
            height = maxSide;
          }
        }
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(String(reader.result || ""));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL("image/jpeg", 0.72));
      };
      img.onerror = () => reject(new Error("Không đọc được tệp ảnh."));
      img.src = String(reader.result || "");
    };
    reader.onerror = () => reject(new Error("Không đọc được tệp ảnh."));
    reader.readAsDataURL(file);
  });
}

export default function PaymentModal({
  booking,
  relatedBookings,
  staticQrUrl,
  onClose,
  onConfirmSuccess,
}: PaymentModalProps) {
  const [copiedAccount, setCopiedAccount] = useState(false);
  const [copiedContent, setCopiedContent] = useState(false);
  const [isSubmittingReport, setIsSubmittingReport] = useState(false);
  const [reportSuccess, setReportSuccess] = useState(false);
  const [lateFlagged, setLateFlagged] = useState(false);
  const [submitMessage, setSubmitMessage] = useState("");
  const [submitError, setSubmitError] = useState("");
  const [proofUrl, setProofUrl] = useState("");
  const [proofNote, setProofNote] = useState("");
  const [payScope, setPayScope] = useState<"combined" | "outbound" | "return">("combined");
  const [nowMs, setNowMs] = useState(() => Date.now());

  const legs = useMemo(() => {
    if (!booking) return [];
    if (Array.isArray(relatedBookings) && relatedBookings.length > 0) {
      return relatedBookings;
    }
    return [booking];
  }, [booking, relatedBookings]);

  const isRoundTrip = legs.length === 2;

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  if (!booking) return null;

  const selectedLegs = useMemo(() => {
    if (!isRoundTrip) return legs;
    if (payScope === "outbound") return [legs[0]];
    if (payScope === "return") return [legs[1]];
    return legs;
  }, [isRoundTrip, legs, payScope]);

  const depositPrice = selectedLegs.reduce((sum, b) => sum + getRequiredDeposit(b), 0);
  const finalPrice = selectedLegs.reduce((sum, b) => sum + Number(b.totalPrice || 0), 0);

  const primaryCodes = selectedLegs
    .map((b) => (b.ticketCode || b.id || "").toUpperCase())
    .join(" ");
  const transferCode = primaryCodes;

  const holdExpMs = booking.holdExpiresAt ? Date.parse(booking.holdExpiresAt) : NaN;
  const hasCountdown = Number.isFinite(holdExpMs);
  const remainingMs = hasCountdown ? Math.max(0, holdExpMs - nowMs) : 0;
  const isHoldExpired = hasCountdown && remainingMs <= 0;
  const minsLeft = Math.floor(remainingMs / 60_000);
  const secsLeft = Math.floor((remainingMs % 60_000) / 1000);
  const countdownText = `${String(minsLeft).padStart(2, "0")}:${String(secsLeft).padStart(2, "0")}`;

  const qrImageSrc = staticQrUrl?.trim() || STATIC_BANK_INFO.staticQrPath;

  const handleCopyAccount = () => {
    navigator.clipboard?.writeText(STATIC_BANK_INFO.accountNumber);
    setCopiedAccount(true);
    setTimeout(() => setCopiedAccount(false), 2000);
  };

  const handleCopyContent = () => {
    navigator.clipboard?.writeText(transferCode);
    setCopiedContent(true);
    setTimeout(() => setCopiedContent(false), 2000);
  };

  const handleProofFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSubmitError("");
    try {
      const dataUrl = await compressReceiptImage(file);
      setProofUrl(dataUrl);
    } catch {
      setSubmitError("Không thể xử lý ảnh biên lai. Vui lòng thử ảnh khác hoặc nhập ghi chú giao dịch.");
    }
  };

  const handleReportTransferred = async () => {
    if (isSubmittingReport) return;
    setSubmitError("");
    const effectiveNote =
      proofNote.trim() ||
      `Đã chuyển khoản cọc 50% (${depositPrice.toLocaleString("vi-VN")}đ) với nội dung ${transferCode}`;

    setIsSubmittingReport(true);
    try {
      let updatedBookings: Booking[] = [];
      let late = false;
      let msg = "";

      if (booking.ticketCode) {
        const res = await submitPaymentProofApi({
          bookingIds: selectedLegs.map((b) => b.id),
          paymentProofUrl: proofUrl || undefined,
          paymentProofNote: effectiveNote,
          lookupToken: booking.lookupToken,
        });
        updatedBookings = res.bookings || [];
        late = res.latePaymentFlagged;
        msg = res.message;
      } else {
        const { updateStatusInFirebase } = await import("../lib/firebaseUtils");
        for (const item of selectedLegs) {
          await updateStatusInFirebase(
            item.id,
            {
              paymentReported: true,
              paymentReportedAt: new Date().toISOString(),
              paymentProofNote: effectiveNote,
              ...(proofUrl ? { paymentProofUrl: proofUrl } : {}),
            },
            "bookings"
          );
        }
      }

      const { saveNotificationToFirebase } = await import("../lib/firebaseUtils");
      const depNotification = {
        id: `notif_dep_${booking.id}_${Date.now()}`,
        type: "deposit_transferred" as any,
        title: late
          ? `Khách gửi chứng từ MUỘN - ${transferCode}`
          : `Khách gửi chứng từ cọc 50% - ${transferCode}`,
        message: `Hành khách ${booking.passengerName} (${booking.passengerPhone}) đã gửi chứng từ ${depositPrice.toLocaleString("vi-VN")}đ cho mã ${transferCode}. Admin vui lòng kiểm tra MB Bank và xác nhận vé.`,
        timestamp: new Date().toISOString(),
        isRead: false,
        deviceId: "all",
        targetPhone: booking.passengerPhone,
        metadata: {
          bookingId: booking.id,
          customerName: booking.passengerName,
          customerPhone: booking.passengerPhone,
          totalPrice: finalPrice,
        },
      };
      await saveNotificationToFirebase(depNotification).catch((e) =>
        console.warn("Notif error:", e)
      );

      setLateFlagged(late);
      setSubmitMessage(msg);
      if (onConfirmSuccess) {
        onConfirmSuccess(booking.id, finalPrice, updatedBookings);
      }
      setReportSuccess(true);
    } catch (err: any) {
      setSubmitError(err?.message || "Không thể gửi chứng từ chuyển khoản. Vui lòng thử lại.");
    } finally {
      setIsSubmittingReport(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-stone-900/50 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
      <motion.div
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.96 }}
        className="bg-white dark:bg-stone-900 rounded-3xl p-4 sm:p-6 shadow-2xl w-full max-w-2xl max-h-[92vh] overflow-y-auto text-left border border-stone-200 dark:border-stone-700"
        id="payment_modal_wrapper"
      >
        {/* Header */}
        <div className="flex justify-between items-center border-b border-stone-200 dark:border-stone-700 pb-3.5 mb-4">
          <div>
            <h3 className="text-base font-extrabold text-[#1b4332] dark:text-emerald-300 flex items-center gap-2">
              <CreditCard className="w-5 h-5 text-emerald-600 shrink-0" />
              <span>Chuyển Khoản Đặt Cọc 50% Giữ Chỗ</span>
            </h3>
            <p className="text-[11px] text-stone-500 dark:text-stone-400 mt-0.5">
              Mã vé đã tạo chỉ là mã tham chiếu — vé chính thức chỉ có hiệu lực sau khi Admin xác nhận tiền về.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onClose(reportSuccess)}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center hover:bg-stone-100 dark:hover:bg-stone-800 rounded-xl text-stone-400 hover:text-stone-700 dark:hover:text-stone-200"
            id="close_payment_modal_btn"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <AnimatePresence mode="wait">
          {!reportSuccess ? (
            <motion.div
              key="payment_form"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="space-y-4"
            >
              {/* 10-minute countdown banner */}
              {hasCountdown && (
                <div
                  className={`rounded-2xl p-3.5 border flex items-center justify-between gap-3 text-xs ${
                    isHoldExpired
                      ? "bg-rose-50 dark:bg-rose-950/60 border-rose-300 dark:border-rose-800 text-rose-900 dark:text-rose-200"
                      : "bg-amber-50 dark:bg-amber-950/50 border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200"
                  }`}
                >
                  <div className="flex items-start gap-2.5">
                    {isHoldExpired ? (
                      <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                    ) : (
                      <Clock className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                    )}
                    <div>
                      <div className="font-extrabold">
                        {isHoldExpired
                          ? "Đã hết thời gian giữ chỗ 10 phút — chỗ đã được giải phóng"
                          : "Đang giữ chỗ cho bạn trong 10 phút"}
                      </div>
                      <div className="text-[11px] opacity-90 mt-0.5">
                        {isHoldExpired
                          ? "Nếu bạn đã chuyển khoản muộn, hãy gửi chứng từ hoặc liên hệ Zalo 0971050324 để Admin xử lý thủ công (hệ thống không tự giữ chỗ hay tự xác nhận)."
                          : "Vui lòng chuyển khoản cọc 50% và bấm gửi chứng từ trước khi đồng hồ về 00:00."}
                      </div>
                    </div>
                  </div>
                  <div
                    className={`font-mono font-black text-lg px-3 py-1.5 rounded-xl shrink-0 ${
                      isHoldExpired
                        ? "bg-rose-600 text-white"
                        : "bg-amber-600 text-white"
                    }`}
                  >
                    {countdownText}
                  </div>
                </div>
              )}

              {/* Round-trip payment option */}
              {isRoundTrip && (
                <div className="rounded-2xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50/50 dark:bg-emerald-950/40 p-3 space-y-2">
                  <div className="text-xs font-extrabold text-[#1b4332] dark:text-emerald-300">
                    Đơn Khứ Hồi (2 vé độc lập — chọn phạm vi chuyển cọc):
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() => setPayScope("combined")}
                      className={`min-h-[44px] px-3 py-2 rounded-xl text-xs font-bold border text-left ${
                        payScope === "combined"
                          ? "bg-[#1b4332] text-white border-[#1b4332]"
                          : "bg-white dark:bg-stone-800 text-stone-700 dark:text-stone-200 border-stone-200 dark:border-stone-700"
                      }`}
                    >
                      <div>Cả 2 chiều</div>
                      <div className="text-[10px] opacity-80 font-mono">
                        {(getRequiredDeposit(legs[0]) + getRequiredDeposit(legs[1])).toLocaleString("vi-VN")}đ
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => setPayScope("outbound")}
                      className={`min-h-[44px] px-3 py-2 rounded-xl text-xs font-bold border text-left ${
                        payScope === "outbound"
                          ? "bg-[#1b4332] text-white border-[#1b4332]"
                          : "bg-white dark:bg-stone-800 text-stone-700 dark:text-stone-200 border-stone-200 dark:border-stone-700"
                      }`}
                    >
                      <div>Chỉ chiều đi ({legs[0].ticketCode || legs[0].id})</div>
                      <div className="text-[10px] opacity-80 font-mono">
                        {getRequiredDeposit(legs[0]).toLocaleString("vi-VN")}đ
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => setPayScope("return")}
                      className={`min-h-[44px] px-3 py-2 rounded-xl text-xs font-bold border text-left ${
                        payScope === "return"
                          ? "bg-[#1b4332] text-white border-[#1b4332]"
                          : "bg-white dark:bg-stone-800 text-stone-700 dark:text-stone-200 border-stone-200 dark:border-stone-700"
                      }`}
                    >
                      <div>Chỉ chiều về ({legs[1].ticketCode || legs[1].id})</div>
                      <div className="text-[10px] opacity-80 font-mono">
                        {getRequiredDeposit(legs[1]).toLocaleString("vi-VN")}đ
                      </div>
                    </button>
                  </div>
                </div>
              )}

              {/* Ticket Summary */}
              <div className="bg-stone-50 dark:bg-stone-800/70 border border-stone-200 dark:border-stone-700 p-4 rounded-2xl text-xs space-y-2.5">
                {selectedLegs.map((leg) => (
                  <div
                    key={leg.id}
                    className="pb-2 border-b border-stone-200/70 dark:border-stone-700 last:border-b-0 last:pb-0 flex flex-wrap justify-between gap-2"
                  >
                    <div>
                      <span className="font-mono font-black text-emerald-700 dark:text-emerald-300 bg-emerald-100/70 dark:bg-emerald-900/60 px-2 py-0.5 rounded">
                        {(leg.ticketCode || leg.id).toUpperCase()}
                      </span>{" "}
                      <span className="font-bold text-stone-800 dark:text-stone-100">
                        {leg.routeSelection || leg.accommodationName || "Chuyến xe Mộc Châu"}
                      </span>
                      <div className="text-[11px] text-stone-600 dark:text-stone-300 mt-1">
                        {leg.travelDate} · {leg.departureTime || ""} · {leg.seatCount || leg.seatNumbers?.length || 1} ghế
                      </div>
                      <div className="text-[11px] text-stone-500 dark:text-stone-400">
                        Đón: {leg.pickupPoint} → Trả: {leg.dropoffPoint}
                      </div>
                    </div>
                    <div className="text-right font-mono">
                      <div className="text-[10px] text-stone-400">Tổng vé</div>
                      <div className="font-bold text-stone-800 dark:text-stone-100">
                        {Number(leg.totalPrice || 0).toLocaleString("vi-VN")}đ
                      </div>
                      <div className="text-[11px] font-black text-amber-700 dark:text-amber-300">
                        Cọc 50%: {getRequiredDeposit(leg).toLocaleString("vi-VN")}đ
                      </div>
                    </div>
                  </div>
                ))}

                <div className="flex justify-between items-center pt-2 border-t border-dashed border-stone-300 dark:border-stone-600">
                  <span className="font-black text-[#1b4332] dark:text-emerald-300 uppercase">
                    CẦN CHUYỂN CỌC 50%:
                  </span>
                  <span className="font-mono text-base font-black text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/60 px-3 py-1 rounded-lg border border-amber-200 dark:border-amber-700">
                    {depositPrice.toLocaleString("vi-VN")} VNĐ
                  </span>
                </div>
                <div className="flex justify-between text-[11px] text-stone-500 dark:text-stone-400">
                  <span>Phần còn lại (thanh toán khi lên xe):</span>
                  <span className="font-mono font-bold">
                    {Math.max(0, finalPrice - depositPrice).toLocaleString("vi-VN")}đ
                  </span>
                </div>
              </div>

              {/* Static VietQR + Official MB Bank details */}
              <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center bg-stone-50/70 dark:bg-stone-800/60 p-4 rounded-3xl border border-stone-200 dark:border-stone-700">
                <div className="md:col-span-5 text-center flex flex-col items-center">
                  <span className="text-[10px] font-extrabold text-[#153a5c] dark:text-sky-200 uppercase bg-[#edf4fc] dark:bg-sky-950 px-2.5 py-0.5 rounded mb-2 border border-[#ccdef3] dark:border-sky-800">
                    Mã QR Tĩnh MB Bank
                  </span>
                  <div className="border-4 border-[#075970]/15 p-2 rounded-2xl bg-white max-w-[180px] mx-auto shadow-sm">
                    <img
                      src={qrImageSrc}
                      alt="Mã QR chuyển khoản MB Bank - TRAN HONG QUAN - 567866663456"
                      className="w-40 h-40 object-contain rounded-xl"
                    />
                  </div>
                  <span className="text-[10px] text-stone-500 dark:text-stone-400 mt-2 leading-relaxed">
                    Quét mã QR tĩnh và nhập đúng số tiền{" "}
                    <b className="text-stone-800 dark:text-stone-200">{depositPrice.toLocaleString("vi-VN")}đ</b>{" "}
                    cùng nội dung <b>{transferCode}</b>.
                  </span>
                </div>

                <div className="md:col-span-7 space-y-3 text-xs">
                  <div>
                    <span className="text-stone-400 text-[10px] block uppercase font-bold">Ngân hàng</span>
                    <span className="font-extrabold text-blue-900 dark:text-sky-300">
                      {STATIC_BANK_INFO.bankName}
                    </span>
                  </div>

                  <div>
                    <span className="text-stone-400 text-[10px] block uppercase font-bold">Chủ tài khoản</span>
                    <span className="font-black text-stone-900 dark:text-stone-100 uppercase text-sm">
                      {STATIC_BANK_INFO.accountHolder}
                    </span>
                  </div>

                  <div>
                    <span className="text-stone-400 text-[10px] block uppercase font-bold">Số tài khoản</span>
                    <div className="flex items-center gap-2 mt-0.5">
                      <span className="font-mono text-emerald-800 dark:text-emerald-300 font-black text-base bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 px-3 py-1.5 rounded-lg">
                        {STATIC_BANK_INFO.accountNumber}
                      </span>
                      <button
                        type="button"
                        onClick={handleCopyAccount}
                        className="min-h-[40px] px-3 border border-stone-300 dark:border-stone-600 rounded-lg text-stone-700 dark:text-stone-200 hover:bg-[#1b4332] hover:text-white font-semibold text-xs"
                      >
                        {copiedAccount ? "Đã chép" : "Sao chép STK"}
                      </button>
                    </div>
                  </div>

                  <div>
                    <span className="text-stone-400 text-[10px] block uppercase font-bold">
                      Nội dung chuyển khoản (Bắt buộc)
                    </span>
                    <div className="flex items-center gap-2 mt-0.5">
                      <span className="font-mono text-rose-700 dark:text-rose-300 font-black text-sm bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 px-2.5 py-1.5 rounded-lg">
                        {transferCode}
                      </span>
                      <button
                        type="button"
                        onClick={handleCopyContent}
                        className="min-h-[40px] px-2.5 border border-rose-300 dark:border-rose-700 rounded-lg text-rose-600 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950 flex items-center gap-1 font-semibold text-xs"
                      >
                        <Copy className="w-3.5 h-3.5" />
                        <span>{copiedContent ? "Đã chép" : "Chép nội dung"}</span>
                      </button>
                    </div>
                  </div>

                  <a
                    href={STATIC_BANK_INFO.supportZaloUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[44px] inline-flex items-center justify-center gap-2 w-full py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold shadow-sm"
                  >
                    💬 Nhắn Zalo cá nhân hỗ trợ ({STATIC_BANK_INFO.supportZaloPhone})
                  </a>
                </div>
              </div>

              {/* Upload transfer proof + note */}
              <div className="rounded-2xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800/50 p-3.5 space-y-3">
                <div className="text-xs font-extrabold text-stone-800 dark:text-stone-100">
                  Gửi chứng từ chuyển khoản để Admin đối chiếu:
                </div>
                <div className="flex flex-col sm:flex-row gap-2.5 items-start sm:items-center">
                  <label className="min-h-[44px] px-3.5 py-2 rounded-xl border border-dashed border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 text-xs font-bold cursor-pointer inline-flex items-center gap-2">
                    <Upload className="w-4 h-4" />
                    <span>{proofUrl ? "Đổi ảnh biên lai" : "Tải ảnh chụp biên lai"}</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleProofFileChange}
                      className="hidden"
                    />
                  </label>
                  {proofUrl && (
                    <div className="flex items-center gap-2">
                      <img
                        src={proofUrl}
                        alt="Ảnh biên lai"
                        className="w-12 h-12 rounded-lg object-cover border border-stone-300"
                      />
                      <span className="text-[11px] font-bold text-emerald-600 flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Đã đính kèm ảnh
                      </span>
                    </div>
                  )}
                </div>
                <input
                  type="text"
                  value={proofNote}
                  onChange={(e) => setProofNote(e.target.value)}
                  placeholder={`Ghi chú thêm (VD: Chuyển từ Techcombank lúc ${new Date().toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })}...)`}
                  className="w-full min-h-[44px] px-3 py-2 text-xs rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100"
                />
              </div>

              {submitError && (
                <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200 text-xs font-semibold flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{submitError}</span>
                </div>
              )}

              {/* Actions */}
              <div className="pt-2 flex flex-col sm:flex-row gap-2.5">
                <button
                  type="button"
                  onClick={() => onClose(false)}
                  className="min-h-[48px] w-full sm:w-1/3 py-3 border border-stone-300 dark:border-stone-600 text-stone-700 dark:text-stone-200 rounded-xl text-sm font-bold hover:bg-stone-50 dark:hover:bg-stone-800"
                >
                  Đóng & Chuyển sau
                </button>
                <button
                  type="button"
                  onClick={handleReportTransferred}
                  id="confirm_payment_btn"
                  disabled={isSubmittingReport}
                  className="min-h-[48px] w-full sm:w-2/3 py-3 bg-[#1b4332] hover:bg-[#122e22] text-white rounded-xl text-sm font-bold shadow-md flex items-center justify-center gap-2 disabled:opacity-70"
                >
                  {isSubmittingReport ? (
                    <RefreshCw className="w-5 h-5 animate-spin" />
                  ) : (
                    <ShieldCheck className="w-5 h-5 text-emerald-300" />
                  )}
                  <span>
                    {isSubmittingReport
                      ? "Đang gửi chứng từ..."
                      : "Tôi Đã Chuyển Cọc 50% (Gửi Chứng Từ)"}
                  </span>
                </button>
              </div>
            </motion.div>
          ) : (
            <motion.div
              key="payment_reported"
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              className="text-center py-5 space-y-4 max-w-md mx-auto"
              id="payment_success_state"
            >
              <div
                className={`w-14 h-14 rounded-full flex items-center justify-center mx-auto shadow-sm ${
                  lateFlagged ? "bg-rose-100 text-rose-700" : "bg-amber-100 text-amber-700"
                }`}
              >
                {lateFlagged ? (
                  <AlertTriangle className="w-7 h-7" />
                ) : (
                  <Clock className="w-7 h-7" />
                )}
              </div>

              <div className="space-y-1.5">
                <h4 className="font-extrabold text-[#1b4332] dark:text-emerald-300 text-lg">
                  {lateFlagged
                    ? "Đã ghi nhận chứng từ muộn – Cần Admin xử lý"
                    : "Đã gửi chứng từ chuyển khoản – Chờ Admin xác nhận"}
                </h4>
                <p className="text-stone-600 dark:text-stone-300 text-xs leading-relaxed">
                  {submitMessage ||
                    "Admin sẽ đối chiếu tài khoản MB Bank (567866663456 - TRAN HONG QUAN) và xác nhận vé chính thức cho bạn."}
                </p>
              </div>

              <div className="bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 p-4 rounded-2xl space-y-2 text-xs text-left">
                <div className="flex justify-between">
                  <span className="text-stone-400">Mã vé tham chiếu:</span>
                  <span className="font-mono font-bold text-[#1b4332] dark:text-emerald-300">
                    {transferCode}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-stone-400">Số tiền cọc 50%:</span>
                  <span className="font-mono font-bold text-amber-700 dark:text-amber-300">
                    {depositPrice.toLocaleString("vi-VN")}đ
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-stone-400">Hỗ trợ Zalo cá nhân:</span>
                  <a
                    href={STATIC_BANK_INFO.supportZaloUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="font-bold text-blue-600 dark:text-sky-400 underline"
                  >
                    {STATIC_BANK_INFO.supportZaloPhone}
                  </a>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onClose(true)}
                className="min-h-[48px] w-full py-3 bg-[#1b4332] hover:bg-[#122e22] text-white rounded-xl font-bold text-sm shadow"
              >
                Xem vé của tôi & Đóng
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </div>
  );
}
