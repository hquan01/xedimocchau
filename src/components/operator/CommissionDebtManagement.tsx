import React, { useState, useEffect, useCallback } from "react";
import {
  AlertTriangle,
  Calculator,
  CheckCircle2,
  Download,
  Plus,
  RefreshCw,
  Trash2,
  X,
} from "lucide-react";
import type {
  DebtCategory,
  DebtDirection,
  DebtGroup,
  DebtRecord,
} from "../../types";
import type { DebtSummaryMetrics } from "../../lib/financialReconciliation";
import {
  deleteDebtApi,
  fetchDebtsApi,
  payDebtApi,
  saveDebtApi,
} from "../../lib/bookingApi";

interface CommissionDebtManagementProps {
  initialDebts?: DebtRecord[];
  onRefreshAll?: () => Promise<void> | void;
}

const GROUP_LABELS: Record<DebtGroup, string> = {
  agent: "Đại lý",
  sale: "Sale",
  partner: "Đối tác",
  affiliate: "Đơn vị liên kết",
  customer: "Khách hàng",
};

const CATEGORY_LABELS: Record<DebtCategory, string> = {
  qt_commission: "Hoa hồng QT",
  partner_collected_on_behalf: "Khoản thu hộ đối tác (tách riêng)",
  partner_settlement: "Quyết toán đối tác / vé",
  customer_balance: "Công nợ khách hàng",
  other: "Công nợ khác",
};

const fmtMoney = (n: number) => `${Math.round(n || 0).toLocaleString("vi-VN")}đ`;

