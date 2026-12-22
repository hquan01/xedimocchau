import TicketPayerReconciliation from "./TicketPayerReconciliation";
import React, { useState, useEffect, useCallback, useMemo } from "react";
import {
  Banknote,
  BarChart3,
  CheckCircle2,
  Download,
  Filter,
  Plus,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  Wallet,
  X,
} from "lucide-react";
import type { Booking, FinancialTransaction, VehicleItem } from "../../types";
import {
  computeBookingLedgerBreakdown,
  type ReportPeriodFilter,
} from "../../lib/financialReconciliation";
import {
  fetchFinanceReportApi,
  recordFinanceAdjustmentApi,
  recordOnBoardingPaymentApi,
  type FinanceReportResponse,
} from "../../lib/bookingApi";
import { normalizeBookingStatus } from "../../lib/bookingStatus";

interface FinanceReconciliationManagementProps {
  bookings: Booking[];
  vehicles: VehicleItem[];
  onRefreshAll?: () => Promise<void> | void;
}

const TX_TYPE_LABEL: Record<FinancialTransaction["type"], string> = {
  deposit: "Thu cọc",
  remaining_on_boarding: "Thu còn lại lên xe",
  extra_surcharge: "Thu phụ phí phát sinh",
  refund: "Hoàn tiền",
  adjustment: "Điều chỉnh sổ quỹ",
  forfeit: "Mất cọc theo chính sách",
};

const METHOD_LABEL: Record<FinancialTransaction["method"], string> = {
  bank_transfer: "Chuyển khoản",
  cash: "Tiền mặt",
  reserved_credit: "Bảo lưu 6 tháng",
};

const fmtMoney = (n: number) => `${Math.round(n || 0).toLocaleString("vi-VN")}đ`;

