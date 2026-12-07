import React, { useEffect, useState } from "react";
import { Calendar, Plus, Trash2, CheckCircle2 } from "lucide-react";
import { LimousineConfig, SharedCarConfig } from "../../types";

interface PricingManagementProps {
  limousineConfig: LimousineConfig;
  sharedCarConfig: SharedCarConfig;
  onSavePricing: (limousine: LimousineConfig, shared: SharedCarConfig) => Promise<void>;
}

export default function PricingManagement({ limousineConfig, sharedCarConfig, onSavePricing }: PricingManagementProps) {
  const [newHolidayDate, setNewHolidayDate] = useState("");
  const [savedFeedback, setSavedFeedback] = useState("");
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [draftLimousineConfig, setDraftLimousineConfig] = useState<LimousineConfig>(limousineConfig);
  const [draftSharedCarConfig, setDraftSharedCarConfig] = useState<SharedCarConfig>(sharedCarConfig);
  useEffect(() => { if (!dirty) setDraftLimousineConfig(limousineConfig); }, [limousineConfig, dirty]);
  useEffect(() => { if (!dirty) setDraftSharedCarConfig(sharedCarConfig); }, [sharedCarConfig, dirty]);

  const limoWeekdayStd = draftLimousineConfig.weekdayPriceStandard ?? 280000;
  const limoWeekdayVip = draftLimousineConfig.weekdayPriceVip ?? limoWeekdayStd;
  const limoWeekendStd = draftLimousineConfig.weekendPriceStandard || 300000;
  const limoWeekendVip = draftLimousineConfig.weekendPriceVip || limoWeekendStd;

  const sharedWeekday = draftSharedCarConfig.weekdayPriceStandard ?? 320000;
  const sharedWeekend = draftSharedCarConfig.weekendPriceStandard || 350000;

  const customHolidays = Array.from(
    new Set([
      ...(draftLimousineConfig.holidayDates || []),
      ...(draftSharedCarConfig.holidayDates || []),
    ])
  ).sort();

  const flashSaved = (msg: string) => {
    setSavedFeedback(msg);
    window.setTimeout(() => setSavedFeedback(""), 2200);
  };

  const updateLimoPricing = (patch: Partial<LimousineConfig>) => {
    const next = { ...draftLimousineConfig, ...patch };
    const wknd = next.weekendPriceStandard || 300000;
    const wkdy = next.weekdayPriceStandard ?? 280000;
    next.weekdayDiscountPercentage =
      wknd > 0 ? Math.max(0, Math.round(((wknd - wkdy) / wknd) * 100)) : 0;
    setDraftLimousineConfig(next);
    setDirty(true);
  };

  const updateSharedPricing = (patch: Partial<SharedCarConfig>) => {
    const next = { ...draftSharedCarConfig, ...patch };
    const wknd = next.weekendPriceStandard || 350000;
    const wkdy = next.weekdayPriceStandard ?? 320000;
    next.weekdayDiscountPercentage =
      wknd > 0 ? Math.max(0, Math.round(((wknd - wkdy) / wknd) * 100)) : 0;
    setDraftSharedCarConfig(next);
    setDirty(true);
  };

  const handleAddHoliday = () => {
    if (!newHolidayDate) return;
    const nextHolidays = Array.from(new Set([...customHolidays, newHolidayDate])).sort();
    setDraftLimousineConfig((prev) => ({ ...prev, holidayDates: nextHolidays }));
    setDraftSharedCarConfig((prev) => ({ ...prev, holidayDates: nextHolidays }));
    setDirty(true);
    setNewHolidayDate("");
    flashSaved(`Đã thêm ${newHolidayDate} vào bản nháp. Nhấn Lưu bảng giá mới để áp dụng.`);
  };

  const handleRemoveHoliday = (dateToRemove: string) => {
    const nextHolidays = customHolidays.filter((d) => d !== dateToRemove);
    setDraftLimousineConfig((prev) => ({ ...prev, holidayDates: nextHolidays }));
    setDraftSharedCarConfig((prev) => ({ ...prev, holidayDates: nextHolidays }));
    setDirty(true);
    flashSaved(`Đã xóa ${dateToRemove} khỏi bản nháp. Nhấn Lưu bảng giá mới để áp dụng.`);
  };

  const applyStandardPreset = () => {
    setDraftLimousineConfig({
      ...draftLimousineConfig,
      weekdayPriceStandard: 280000,
      weekdayPriceVip: 280000,
      weekendPriceStandard: 300000,
      weekendPriceVip: 300000,
      weekdayDiscountPercentage: 7,
      holidayDates: customHolidays,
    });
    setDraftSharedCarConfig({
      ...draftSharedCarConfig,
      weekdayPriceStandard: 320000,
      weekendPriceStandard: 350000,
      weekdayDiscountPercentage: 9,
      holidayDates: customHolidays,
    });
    setDirty(true);
    flashSaved("Đã khôi phục bảng giá trong bản nháp. Nhấn Lưu bảng giá mới để áp dụng.");
  };

  const handleSavePricing = async () => {
    if (saving) return;
    setSaving(true);
    setSavedFeedback("");
    try {
      await onSavePricing(draftLimousineConfig, draftSharedCarConfig);
      setDirty(false);
      flashSaved("Đã lưu bảng giá Limousine và Xe ghép lên máy chủ.");
    } catch (error: any) {
      setSavedFeedback(error?.message || "Không lưu được bảng giá. Vui lòng thử lại.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-xl font-black text-[#1b4332]">Quản lý Bảng Giá Vé Chuẩn</h3>
          <p className="text-xs text-stone-500 mt-0.5">
            Nhập trực tiếp giá Ngày thường (Thứ 2 – Thứ 5) và giá Cuối tuần / Lễ Tết (Thứ 6 – Chủ Nhật & Lễ).
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={applyStandardPreset} disabled={saving} className="px-4 py-2.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-[#1b4332] border border-emerald-200 text-xs font-extrabold disabled:opacity-50">Khôi phục bảng giá chuẩn mới</button>
          <button type="button" onClick={() => void handleSavePricing()} disabled={saving} className="px-4 py-2.5 rounded-xl bg-[#064E3B] hover:bg-emerald-900 text-white text-xs font-extrabold disabled:opacity-50">{saving ? "Đang lưu…" : "Lưu bảng giá mới"}</button>
        </div>
      </div>

      {savedFeedback && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-bold text-emerald-800"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{savedFeedback}</span>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Limousine Pricing */}
        <div className="bg-white p-6 rounded-2xl border border-stone-200 space-y-4">
          <div className="flex items-center justify-between">
            <h4 className="font-bold text-lg text-stone-900 flex items-center gap-2">
              <span className="w-2 h-6 bg-emerald-600 rounded-full" />
              Xe Limousine
            </h4>
            <span className="text-[11px] font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-lg">
              {limoWeekdayStd.toLocaleString("vi-VN")}đ · {limoWeekendStd.toLocaleString("vi-VN")}đ
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-bold text-emerald-800 block mb-1">
                Giá Ngày thường (T2–T5) · Ghế thường
              </label>
              <input
                type="number"
                step={10000}
                min={0}
                className="w-full p-2.5 border border-emerald-200 bg-emerald-50/50 rounded-xl text-sm font-bold text-stone-900 focus:ring-2 focus:ring-emerald-500 outline-none"
                value={limoWeekdayStd}
                onChange={(e) =>
                  updateLimoPricing({
                    weekdayPriceStandard: Math.max(0, Number(e.target.value) || 0),
                  })
                }
              />
            </div>

            <div>
              <label className="text-xs font-bold text-amber-800 block mb-1">
                Giá Cuối tuần (T6–CN) & Lễ Tết · Ghế thường
              </label>
              <input
                type="number"
                step={10000}
                min={0}
                className="w-full p-2.5 border border-amber-200 bg-amber-50/50 rounded-xl text-sm font-bold text-stone-900 focus:ring-2 focus:ring-amber-500 outline-none"
                value={limoWeekendStd}
                onChange={(e) =>
                  updateLimoPricing({
                    weekendPriceStandard: Math.max(0, Number(e.target.value) || 0),
                  })
                }
              />
            </div>

            <div>
              <label className="text-xs font-bold text-stone-600 block mb-1">
                Giá Ngày thường (T2–T5) · Ghế VIP
              </label>
              <input
                type="number"
                step={10000}
                min={0}
                className="w-full p-2.5 border border-stone-200 rounded-xl text-sm font-semibold text-stone-900 focus:ring-2 focus:ring-emerald-500 outline-none"
                value={limoWeekdayVip}
                onChange={(e) =>
                  updateLimoPricing({
                    weekdayPriceVip: Math.max(0, Number(e.target.value) || 0),
                  })
                }
              />
            </div>

            <div>
              <label className="text-xs font-bold text-stone-600 block mb-1">
                Giá Cuối tuần & Lễ Tết · Ghế VIP
              </label>
              <input
                type="number"
                step={10000}
                min={0}
                className="w-full p-2.5 border border-stone-200 rounded-xl text-sm font-semibold text-stone-900 focus:ring-2 focus:ring-amber-500 outline-none"
                value={limoWeekendVip}
                onChange={(e) =>
                  updateLimoPricing({
                    weekendPriceVip: Math.max(0, Number(e.target.value) || 0),
                  })
                }
              />
            </div>
          </div>

          <p className="text-[11px] text-stone-500">
            Mặc định chuẩn: <strong>280.000đ</strong> (Ngày thường T2–T5) · <strong>300.000đ</strong> (Cuối tuần T6–CN & Ngày Lễ, Tết).
          </p>
        </div>

        {/* Shared Car Pricing */}
        <div className="bg-white p-6 rounded-2xl border border-stone-200 space-y-4">
          <div className="flex items-center justify-between">
            <h4 className="font-bold text-lg text-stone-900 flex items-center gap-2">
              <span className="w-2 h-6 bg-blue-600 rounded-full" />
              Xe Ghép 7 Chỗ
            </h4>
            <span className="text-[11px] font-bold text-blue-800 bg-blue-50 border border-blue-200 px-2.5 py-1 rounded-lg">
              {sharedWeekday.toLocaleString("vi-VN")}đ · {sharedWeekend.toLocaleString("vi-VN")}đ
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-bold text-emerald-800 block mb-1">
                Giá Ngày thường (T2–T5)
              </label>
              <input
                type="number"
                step={10000}
                min={0}
                className="w-full p-2.5 border border-emerald-200 bg-emerald-50/50 rounded-xl text-sm font-bold text-stone-900 focus:ring-2 focus:ring-emerald-500 outline-none"
                value={sharedWeekday}
                onChange={(e) =>
                  updateSharedPricing({
                    weekdayPriceStandard: Math.max(0, Number(e.target.value) || 0),
                  })
                }
              />
            </div>

            <div>
              <label className="text-xs font-bold text-amber-800 block mb-1">
                Giá Cuối tuần (T6–CN) & Lễ Tết
              </label>
              <input
                type="number"
                step={10000}
                min={0}
                className="w-full p-2.5 border border-amber-200 bg-amber-50/50 rounded-xl text-sm font-bold text-stone-900 focus:ring-2 focus:ring-amber-500 outline-none"
                value={sharedWeekend}
                onChange={(e) =>
                  updateSharedPricing({
                    weekendPriceStandard: Math.max(0, Number(e.target.value) || 0),
                  })
                }
              />
            </div>
          </div>

          <p className="text-[11px] text-stone-500">
            Mặc định chuẩn: <strong>320.000đ</strong> (Ngày thường T2–T5) · <strong>350.000đ</strong> (Cuối tuần T6–CN & Ngày Lễ, Tết).
          </p>
        </div>
      </div>

      {/* Holiday Calendar Management */}
      <div className="bg-white p-6 rounded-2xl border border-stone-200 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h4 className="font-bold text-base text-stone-900 flex items-center gap-2">
              <Calendar className="w-4 h-4 text-emerald-700" />
              <span>Lịch Ngày Lễ, Tết áp dụng giá Cao điểm</span>
            </h4>
            <p className="text-xs text-stone-500 mt-0.5">
              Hệ thống tự động nhận diện Tết Dương lịch (01/01), Tết Nguyên Đán 2026–2027, Giỗ Tổ Hùng Vương, 30/04–01/05 và Quốc khánh 02/09.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="date"
            value={newHolidayDate}
            onChange={(e) => setNewHolidayDate(e.target.value)}
            className="px-3 py-2 border border-stone-300 rounded-xl text-sm font-semibold text-stone-900 focus:ring-2 focus:ring-emerald-500 outline-none"
          />
          <button
            type="button"
            onClick={handleAddHoliday}
            disabled={!newHolidayDate}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1b4332] hover:bg-emerald-800 text-white text-xs font-bold disabled:opacity-50 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Thêm ngày Lễ / Cao điểm</span>
          </button>
        </div>

        {customHolidays.length > 0 ? (
          <div className="flex flex-wrap gap-2 pt-1">
            {customHolidays.map((dateStr) => (
              <div
                key={dateStr}
                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border border-amber-200 bg-amber-50 text-amber-900 text-xs font-bold"
              >
                <span className="font-mono">{dateStr}</span>
                <button
                  type="button"
                  onClick={() => handleRemoveHoliday(dateStr)}
                  aria-label={`Xóa ngày ${dateStr}`}
                  className="text-amber-700 hover:text-red-700 p-0.5 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-stone-400">
            Chưa có ngày Lễ bổ sung ngoài danh sách Lễ/Tết Việt Nam tự động.
          </p>
        )}
      </div>
    </div>
  );
}