export default function CommissionDebtManagement({
  initialDebts,
  onRefreshAll,
}: CommissionDebtManagementProps) {
  const [debts, setDebts] = useState<DebtRecord[]>(initialDebts || []);
  const [summary, setSummary] = useState<DebtSummaryMetrics | null>(null);
  const [groupFilter, setGroupFilter] = useState<string>("all");
  const [directionFilter, setDirectionFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  // Create/Edit Debt Modal
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editId, setEditId] = useState<string | undefined>(undefined);
  const [formGroup, setFormGroup] = useState<DebtGroup>("partner");
  const [formPartyName, setFormPartyName] = useState("");
  const [formPartyPhone, setFormPartyPhone] = useState("");
  const [formDirection, setFormDirection] = useState<DebtDirection>("receivable");
  const [formCategory, setFormCategory] = useState<DebtCategory>("qt_commission");
  const [formServiceRef, setFormServiceRef] = useState("");
  const [formTotalAmount, setFormTotalAmount] = useState("");
  const [formDueDate, setFormDueDate] = useState(() =>
    new Date(Date.now() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10)
  );
  const [formThuHo, setFormThuHo] = useState(false);
  const [formProofNotes, setFormProofNotes] = useState("");
  const [saving, setSaving] = useState(false);

  // Pay Debt Modal
  const [payTarget, setPayTarget] = useState<DebtRecord | null>(null);
  const [payAmount, setPayAmount] = useState("");
  const [payMethod, setPayMethod] = useState<"bank_transfer" | "cash">("bank_transfer");
  const [payTxCode, setPayTxCode] = useState("");
  const [payNote, setPayNote] = useState("");
  const [paying, setPaying] = useState(false);

  const loadDebts = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetchDebtsApi();
      setDebts(res.debts || []);
      setSummary(res.summary);
    } catch (err: any) {
      setError(err?.message || "Không tải được danh sách công nợ.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDebts();
  }, [loadDebts]);

  const openCreateModal = () => {
    setEditId(undefined);
    setFormGroup("partner");
    setFormPartyName("");
    setFormPartyPhone("");
    setFormDirection("receivable");
    setFormCategory("qt_commission");
    setFormServiceRef("");
    setFormTotalAmount("");
    setFormDueDate(new Date(Date.now() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10));
    setFormThuHo(false);
    setFormProofNotes("");
    setIsFormOpen(true);
  };

  const handleSaveDebt = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      const res = await saveDebtApi({
        id: editId,
        group: formGroup,
        partyName: formPartyName.trim(),
        partyPhone: formPartyPhone.trim(),
        direction: formDirection,
        category: formThuHo ? "partner_collected_on_behalf" : formCategory,
        isPartnerCollectedOnBehalf: formThuHo || formCategory === "partner_collected_on_behalf",
        serviceReference: formServiceRef.trim(),
        totalAmount: Number(formTotalAmount || 0),
        dueDate: formDueDate,
        proofNotes: formProofNotes.trim(),
      });
      setDebts(res.debts);
      setSummary(res.summary);
      setIsFormOpen(false);
      setNotice(`Đã lưu khoản công nợ cho ${res.debt.partyName}.`);
      if (onRefreshAll) await onRefreshAll();
    } catch (err: any) {
      setError(err?.message || "Lỗi lưu khoản công nợ.");
    } finally {
      setSaving(false);
    }
  };

  const handleOpenPay = (debt: DebtRecord) => {
    setPayTarget(debt);
    setPayAmount(String(debt.remainingAmount));
    setPayMethod("bank_transfer");
    setPayTxCode("");
    setPayNote("");
  };

  const handleConfirmPay = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payTarget) return;
    setPaying(true);
    setError("");
    try {
      const res = await payDebtApi(payTarget.id, {
        amount: Number(payAmount || 0),
        method: payMethod,
        transactionCode: payTxCode.trim() || undefined,
        note: payNote.trim() || undefined,
      });
      setDebts(res.debts);
      setSummary(res.summary);
      setPayTarget(null);
      setNotice(`Đã ghi nhận thanh toán công nợ cho ${res.debt.partyName}.`);
      if (onRefreshAll) await onRefreshAll();
    } catch (err: any) {
      setError(err?.message || "Không thể ghi nhận thanh toán công nợ.");
    } finally {
      setPaying(false);
    }
  };

  const handleDeleteDebt = async (debt: DebtRecord) => {
    setError("");
    try {
      const res = await deleteDebtApi(debt.id);
      setDebts(res.debts);
      setSummary(res.summary);
      setNotice(`Đã xóa khoản công nợ ${debt.partyName}.`);
      if (onRefreshAll) await onRefreshAll();
    } catch (err: any) {
      setError(err?.message || "Không xóa được khoản công nợ.");
    }
  };

  const filtered = debts.filter((d) => {
    if (groupFilter !== "all" && d.group !== groupFilter) return false;
    if (directionFilter !== "all" && d.direction !== directionFilter) return false;
    if (statusFilter !== "all" && d.status !== statusFilter) return false;
    return true;
  });

  const handleExportCSV = () => {
    const header = "Nhóm,Đối tác/Khách,SĐT,Chiều nợ,Loại,Thu hộ,Tổng tiền,Đã trả,Còn lại,Hạn trả,Trạng thái,Ghi chú\n";
    const rows = filtered
      .map(
        (d) =>
          `"${GROUP_LABELS[d.group]}","${d.partyName}","${d.partyPhone || ""}","${
            d.direction === "receivable" ? "Phải thu" : "Phải trả"
          }","${CATEGORY_LABELS[d.category] || d.category}","${d.isPartnerCollectedOnBehalf ? "Thu hộ" : "Không"}",${
            d.totalAmount
          },${d.paidAmount},${d.remainingAmount},"${d.dueDate}","${d.status}","${(d.proofNotes || "").replace(/"/g, "'")}"`
      )
      .join("\n");
    const blob = new Blob(["\uFEFF" + header + rows], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `QT_CongNo_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const totalReceivableRem = summary?.totalReceivableRemaining ?? 0;
  const totalPayableRem = summary?.totalPayableRemaining ?? 0;
  const totalThuHo = summary?.partnerCollectedOnBehalfTotal ?? 0;
  const overdueCount = summary?.overdueCount ?? 0;

  return (
    <div className="space-y-6 text-left">
      {/* Header Banner */}
      <div className="bg-white p-5 rounded-2xl border border-stone-200 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 shadow-xs">
        <div>
          <div className="flex items-center space-x-2">
            <Calculator className="w-5 h-5 text-emerald-700" />
            <h3 className="text-base font-black text-stone-900">Quản Lý Công Nợ Mở Rộng (Đại Lý, Sale, Đối Tác, Khách)</h3>
          </div>
          <p className="text-xs text-stone-500 mt-1">
            Quản lý thủ công bởi Chủ xe (chưa tạo tài khoản cho đại lý/sale). Khoản thu hộ đối tác được tách riêng để không tính nhầm vào doanh thu QT Limousine.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={openCreateModal}
            className="px-4 py-2.5 bg-[#1b4332] hover:bg-emerald-800 text-white text-xs font-bold rounded-xl flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Thêm Công Nợ</span>
          </button>
          <button
            type="button"
            onClick={handleExportCSV}
            className="px-4 py-2.5 bg-stone-100 hover:bg-stone-200 text-stone-800 text-xs font-bold rounded-xl flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Xuất CSV</span>
          </button>
        </div>
      </div>

      {notice && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 px-4 py-3 rounded-2xl text-xs font-bold flex items-center justify-between">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-700" />
            {notice}
          </span>
          <button type="button" onClick={() => setNotice("")} className="cursor-pointer font-black">✕</button>
        </div>
      )}

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-800 px-4 py-3 rounded-2xl text-xs font-bold flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* 4 Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white p-4 rounded-2xl border border-stone-200 shadow-2xs">
          <span className="text-[10px] text-emerald-700 font-bold uppercase block">Còn phải thu (Receivable)</span>
          <strong className="text-xl font-black text-emerald-800 font-mono mt-1 block">{fmtMoney(totalReceivableRem)}</strong>
          <span className="text-[11px] text-stone-500">Đại lý / Đối tác / Khách còn nợ QT</span>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-stone-200 shadow-2xs">
          <span className="text-[10px] text-amber-700 font-bold uppercase block">Còn phải trả (Payable)</span>
          <strong className="text-xl font-black text-amber-700 font-mono mt-1 block">{fmtMoney(totalPayableRem)}</strong>
          <span className="text-[11px] text-stone-500">Hoa hồng Sale / Đối tác cần chi</span>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-stone-200 shadow-2xs">
          <span className="text-[10px] text-indigo-700 font-bold uppercase block">Thu hộ đối tác còn giữ</span>
          <strong className="text-xl font-black text-indigo-700 font-mono mt-1 block">{fmtMoney(totalThuHo)}</strong>
          <span className="text-[11px] text-stone-500">Tách khỏi doanh thu nhà xe</span>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-stone-200 shadow-2xs">
          <span className="text-[10px] text-rose-700 font-bold uppercase block">Khoản quá hạn</span>
          <strong className="text-xl font-black text-rose-700 font-mono mt-1 block">{overdueCount} khoản</strong>
          <span className="text-[11px] text-stone-500">Cần nhắc đối soát thanh toán</span>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-stone-50 p-4 rounded-2xl border border-stone-200 flex flex-wrap gap-2 items-center justify-between">
        <div className="flex flex-wrap gap-2">
          <select
            value={groupFilter}
            onChange={(e) => setGroupFilter(e.target.value)}
            className="bg-white border border-stone-200 rounded-xl px-3 py-2 text-xs font-bold text-stone-800"
          >
            <option value="all">Tất cả nhóm (5 nhóm)</option>
            {Object.entries(GROUP_LABELS).map(([k, label]) => (
              <option key={k} value={k}>
                {label}
              </option>
            ))}
          </select>

          <select
            value={directionFilter}
            onChange={(e) => setDirectionFilter(e.target.value)}
            className="bg-white border border-stone-200 rounded-xl px-3 py-2 text-xs font-bold text-stone-800"
          >
            <option value="all">Phải thu & Phải trả</option>
            <option value="receivable">Phải thu</option>
            <option value="payable">Phải trả</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="bg-white border border-stone-200 rounded-xl px-3 py-2 text-xs font-bold text-stone-800"
          >
            <option value="all">Mọi trạng thái</option>
            <option value="pending">Chưa trả</option>
            <option value="partial">Trả một phần</option>
            <option value="overdue">Quá hạn</option>
            <option value="settled">Đã tất toán</option>
          </select>
        </div>

        <button
          type="button"
          onClick={() => void loadDebts()}
          className="px-3 py-2 bg-white border border-stone-200 rounded-xl text-xs font-bold text-stone-700 flex items-center gap-1.5 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
          <span>Đồng bộ ({filtered.length})</span>
        </button>
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-stone-200 overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-stone-50 border-b border-stone-200 text-stone-600 font-bold text-[10px] uppercase">
              <tr>
                <th className="p-3.5">Nhóm & Đối tượng</th>
                <th className="p-3.5">Chiều / Loại</th>
                <th className="p-3.5 text-right">Tổng nợ</th>
                <th className="p-3.5 text-right">Đã trả</th>
                <th className="p-3.5 text-right">Còn lại</th>
                <th className="p-3.5">Hạn trả</th>
                <th className="p-3.5 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-6 text-center text-stone-500">
                    Chưa có khoản công nợ nào. Bấm &quot;Thêm Công Nợ&quot; để bắt đầu theo dõi.
                  </td>
                </tr>
              ) : (
                filtered.map((d) => (
                  <tr key={d.id} className="hover:bg-stone-50/60">
                    <td className="p-3.5">
                      <span className="inline-block text-[10px] font-bold uppercase px-2 py-0.5 rounded-md bg-stone-100 text-stone-700 mb-1">
                        {GROUP_LABELS[d.group]}
                      </span>
                      <div className="font-bold text-stone-900">{d.partyName}</div>
                      {d.partyPhone && <div className="text-[11px] font-mono text-stone-500">{d.partyPhone}</div>}
                      {d.serviceReference && <div className="text-[10px] text-stone-500">{d.serviceReference}</div>}
                    </td>
                    <td className="p-3.5">
                      <span
                        className={`inline-block px-2 py-0.5 rounded-md text-[10px] font-bold ${
                          d.direction === "receivable"
                            ? "bg-emerald-50 text-emerald-800"
                            : "bg-amber-50 text-amber-800"
                        }`}
                      >
                        {d.direction === "receivable" ? "Phải thu" : "Phải trả"}
                      </span>
                      <div className="text-[11px] text-stone-600 mt-1">
                        {CATEGORY_LABELS[d.category] || d.category}
                      </div>
                      {d.isPartnerCollectedOnBehalf && (
                        <span className="inline-block text-[10px] font-bold text-indigo-700 bg-indigo-50 px-1.5 py-0.5 rounded mt-1">
                          Thu hộ (không tính DT)
                        </span>
                      )}
                    </td>
                    <td className="p-3.5 text-right font-mono font-bold text-stone-900">{fmtMoney(d.totalAmount)}</td>
                    <td className="p-3.5 text-right font-mono text-emerald-700">{fmtMoney(d.paidAmount)}</td>
                    <td className="p-3.5 text-right font-mono font-black text-amber-700">
                      {fmtMoney(d.remainingAmount)}
                    </td>
                    <td className="p-3.5 font-mono text-[11px]">
                      <div>{d.dueDate}</div>
                      <span
                        className={`inline-block text-[10px] font-sans font-bold mt-0.5 ${
                          d.status === "settled"
                            ? "text-emerald-700"
                            : d.status === "overdue"
                              ? "text-red-700"
                              : "text-amber-700"
                        }`}
                      >
                        {d.status === "settled"
                          ? "Đã tất toán"
                          : d.status === "overdue"
                            ? "Quá hạn"
                            : d.status === "partial"
                              ? "Trả 1 phần"
                              : "Chưa trả"}
                      </span>
                    </td>
                    <td className="p-3.5 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        {d.remainingAmount > 0 && (
                          <button
                            type="button"
                            onClick={() => handleOpenPay(d)}
                            className="px-2.5 py-1.5 bg-[#1b4332] hover:bg-emerald-800 text-white rounded-lg text-[11px] font-bold cursor-pointer"
                          >
                            Thanh toán
                          </button>
                        )}
                        {d.paidAmount === 0 && (
                          <button
                            type="button"
                            onClick={() => void handleDeleteDebt(d)}
                            className="p-1.5 text-red-600 hover:bg-red-50 rounded-lg cursor-pointer"
                            title="Xóa khoản công nợ chưa phát sinh thu chi"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create Debt Modal */}
      {isFormOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 p-4 flex items-center justify-center">
          <div className="bg-white rounded-3xl max-w-md w-full p-5 sm:p-6 shadow-2xl border border-stone-200 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h4 className="text-base font-black text-stone-900">Thêm Khoản Công Nợ</h4>
              <button type="button" onClick={() => setIsFormOpen(false)} className="p-1 text-stone-500 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveDebt} className="space-y-3">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-xs font-bold text-stone-700 block mb-1">Nhóm công nợ</label>
                  <select
                    value={formGroup}
                    onChange={(e) => setFormGroup(e.target.value as DebtGroup)}
                    className="w-full p-2.5 bg-stone-50 border border-stone-300 rounded-xl text-xs font-bold text-stone-900"
                  >
                    {Object.entries(GROUP_LABELS).map(([k, label]) => (
                      <option key={k} value={k}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-xs font-bold text-stone-700 block mb-1">Loại công nợ</label>
                  <select
                    value={formDirection}
                    onChange={(e) => setFormDirection(e.target.value as DebtDirection)}
                    className="w-full p-2.5 bg-stone-50 border border-stone-300 rounded-xl text-xs font-bold text-stone-900"
                  >
                    <option value="receivable">Phải thu (+)</option>
                    <option value="payable">Phải trả (-)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-stone-700 block mb-1">Tên đơn vị / Cá nhân *</label>
                <input
                  type="text"
                  required
                  value={formPartyName}
                  onChange={(e) => setFormPartyName(e.target.value)}
                  placeholder="VD: Đại lý Vé Tây Bắc / Nhà Ta Homestay..."
                  className="w-full p-2.5 bg-stone-50 border border-stone-300 rounded-xl text-xs text-stone-900"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-xs font-bold text-stone-700 block mb-1">Số điện thoại</label>
                  <input
                    type="tel"
                    value={formPartyPhone}
                    onChange={(e) => setFormPartyPhone(e.target.value)}
                    placeholder="09..."
                    className="w-full p-2.5 bg-stone-50 border border-stone-300 rounded-xl text-xs font-mono text-stone-900"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-stone-700 block mb-1">Hạn thanh toán</label>
                  <input
                    type="date"
                    required
                    value={formDueDate}
                    onChange={(e) => setFormDueDate(e.target.value)}
                    className="w-full p-2.5 bg-stone-50 border border-stone-300 rounded-xl text-xs font-mono text-stone-900"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-xs font-bold text-stone-700 block mb-1">Số tiền (VNĐ) *</label>
                  <input
                    type="number"
                    min={1000}
                    step={1000}
                    required
                    value={formTotalAmount}
                    onChange={(e) => setFormTotalAmount(e.target.value)}
                    className="w-full p-2.5 bg-stone-50 border border-stone-300 rounded-xl text-xs font-mono font-bold text-stone-900"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-stone-700 block mb-1">Phân loại</label>
                  <select
                    value={formCategory}
                    onChange={(e) => {
                      const val = e.target.value as DebtCategory;
                      setFormCategory(val);
                      if (val === "partner_collected_on_behalf") setFormThuHo(true);
                    }}
                    className="w-full p-2.5 bg-stone-50 border border-stone-300 rounded-xl text-xs font-bold text-stone-900"
                  >
                    {Object.entries(CATEGORY_LABELS).map(([k, label]) => (
                      <option key={k} value={k}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <label className="flex items-start gap-2 bg-indigo-50 border border-indigo-200 p-3 rounded-xl text-xs text-indigo-950 cursor-pointer">
                <input
                  type="checkbox"
                  checked={formThuHo}
                  onChange={(e) => setFormThuHo(e.target.checked)}
                  className="mt-0.5"
                />
                <span>
                  <strong>Đánh dấu là khoản thu hộ đối tác:</strong> tách hoàn toàn khỏi doanh thu QT Limousine.
                </span>
              </label>

              <div>
                <label className="text-xs font-bold text-stone-700 block mb-1">Dịch vụ / Mã vé liên quan</label>
                <input
                  type="text"
                  value={formServiceRef}
                  onChange={(e) => setFormServiceRef(e.target.value)}
                  placeholder="VD: Combo phòng tháng 11 / 5 vé QT..."
                  className="w-full p-2.5 bg-stone-50 border border-stone-300 rounded-xl text-xs text-stone-900"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-stone-700 block mb-1">Ghi chú & chứng từ đối soát</label>
                <textarea
                  rows={2}
                  value={formProofNotes}
                  onChange={(e) => setFormProofNotes(e.target.value)}
                  placeholder="Thông tin chốt công nợ..."
                  className="w-full p-2.5 bg-stone-50 border border-stone-300 rounded-xl text-xs text-stone-900"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsFormOpen(false)}
                  className="px-4 py-2.5 bg-stone-100 text-stone-700 rounded-xl text-xs font-bold cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2.5 bg-[#1b4332] text-white rounded-xl text-xs font-bold cursor-pointer disabled:opacity-50"
                >
                  {saving ? "Đang lưu..." : "Lưu Công Nợ"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Pay Debt Modal */}
      {payTarget && (
        <div className="fixed inset-0 z-50 bg-black/60 p-4 flex items-center justify-center">
          <div className="bg-white rounded-3xl max-w-md w-full p-5 sm:p-6 shadow-2xl border border-stone-200 space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="text-base font-black text-stone-900">Ghi Nhận Thanh Toán Công Nợ</h4>
              <button type="button" onClick={() => setPayTarget(null)} className="p-1 text-stone-500 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="bg-stone-50 border border-stone-200 rounded-xl p-3 text-xs">
              <div className="font-bold text-stone-900">{payTarget.partyName}</div>
              <div className="text-stone-600 mt-0.5">
                Còn lại: <strong className="font-mono text-amber-700">{fmtMoney(payTarget.remainingAmount)}</strong>
              </div>
            </div>

            <form onSubmit={handleConfirmPay} className="space-y-3">
              <div>
                <label className="text-xs font-bold text-stone-700 block mb-1">Số tiền thanh toán đợt này (VNĐ)</label>
                <input
                  type="number"
                  min={1000}
                  max={payTarget.remainingAmount}
                  required
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                  className="w-full p-2.5 bg-stone-50 border border-stone-300 rounded-xl text-sm font-mono font-bold text-stone-900"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-xs font-bold text-stone-700 block mb-1">Hình thức</label>
                  <select
                    value={payMethod}
                    onChange={(e) => setPayMethod(e.target.value as any)}
                    className="w-full p-2.5 bg-stone-50 border border-stone-300 rounded-xl text-xs font-bold text-stone-900"
                  >
                    <option value="bank_transfer">Chuyển khoản</option>
                    <option value="cash">Tiền mặt</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-bold text-stone-700 block mb-1">Mã GD (nếu có)</label>
                  <input
                    type="text"
                    value={payTxCode}
                    onChange={(e) => setPayTxCode(e.target.value)}
                    placeholder="MB..."
                    className="w-full p-2.5 bg-stone-50 border border-stone-300 rounded-xl text-xs font-mono text-stone-900"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-stone-700 block mb-1">Ghi chú đợt thanh toán</label>
                <input
                  type="text"
                  value={payNote}
                  onChange={(e) => setPayNote(e.target.value)}
                  placeholder="Ghi chú đối soát..."
                  className="w-full p-2.5 bg-stone-50 border border-stone-300 rounded-xl text-xs text-stone-900"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPayTarget(null)}
                  className="px-4 py-2.5 bg-stone-100 text-stone-700 rounded-xl text-xs font-bold cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={paying}
                  className="px-4 py-2.5 bg-[#1b4332] text-white rounded-xl text-xs font-bold cursor-pointer disabled:opacity-50"
                >
                  {paying ? "Đang lưu..." : "Xác nhận thanh toán"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