export default function FinanceReconciliationManagement({
  bookings,
  vehicles,
  onRefreshAll,
}: FinanceReconciliationManagementProps) {
  const [period, setPeriod] = useState<ReportPeriodFilter>("all");
  const [referenceDate, setReferenceDate] = useState<string>(() =>
    new Date(Date.now() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10)
  );
  const [routeSelection, setRouteSelection] = useState<string>("all");
  const [vehicleId, setVehicleId] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [granularity, setGranularity] = useState<"day" | "month">("day");

  const [report, setReport] = useState<FinanceReportResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  // On-boarding collection modal
  const [isCollectOpen, setIsCollectOpen] = useState(false);
  const [collectBookingId, setCollectBookingId] = useState("");
  const [collectType, setCollectType] = useState<"remaining_on_boarding" | "extra_surcharge">("remaining_on_boarding");
  const [collectMethod, setCollectMethod] = useState<"cash" | "bank_transfer">("cash");
  const [collectAmount, setCollectAmount] = useState("");
  const [collectTxCode, setCollectTxCode] = useState("");
  const [collectNotes, setCollectNotes] = useState("");
  const [submittingCollect, setSubmittingCollect] = useState(false);

  // Adjustment / refund modal
  const [isAdjustOpen, setIsAdjustOpen] = useState(false);
  const [adjustBookingId, setAdjustBookingId] = useState("");
  const [expectedRefundDue,setExpectedRefundDue]=useState<number|undefined>(undefined);
  const [adjustType, setAdjustType] = useState<"refund" | "adjustment">("refund");
  const [adjustMethod, setAdjustMethod] = useState<"bank_transfer" | "cash">("bank_transfer");
  const [adjustAmount, setAdjustAmount] = useState("");
  const [adjustTxCode, setAdjustTxCode] = useState("");
  const [adjustNotes, setAdjustNotes] = useState("");
  const [submittingAdjust, setSubmittingAdjust] = useState(false);

  const loadReport = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await fetchFinanceReportApi({
        period,
        referenceDate,
        routeSelection,
        vehicleId,
        status: statusFilter,
        granularity,
      });
      setReport(data);
    } catch (err: any) {
      setError(err?.message || "Không tải được báo cáo tài chính từ máy chủ.");
    } finally {
      setLoading(false);
    }
  }, [period, referenceDate, routeSelection, vehicleId, statusFilter, granularity]);

  useEffect(() => {
    void loadReport();
  }, [loadReport]);

  const collectibleBookings = useMemo(() => {
    const txs = report?.transactions || [];
    return bookings
      .filter((b) => {
        const c = normalizeBookingStatus(b.status, b.paymentReported);
        return c !== "cancelled" && c !== "no_show";
      })
      .map((b) => ({
        booking: b,
        ledger: computeBookingLedgerBreakdown(b, txs),
      }))
      .sort((a, b) => (b.booking.travelDate || "").localeCompare(a.booking.travelDate || ""));
  }, [bookings, report?.transactions]);

  const handleOpenCollect = (preselectBookingId?: string) => {
    const target = preselectBookingId
      ? collectibleBookings.find((x) => x.booking.id === preselectBookingId)
      : collectibleBookings.find((x) => x.ledger.remainingDue > 0) || collectibleBookings[0];
    setCollectBookingId(target?.booking.id || "");
    setCollectType("remaining_on_boarding");
    setCollectMethod("cash");
    setCollectAmount(target && target.ledger.remainingDue > 0 ? String(target.ledger.remainingDue) : "");
    setCollectTxCode("");
    setCollectNotes("");
    setError("");
    setIsCollectOpen(true);
  };

  const handleSelectCollectBooking = (id: string) => {
    setCollectBookingId(id);
    const found = collectibleBookings.find((x) => x.booking.id === id);
    if (found && collectType === "remaining_on_boarding") {
      setCollectAmount(String(found.ledger.remainingDue));
    }
  };

  const handleSubmitCollect = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingCollect(true);
    setError("");
    try {
      const res = await recordOnBoardingPaymentApi({
        bookingId: collectBookingId,
        amount: Number(collectAmount || 0),
        method: collectMethod,
        type: collectType,
        transactionCode: collectTxCode.trim() || undefined,
        notes: collectNotes.trim() || undefined,
      });
      setIsCollectOpen(false);
      setNotice(`Đã ghi nhận ${fmtMoney(res.transaction.amount)} (${res.transaction.transactionCode}) vào sổ quỹ bất biến.`);
      await loadReport();
      if (onRefreshAll) await onRefreshAll();
    } catch (err: any) {
      setError(err?.message || "Lỗi ghi nhận thanh toán lên xe.");
    } finally {
      setSubmittingCollect(false);
    }
  };

  const handleSubmitAdjust = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingAdjust(true);
    setError("");
    try {
      const res = await recordFinanceAdjustmentApi({
        bookingId: adjustBookingId,
        type: adjustType,
        method: adjustMethod,
        amount: Number(adjustAmount || 0),
        transactionCode: adjustTxCode.trim() || undefined,
        notes: adjustNotes.trim(),
        expectedRefundDue,
      });
      setIsAdjustOpen(false);
      setNotice(`Đã lưu bút toán ${TX_TYPE_LABEL[res.transaction.type]} (${res.transaction.transactionCode}). Lịch sử cũ được giữ nguyên.`);
      await loadReport();
      if (onRefreshAll) await onRefreshAll();
    } catch (err: any) {
      setError(err?.message || "Lỗi lưu bút toán điều chỉnh.");
    } finally {
      setSubmittingAdjust(false);
    }
  };

  const handleExportTripCsv = () => {
    const rows = report?.tripRows || [];
    const header =
      "Chuyến,Ngày chạy,Giờ,Chiều đi,Xe,Giá trị vé,Cọc đã nhận,Còn phải thu,Thu thêm lên xe,Thực nhận,Khách thực tế,Hoàn thành,Không đến,Hủy,Chênh lệch dự kiến vs thực tế\n";
    const body = rows
      .map(
        (r) =>
          `"${r.tripKey}","${r.travelDate}","${r.departureTime}","${r.routeSelection}","${r.vehiclePlate || ""}",${r.totalTicketValue},${r.depositReceived},${r.remainingDue},${r.collectedOnBoarding},${r.totalCashCollected},${r.actualPassengerCount},${r.completedTicketCount},${r.noShowCount},${r.cancelledCount},${r.variance}`
      )
      .join("\n");
    const blob = new Blob(["\uFEFF" + header + body], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `QT_DoiSoatTaiChinh_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const ov = report?.overview;
  const maxSeriesRev = useMemo(() => {
    const list = report?.series || [];
    return Math.max(1, ...list.map((s) => s.realizedRevenue));
  }, [report?.series]);

  return (
    <div className="space-y-6 text-left">
      {/* Header Banner */}
      <div className="bg-white p-5 rounded-2xl border border-stone-200 shadow-xs flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Wallet className="w-5 h-5 text-emerald-700" />
            <h3 className="text-base font-black text-stone-900">Tài Chính, Đối Soát Chuyến & Sổ Quỹ Bất Biến</h3>
          </div>
          <p className="text-xs text-stone-500 mt-1">
            Phân tách rõ Giá trị vé, Phải thu, Tiền thực nhận (không cộng trùng tiền cọc), không tính vé hủy/no-show chưa thu tiền và tách riêng khoản thu hộ.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => handleOpenCollect()}
            className="px-3.5 py-2.5 bg-[#1b4332] hover:bg-emerald-800 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Thu tiền lên xe / Phụ phí</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setExpectedRefundDue(undefined);
              setAdjustBookingId(bookings[0]?.id || "");
              setAdjustType("refund");
              setAdjustAmount("");
              setAdjustTxCode("");
              setAdjustNotes("");
              setIsAdjustOpen(true);
            }}
            className="px-3.5 py-2.5 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Hoàn tiền / Điều chỉnh</span>
          </button>
          <button
            type="button"
            onClick={handleExportTripCsv}
            className="px-3.5 py-2.5 bg-stone-100 hover:bg-stone-200 text-stone-800 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Xuất CSV</span>
          </button>
        </div>
      </div>

      {notice && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 px-4 py-3 rounded-2xl text-xs font-bold flex items-center justify-between">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
            {notice}
          </span>
          <button type="button" onClick={() => setNotice("")} className="text-emerald-700 font-black cursor-pointer">
            ✕
          </button>
        </div>
      )}

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-800 px-4 py-3 rounded-2xl text-xs font-bold flex items-center gap-2">
          <ShieldAlert className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <TicketPayerReconciliation onRefresh={async()=>{await loadReport();await onRefreshAll?.()}}/>
      {report&&<section className="bg-white border border-amber-200 rounded-2xl p-4 space-y-3" aria-label="Chờ hoàn tiền"><h3 className="font-black text-stone-900">Chờ hoàn tiền / thu thừa</h3><p className="text-xs text-stone-600">Tự tính theo giá vé mới và sổ quỹ thực nhận. Chỉ xác nhận hoàn sau khi đã trả tiền thực tế; khoản dùng tín dụng bảo lưu cần đối soát riêng.</p>
      <strong className="block text-lg text-amber-900">{fmtMoney(collectibleBookings.reduce((sum,x)=>sum+x.ledger.overpaidAmount,0))}</strong>
      {collectibleBookings.filter(x=>x.ledger.overpaidAmount>0).length===0&&<p className="text-xs text-stone-500">Không có vé thu thừa.</p>}
      {collectibleBookings.filter(x=>x.ledger.overpaidAmount>0).map(({booking:b,ledger})=><div key={b.id} className="flex flex-wrap gap-2 items-center justify-between border-t pt-2"><div className="text-sm"><b>{b.ticketCode||b.id} · {b.passengerName}</b><p className="text-xs">Giá vé {fmtMoney(b.totalPrice)} · Thực nhận {fmtMoney(ledger.netCashCollected)} · Thu thừa {fmtMoney(ledger.overpaidAmount)}</p></div>{ledger.refundableCash>0?<button type="button" onClick={()=>{setExpectedRefundDue(ledger.refundableCash);setAdjustBookingId(b.id);setAdjustType("refund");setAdjustAmount(String(ledger.refundableCash));setAdjustMethod("bank_transfer");setAdjustTxCode("");setAdjustNotes("Hoàn tiền thu thừa do điều chỉnh giá vé");setIsAdjustOpen(true)}} className="rounded-xl border border-amber-300 px-3 py-2 text-xs font-bold text-amber-900">Ghi nhận đã hoàn tiền</button>:<span className="text-xs text-amber-900">Cần xử lý tín dụng bảo lưu</span>}</div>)}</section>}

      {/* Filters */}
      <div className="bg-white p-4 rounded-2xl border border-stone-200 flex flex-wrap gap-2.5 items-center justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <Filter className="w-4 h-4 text-stone-400 mr-1" />
          <select
            value={period}
            onChange={(e) => setPeriod(e.target.value as ReportPeriodFilter)}
            className="bg-stone-50 border border-stone-200 rounded-xl px-3 py-2 text-xs font-bold text-stone-800"
          >
            <option value="all">Tất cả thời gian</option>
            <option value="day">Theo ngày</option>
            <option value="week">Theo tuần</option>
            <option value="month">Theo tháng</option>
            <option value="year">Theo năm</option>
          </select>

          {period !== "all" && (
            <input
              type="date"
              value={referenceDate}
              onChange={(e) => setReferenceDate(e.target.value)}
              className="bg-stone-50 border border-stone-200 rounded-xl px-3 py-2 text-xs font-mono font-bold text-stone-800"
            />
          )}

          <select
            value={routeSelection}
            onChange={(e) => setRouteSelection(e.target.value)}
            className="bg-stone-50 border border-stone-200 rounded-xl px-3 py-2 text-xs font-bold text-stone-800"
          >
            <option value="all">Cả 2 chiều</option>
            <option value="Hà Nội ➔ Mộc Châu">Hà Nội ➔ Mộc Châu</option>
            <option value="Mộc Châu ➔ Hà Nội">Mộc Châu ➔ Hà Nội</option>
          </select>

          <select
            value={vehicleId}
            onChange={(e) => setVehicleId(e.target.value)}
            className="bg-stone-50 border border-stone-200 rounded-xl px-3 py-2 text-xs font-bold text-stone-800"
          >
            <option value="all">Tất cả xe</option>
            {vehicles.map((v) => (
              <option key={v.id} value={v.id}>
                {v.plate} ({v.model})
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="bg-stone-50 border border-stone-200 rounded-xl px-3 py-2 text-xs font-bold text-stone-800"
          >
            <option value="all">Mọi trạng thái vé</option>
            <option value="awaiting_payment">Chờ cọc</option>
            <option value="pending_admin_confirmation">Chờ đối chiếu cọc</option>
            <option value="confirmed">Đã xác nhận</option>
            <option value="completed">Hoàn thành</option>
            <option value="no_show">Không đến</option>
            <option value="cancelled">Đã hủy</option>
            <option value="payment_invalid">Chuyển khoản muộn / ngoại lệ</option>
          </select>
        </div>

        <button
          type="button"
          onClick={() => void loadReport()}
          disabled={loading}
          className="px-3 py-2 bg-stone-100 hover:bg-stone-200 text-stone-700 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
          <span>Làm mới</span>
        </button>
      </div>

      {/* 8 Financial KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white p-4 rounded-2xl border border-stone-200 shadow-2xs">
          <span className="text-[10px] font-bold uppercase text-stone-400 block">1. Tổng giá trị vé đặt</span>
          <strong className="text-lg sm:text-xl font-black text-stone-900 font-mono mt-1 block">
            {fmtMoney(ov?.totalBookedTicketValue || 0)}
          </strong>
          <span className="text-[11px] text-stone-500">Không tính vé hủy/no-show</span>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-stone-200 shadow-2xs">
          <span className="text-[10px] font-bold uppercase text-emerald-700 block">2. Cọc thực tế đã nhận</span>
          <strong className="text-lg sm:text-xl font-black text-emerald-700 font-mono mt-1 block">
            {fmtMoney(ov?.totalDepositReceived || 0)}
          </strong>
          <span className="text-[11px] text-stone-500">Tiền cọc xác thực ngân hàng</span>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-stone-200 shadow-2xs">
          <span className="text-[10px] font-bold uppercase text-amber-700 block">3. Còn phải thu lên xe</span>
          <strong className="text-lg sm:text-xl font-black text-amber-700 font-mono mt-1 block">
            {fmtMoney(ov?.totalRemainingReceivable || 0)}
          </strong>
          <span className="text-[11px] text-stone-500">Khoản phải thu tài xế/nhà xe</span>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-stone-200 shadow-2xs">
          <span className="text-[10px] font-bold uppercase text-sky-700 block">4. Đã thu khi lên xe</span>
          <strong className="text-lg sm:text-xl font-black text-sky-700 font-mono mt-1 block">
            {fmtMoney(ov?.totalCollectedOnBoarding || 0)}
          </strong>
          <span className="text-[11px] text-stone-500">Tiền mặt & CK phần còn lại + phụ phí</span>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-stone-200 shadow-2xs">
          <span className="text-[10px] font-bold uppercase text-stone-500 block">5. Tiền cọc đã hoàn</span>
          <strong className="text-lg sm:text-xl font-black text-stone-700 font-mono mt-1 block">
            {fmtMoney(ov?.totalRefundedDeposits || 0)}
          </strong>
          <span className="text-[11px] text-stone-500">Hoàn hợp lệ &gt;= 3 ngày</span>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-stone-200 shadow-2xs">
          <span className="text-[10px] font-bold uppercase text-indigo-700 block">6. Cọc bảo lưu 6 tháng</span>
          <strong className="text-lg sm:text-xl font-black text-indigo-700 font-mono mt-1 block">
            {fmtMoney(ov?.totalReservedDeposits6Months || 0)}
          </strong>
          <span className="text-[11px] text-stone-500">Số dư khách giữ lại trừ vé sau</span>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-stone-200 shadow-2xs">
          <span className="text-[10px] font-bold uppercase text-rose-700 block">7. Mất cọc theo chính sách</span>
          <strong className="text-lg sm:text-xl font-black text-rose-700 font-mono mt-1 block">
            {fmtMoney(ov?.totalForfeitedDeposits || 0)}
          </strong>
          <span className="text-[11px] text-stone-500">Hủy muộn &lt; 3 ngày / không đến</span>
        </div>

        <div className="bg-emerald-900 p-4 rounded-2xl border border-emerald-800 text-white shadow-sm">
          <span className="text-[10px] font-bold uppercase text-emerald-200 block">8. Doanh thu thực tế đã thu</span>
          <strong className="text-lg sm:text-xl font-black text-white font-mono mt-1 block">
            {fmtMoney(ov?.totalRealizedCashNet || 0)}
          </strong>
          <span className="text-[11px] text-emerald-200">Thực thu ròng (không tính thu hộ)</span>
        </div>
      </div>

      {/* Partner collected on behalf isolation notice */}
      {(ov?.partnerCollectedOnBehalfTotal || 0) > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl px-4 py-3 text-xs text-amber-950 flex flex-wrap items-center justify-between gap-2">
          <span>
            <strong>Khoản thu hộ đối tác (tách khỏi doanh thu QT):</strong>{" "}
            <strong className="font-mono">{fmtMoney(ov?.partnerCollectedOnBehalfTotal || 0)}</strong> — được theo dõi riêng trong mục Công nợ.
          </span>
        </div>
      )}

      {/* Revenue & Passenger Chart */}
      <div className="bg-white p-5 rounded-2xl border border-stone-200 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-emerald-700" />
            <h4 className="text-sm font-black text-stone-900">Biểu Đồ Doanh Thu Thực Thu & Lượt Khách</h4>
          </div>
          <div className="flex bg-stone-100 p-1 rounded-xl text-xs font-bold">
            <button
              type="button"
              onClick={() => setGranularity("day")}
              className={`px-3 py-1 rounded-lg cursor-pointer ${
                granularity === "day" ? "bg-white text-emerald-900 shadow-2xs" : "text-stone-600"
              }`}
            >
              Theo ngày
            </button>
            <button
              type="button"
              onClick={() => setGranularity("month")}
              className={`px-3 py-1 rounded-lg cursor-pointer ${
                granularity === "month" ? "bg-white text-emerald-900 shadow-2xs" : "text-stone-600"
              }`}
            >
              Theo tháng
            </button>
          </div>
        </div>

        {!report?.series?.length ? (
          <p className="text-xs text-stone-500 py-6 text-center">Chưa có dữ liệu doanh thu trong bộ lọc đang chọn.</p>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 gap-3 items-end pt-2">
            {report.series.slice(-16).map((pt) => {
              const pct = Math.max(8, Math.round((pt.realizedRevenue / maxSeriesRev) * 100));
              return (
                <div key={pt.key} className="flex flex-col items-center gap-1.5">
                  <span className="text-[10px] font-mono font-bold text-emerald-800">
                    {pt.realizedRevenue >= 1_000_000
                      ? `${(pt.realizedRevenue / 1_000_000).toFixed(1)}M`
                      : `${Math.round(pt.realizedRevenue / 1000)}k`}
                  </span>
                  <div className="w-full h-28 bg-stone-100 rounded-xl flex items-end overflow-hidden p-1">
                    <div
                      className="w-full bg-emerald-700 rounded-lg transition-all"
                      style={{ height: `${pct}%` }}
                      title={`${pt.label}: Thực thu ${fmtMoney(pt.realizedRevenue)} • ${pt.passengers} khách`}
                    />
                  </div>
                  <span className="text-[10px] font-mono font-bold text-stone-700">{pt.label}</span>
                  <span className="text-[10px] text-stone-500">{pt.passengers} khách</span>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Trip-by-trip & Direction-by-direction Reconciliation */}
      <div className="bg-white rounded-2xl border border-stone-200 shadow-xs overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-stone-100 flex items-center justify-between">
          <div>
            <h4 className="text-sm font-black text-stone-900">Đối Soát Từng Chuyến (Tách Riêng Chiều Đi / Chiều Về)</h4>
            <p className="text-[11px] text-stone-500 mt-0.5">
              Chênh lệch âm (-) cho biết số tiền còn phải thu trên chuyến hoặc ảnh hưởng do hủy/không đến.
            </p>
          </div>
          <span className="text-xs font-bold text-stone-600">{report?.tripRows?.length || 0} chuyến</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-stone-50 border-b border-stone-200 text-stone-600 font-bold text-[10px] uppercase">
              <tr>
                <th className="p-3">Ngày / Giờ / Chiều</th>
                <th className="p-3">Xe</th>
                <th className="p-3 text-right">Giá trị vé</th>
                <th className="p-3 text-right">Cọc đã nhận</th>
                <th className="p-3 text-right">Còn phải thu</th>
                <th className="p-3 text-right">Thu lên xe</th>
                <th className="p-3 text-right">Thực nhận</th>
                <th className="p-3 text-center">Khách / HT / KĐ / Hủy</th>
                <th className="p-3 text-right">Chênh lệch</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {(report?.tripRows || []).length === 0 ? (
                <tr>
                  <td colSpan={9} className="p-6 text-center text-stone-500">
                    Chưa có chuyến nào khớp bộ lọc.
                  </td>
                </tr>
              ) : (
                (report?.tripRows || []).map((row) => (
                  <tr key={row.tripKey} className="hover:bg-stone-50/70">
                    <td className="p-3">
                      <div className="font-bold text-stone-900">
                        {row.travelDate} · <span className="font-mono text-emerald-800">{row.departureTime}</span>
                      </div>
                      <div className="text-[11px] text-stone-500">{row.routeSelection}</div>
                    </td>
                    <td className="p-3 font-mono text-[11px] text-stone-700">
                      {row.vehiclePlate || <span className="text-stone-400">Chưa gán xe</span>}
                    </td>
                    <td className="p-3 text-right font-mono font-bold text-stone-900">
                      {fmtMoney(row.totalTicketValue)}
                    </td>
                    <td className="p-3 text-right font-mono font-bold text-emerald-700">
                      {fmtMoney(row.depositReceived)}
                    </td>
                    <td className="p-3 text-right font-mono font-bold text-amber-700">
                      {fmtMoney(row.remainingDue)}
                    </td>
                    <td className="p-3 text-right font-mono font-bold text-sky-700">
                      {fmtMoney(row.collectedOnBoarding)}
                    </td>
                    <td className="p-3 text-right font-mono font-black text-emerald-900">
                      {fmtMoney(row.totalCashCollected)}
                    </td>
                    <td className="p-3 text-center font-mono text-[11px]">
                      <span className="font-bold text-stone-900">{row.actualPassengerCount}</span> /{" "}
                      <span className="text-emerald-700">{row.completedTicketCount}</span> /{" "}
                      <span className="text-amber-700">{row.noShowCount}</span> /{" "}
                      <span className="text-red-700">{row.cancelledCount}</span>
                    </td>
                    <td
                      className={`p-3 text-right font-mono font-bold ${
                        row.variance < 0
                          ? "text-amber-700"
                          : row.variance > 0
                            ? "text-emerald-700"
                            : "text-stone-600"
                      }`}
                    >
                      {row.variance >= 0 ? "+" : ""}
                      {fmtMoney(row.variance)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Immutable Payment Ledger */}
      <div className="bg-white rounded-2xl border border-stone-200 shadow-xs overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-stone-100 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="text-sm font-black text-stone-900">Nhật Ký Giao Dịch Thanh Toán Bất Biến</h4>
            <p className="text-[11px] text-stone-500 mt-0.5">
              Chống ghi nhận trùng mã giao dịch. Mọi khoản hoàn tiền hoặc sửa sai đều tạo bút toán đối ứng mới, không xóa lịch sử cũ.
            </p>
          </div>
          <span className="text-xs font-bold text-stone-600">{report?.transactions?.length || 0} giao dịch</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-stone-50 border-b border-stone-200 text-stone-600 font-bold text-[10px] uppercase">
              <tr>
                <th className="p-3">Mã GD / Thời gian</th>
                <th className="p-3">Mã vé</th>
                <th className="p-3">Loại & Hình thức</th>
                <th className="p-3 text-right">Số tiền</th>
                <th className="p-3">Người xác nhận</th>
                <th className="p-3">Ghi chú & Chứng từ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {(report?.transactions || []).length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-6 text-center text-stone-500">
                    Chưa có giao dịch thanh toán nào được ghi nhận.
                  </td>
                </tr>
              ) : (
                (report?.transactions || []).map((tx) => (
                  <tr key={tx.id} className="hover:bg-stone-50/70">
                    <td className="p-3">
                      <div className="font-mono font-bold text-stone-900">{tx.transactionCode}</div>
                      <div className="text-[10px] text-stone-500">
                        {new Date(tx.timestamp).toLocaleString("vi-VN")}
                      </div>
                    </td>
                    <td className="p-3 font-mono font-bold text-emerald-800">{tx.ticketCode}</td>
                    <td className="p-3">
                      <div className="font-bold text-stone-800">{TX_TYPE_LABEL[tx.type] || tx.type}</div>
                      <div className="text-[10px] text-stone-500">{METHOD_LABEL[tx.method] || tx.method}</div>
                    </td>
                    <td
                      className={`p-3 text-right font-mono font-black ${
                        tx.signedAmount < 0 ? "text-red-700" : "text-emerald-800"
                      }`}
                    >
                      {tx.signedAmount >= 0 ? "+" : ""}
                      {fmtMoney(tx.signedAmount)}
                    </td>
                    <td className="p-3 text-[11px] text-stone-700">{tx.confirmedBy}</td>
                    <td className="p-3 text-[11px] text-stone-600 max-w-xs">
                      <div>{tx.notes || "-"}</div>
                      {tx.proofUrl && (
                        <a
                          href={tx.proofUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-emerald-700 font-bold underline"
                        >
                          Xem chứng từ
                        </a>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal: Record On-Boarding Payment */}
      {isCollectOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 p-4 flex items-center justify-center">
          <div className="bg-white rounded-3xl max-w-md w-full p-5 sm:p-6 shadow-2xl border border-stone-200 space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="text-base font-black text-stone-900 flex items-center gap-2">
                <Banknote className="w-5 h-5 text-emerald-700" />
                <span>Thu Tiền Lên Xe / Phụ Phí</span>
              </h4>
              <button type="button" onClick={() => setIsCollectOpen(false)} className="p-1.5 text-stone-500 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitCollect} className="space-y-3">
              <div>
                <label className="text-xs font-bold text-stone-700 block mb-1">Chọn vé cần thu</label>
                <select
                  required
                  value={collectBookingId}
                  onChange={(e) => handleSelectCollectBooking(e.target.value)}
                  className="w-full p-2.5 bg-stone-50 border border-stone-300 rounded-xl text-xs font-bold text-stone-900"
                >
                  <option value="">-- Chọn vé --</option>
                  {collectibleBookings.map(({ booking: b, ledger }) => (
                    <option key={b.id} value={b.id}>
                      {b.ticketCode || b.id} · {b.passengerName} ({b.travelDate}) · Còn thu: {fmtMoney(ledger.remainingDue)}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-xs font-bold text-stone-700 block mb-1">Loại thu</label>
                  <select
                    value={collectType}
                    onChange={(e) => setCollectType(e.target.value as any)}
                    className="w-full p-2.5 bg-stone-50 border border-stone-300 rounded-xl text-xs font-bold text-stone-900"
                  >
                    <option value="remaining_on_boarding">Thu phần còn lại</option>
                    <option value="extra_surcharge">Thu thêm phụ phí</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-bold text-stone-700 block mb-1">Hình thức</label>
                  <select
                    value={collectMethod}
                    onChange={(e) => setCollectMethod(e.target.value as any)}
                    className="w-full p-2.5 bg-stone-50 border border-stone-300 rounded-xl text-xs font-bold text-stone-900"
                  >
                    <option value="cash">Tiền mặt</option>
                    <option value="bank_transfer">Chuyển khoản</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-stone-700 block mb-1">Số tiền thu (VNĐ)</label>
                <input
                  type="number"
                  min={1000}
                  step={1000}
                  required
                  value={collectAmount}
                  onChange={(e) => setCollectAmount(e.target.value)}
                  className="w-full p-2.5 bg-stone-50 border border-stone-300 rounded-xl text-sm font-mono font-bold text-stone-900"
                />
              </div>

              {collectMethod === "bank_transfer" && (
                <div>
                  <label className="text-xs font-bold text-stone-700 block mb-1">Mã giao dịch ngân hàng (chống trùng) *</label>
                  <input
                    type="text"
                    required
                    value={collectTxCode}
                    onChange={(e) => setCollectTxCode(e.target.value)}
                    placeholder="VD: MBFT123456"
                    className="w-full p-2.5 bg-stone-50 border border-stone-300 rounded-xl text-xs font-mono font-bold text-stone-900"
                  />
                </div>
              )}

              <div>
                <label className="text-xs font-bold text-stone-700 block mb-1">Ghi chú</label>
                <input
                  type="text"
                  value={collectNotes}
                  onChange={(e) => setCollectNotes(e.target.value)}
                  placeholder="Tài xế thu tiền mặt khi khách lên xe..."
                  className="w-full p-2.5 bg-stone-50 border border-stone-300 rounded-xl text-xs text-stone-900"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsCollectOpen(false)}
                  className="px-4 py-2.5 bg-stone-100 text-stone-700 rounded-xl text-xs font-bold cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={submittingCollect}
                  className="px-4 py-2.5 bg-[#1b4332] text-white rounded-xl text-xs font-bold cursor-pointer disabled:opacity-50"
                >
                  {submittingCollect ? "Đang lưu..." : "Xác nhận thu tiền"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Refund / Immutable Adjustment */}
      {isAdjustOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 p-4 flex items-center justify-center">
          <div className="bg-white rounded-3xl max-w-md w-full p-5 sm:p-6 shadow-2xl border border-stone-200 space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="text-base font-black text-stone-900 flex items-center gap-2">
                <RotateCcw className="w-5 h-5 text-amber-700" />
                <span>Hoàn Tiền / Bút Toán Điều Chỉnh</span>
              </h4>
              <button type="button" onClick={() => setIsAdjustOpen(false)} className="p-1.5 text-stone-500 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-stone-500">
              Giao dịch đã xác nhận không bị xóa hoặc ghi đè. Bút toán mới sẽ được ghi nối tiếp để đảm bảo đối soát minh bạch.
            </p>

            <form onSubmit={handleSubmitAdjust} className="space-y-3">
              {expectedRefundDue!==undefined&&<p className="rounded-xl bg-amber-50 p-2 text-xs text-amber-900">Chỉ bấm lưu sau khi đã hoàn tiền cho đúng người thanh toán. Hệ thống không tự chuyển khoản ngân hàng.</p>}
              <div>
                <label className="text-xs font-bold text-stone-700 block mb-1">Chọn vé</label>
                <select
                  required
                  value={adjustBookingId}
                  disabled={expectedRefundDue!==undefined}
                  onChange={(e) => setAdjustBookingId(e.target.value)}
                  className="w-full p-2.5 bg-stone-50 border border-stone-300 rounded-xl text-xs font-bold text-stone-900"
                >
                  <option value="">-- Chọn vé --</option>
                  {bookings.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.ticketCode || b.id} · {b.passengerName} ({b.travelDate})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-xs font-bold text-stone-700 block mb-1">Loại bút toán</label>
                  <select
                    value={adjustType}
                    disabled={expectedRefundDue!==undefined}
                    onChange={(e) => setAdjustType(e.target.value as any)}
                    className="w-full p-2.5 bg-stone-50 border border-stone-300 rounded-xl text-xs font-bold text-stone-900"
                  >
                    <option value="refund">Hoàn tiền khách (-)</option>
                    <option value="adjustment">Điều chỉnh sổ quỹ (+/-)</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-bold text-stone-700 block mb-1">Hình thức</label>
                  <select
                    value={adjustMethod}
                    onChange={(e) => setAdjustMethod(e.target.value as any)}
                    className="w-full p-2.5 bg-stone-50 border border-stone-300 rounded-xl text-xs font-bold text-stone-900"
                  >
                    <option value="bank_transfer">Chuyển khoản</option>
                    <option value="cash">Tiền mặt</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-stone-700 block mb-1">
                  {adjustType === "refund" ? "Số tiền hoàn (VNĐ)" : "Số tiền điều chỉnh (âm để giảm, dương để tăng)"}
                </label>
                <input
                  type="number"
                  required
                  min={expectedRefundDue!==undefined?1:undefined}
                  max={expectedRefundDue}
                  value={adjustAmount}
                  onChange={(e) => setAdjustAmount(e.target.value)}
                  className="w-full p-2.5 bg-stone-50 border border-stone-300 rounded-xl text-sm font-mono font-bold text-stone-900"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-stone-700 block mb-1">Mã tham chiếu (nếu có)</label>
                <input
                  type="text"
                  required={expectedRefundDue!==undefined&&adjustMethod==="bank_transfer"}
                  value={adjustTxCode}
                  onChange={(e) => setAdjustTxCode(e.target.value)}
                  placeholder="Để trống để tự sinh mã ADJ_..."
                  className="w-full p-2.5 bg-stone-50 border border-stone-300 rounded-xl text-xs font-mono text-stone-900"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-stone-700 block mb-1">Lý do bắt buộc *</label>
                <input
                  type="text"
                  required
                  value={adjustNotes}
                  onChange={(e) => setAdjustNotes(e.target.value)}
                  placeholder="Ghi rõ lý do hoàn tiền / điều chỉnh..."
                  className="w-full p-2.5 bg-stone-50 border border-stone-300 rounded-xl text-xs text-stone-900"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsAdjustOpen(false)}
                  className="px-4 py-2.5 bg-stone-100 text-stone-700 rounded-xl text-xs font-bold cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={submittingAdjust}
                  className="px-4 py-2.5 bg-amber-700 text-white rounded-xl text-xs font-bold cursor-pointer disabled:opacity-50"
                >
                  {submittingAdjust ? "Đang lưu..." : "Lưu bút toán mới"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
