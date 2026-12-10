import React, { useState } from "react";
import { Booking, LimousineConfig, DailyScheduleException, TripOperationConfig } from "../../types";
import { Calendar as CalendarIcon, Clock, Plus, Trash2, Shield, ShieldOff, ArrowRight, Layers, Repeat, CalendarDays, AlertTriangle } from "lucide-react";
import { motion } from "motion/react";
import { DEFAULT_SCHEDULES_HN_MC, DEFAULT_SCHEDULES_MC_HN } from "../LimousineBooking";
import { isHoldingSeats, isConfirmedOrCompleted } from "../../lib/bookingStatus";
import { adminSaveTripConfigApi, adminChangeScheduleApi } from "../../lib/bookingApi";

interface ScheduleManagementProps {
  limousineConfig: LimousineConfig;
  onUpdateLimousineConfig: (updated: LimousineConfig) => void;
  bookings?: Booking[];
  tripOps?: Record<string, TripOperationConfig>;
  onRefreshServerState?: () => Promise<void> | void;
}

export default function ScheduleManagement({
  limousineConfig,
  bookings = [],
  tripOps = {},
  onRefreshServerState,
}: ScheduleManagementProps) {
  const [selectedDate, setSelectedDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [selectedRoute, setSelectedRoute] = useState<string>("Hà Nội - Mộc Châu");
  const [newExtraTime, setNewExtraTime] = useState("");
  const [scheduleError, setScheduleError] = useState("");
  const [saving,setSaving]=useState(false);
  const [notice,setNotice]=useState("");
  const [savedConfig,setSavedConfig]=useState<LimousineConfig|null>(null);
  React.useEffect(()=>{setSavedConfig(null)},[limousineConfig]);
  
  // Bulk states
  const [showBulk, setShowBulk] = useState(false);
  const [bulkMode, setBulkMode] = useState<"range" | "recurring">("range");
  const [bulkStartDate, setBulkStartDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [bulkEndDate, setBulkEndDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [bulkTime, setBulkTime] = useState("07:00");
  const [selectedWeekDays, setSelectedWeekDays] = useState<number[]>([1, 2, 3, 4, 5, 6, 0]); // All days by default

  const exceptions = (savedConfig||limousineConfig).scheduleExceptions || [];

  const normRoute = (r?: string) => (r || "").replace(" ➔ ", " - ");

  const countActiveBookedSeats = (date: string, route: string, time: string): number => {
    return bookings
      .filter(
        (b) =>
          b.travelDate === date &&
          b.departureTime === time &&
          normRoute(b.routeSelection) === normRoute(route) &&
          (isHoldingSeats(b) || isConfirmedOrCompleted(b.status))
      )
      .reduce((sum, b) => sum + (b.seatCount || b.seatNumbers?.length || 1), 0);
  };

  const changeSchedule=async(action:"block"|"unblock"|"extra"|"remove_extra",dates:string[],time:string,route=selectedRoute)=>{
    if(saving)return false;
    setSaving(true);setScheduleError("");setNotice("");
    try{const result=await adminChangeScheduleApi({action,dates,time,route});setSavedConfig(result.limousineConfig);setNotice("Đã lưu lịch xe trên máy chủ.");await onRefreshServerState?.();return true;}
    catch(err:any){setScheduleError(err?.message||"Không lưu được lịch xe. Vui lòng thử lại.");return false;}
    finally{setSaving(false);}
  };
  const handleToggleBlock=(time:string,date=selectedDate)=>{
    const blocked=exceptions.some(e=>e.date===date&&normRoute(e.route)===selectedRoute&&e.time===time&&e.type==="blocked");
    void changeSchedule(blocked?"unblock":"block",[date],time);
  };
  const handleApplyBulk=(type:"block"|"unblock")=>{
    const start=new Date(bulkStartDate+"T00:00:00Z"),end=new Date(bulkEndDate+"T00:00:00Z");
    if(!Number.isFinite(+start)||!Number.isFinite(+end)||end<start||+end-+start>365*86400000){setScheduleError("Chọn khoảng ngày hợp lệ, tối đa 366 ngày.");return;}
    const dates:string[]=[];for(let day=+start;day<=+end;day+=86400000){const d=new Date(day);if(selectedWeekDays.includes(d.getUTCDay()))dates.push(d.toISOString().slice(0,10));}
    if(!dates.length){setScheduleError("Không có ngày phù hợp.");return;}void changeSchedule(type,dates,bulkTime);
  };
  const handleAddExtra=async()=>{if(newExtraTime&&await changeSchedule("extra",[selectedDate],newExtraTime))setNewExtraTime("");};
  const handleRemoveExtra=(id:string)=>{const target=exceptions.find(e=>e.id===id);if(target)void changeSchedule("remove_extra",[target.date],target.time,target.route);};

  const handleCapacityChange = async (time: string, nextCapacity: number) => {
    const routeArrow = selectedRoute.replace(" - ", " ➔ ");
    const tripKey = `${selectedDate}__${routeArrow}__${time}`;
    try {
      await adminSaveTripConfigApi({
        tripKey,
        travelDate: selectedDate,
        routeSelection: routeArrow,
        departureTime: time,
        capacity: Math.max(1, Math.min(45, nextCapacity)),
      });
      await onRefreshServerState?.();
    } catch (err: any) {
      setScheduleError(err?.message || "Không thể cập nhật sức chứa chuyến.");
    }
  };

  const standardSchedules = selectedRoute === "Hà Nội - Mộc Châu" ? DEFAULT_SCHEDULES_HN_MC : DEFAULT_SCHEDULES_MC_HN;
  const extraTrips = exceptions.filter(e => e.date === selectedDate && normRoute(e.route) === selectedRoute && e.type === 'extra');

  const weekDaysLabel = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];

  return (
    <div className="space-y-8">
      {/* Header with quick actions */}
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 bg-stone-50 p-6 rounded-2xl border border-stone-200">
        <div>
          <h3 className="text-xl font-black text-[#1b4332] uppercase tracking-tight">Điều chỉnh lịch chạy chuyên sâu</h3>
          <p className="text-xs text-stone-500 mt-1">Khóa/mở chuyến đơn lẻ hoặc hàng loạt theo khoảng thời gian.</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <button 
            onClick={() => setShowBulk(!showBulk)}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold uppercase transition-all cursor-pointer border ${
              showBulk 
                ? "bg-emerald-600 text-white border-emerald-700 shadow-md" 
                : "bg-white text-stone-700 border-stone-200 hover:bg-stone-50"
            }`}
          >
            <Layers className="w-4 h-4" />
            {showBulk ? "Đóng Khóa Hàng Loạt" : "Khóa Chuyến Hàng Loạt"}
          </button>
          <div className="flex items-center gap-2 bg-white px-3 py-2 rounded-xl border border-stone-200 shadow-sm">
            <CalendarIcon className="w-4 h-4 text-emerald-600" />
            <input 
              type="date" 
              className="text-sm font-bold outline-none cursor-pointer border-none bg-transparent" 
              value={selectedDate}
              onChange={e => setSelectedDate(e.target.value)}
            />
          </div>
          <select 
            className="bg-white px-3 py-2 rounded-xl border border-stone-200 text-sm font-bold outline-none cursor-pointer shadow-sm"
            value={selectedRoute}
            onChange={e => setSelectedRoute(e.target.value)}
          >
            <option>Hà Nội - Mộc Châu</option>
            <option>Mộc Châu - Hà Nội</option>
          </select>
        </div>
      </div>

      {/* Bulk Locking UI */}
      {showBulk && (
        <motion.div 
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-emerald-50/50 p-6 rounded-3xl border-2 border-emerald-200 space-y-6"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-emerald-600 rounded-2xl flex items-center justify-center text-white shadow-lg">
              <Repeat className="w-5 h-5" />
            </div>
            <div>
              <h4 className="font-black text-stone-900 uppercase tracking-widest text-sm">Cài đặt khóa chuyến hàng loạt</h4>
              <p className="text-[10px] text-emerald-700 font-bold uppercase">Áp dụng cho tuyến {selectedRoute}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="space-y-4">
              <label className="text-xs font-black text-stone-600 uppercase flex items-center gap-2">
                <Clock className="w-3.5 h-3.5 text-stone-400" />
                1. Chọn khung giờ cần xử lý
              </label>
              <div className="grid grid-cols-4 gap-1.5">
                {standardSchedules.map(time => (
                  <button 
                    key={`bulk-${time}`}
                    onClick={() => setBulkTime(time)}
                    className={`py-2 px-1 rounded-lg text-[10px] font-black border-2 transition-all cursor-pointer ${
                      bulkTime === time 
                        ? "bg-emerald-600 border-emerald-700 text-white" 
                        : "bg-white border-stone-100 text-stone-500 hover:border-emerald-200"
                    }`}
                  >
                    {time}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-4">
              <label className="text-xs font-black text-stone-600 uppercase flex items-center gap-2">
                <CalendarDays className="w-3.5 h-3.5 text-stone-400" />
                2. Chọn khoảng thời gian
              </label>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <span className="text-[10px] text-stone-400 font-bold uppercase">Từ ngày</span>
                  <input 
                    type="date" 
                    value={bulkStartDate} 
                    onChange={e => setBulkStartDate(e.target.value)}
                    className="w-full p-2.5 bg-white border border-stone-200 rounded-xl text-xs font-bold focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div className="space-y-1">
                  <span className="text-[10px] text-stone-400 font-bold uppercase">Đến ngày</span>
                  <input 
                    type="date" 
                    value={bulkEndDate} 
                    onChange={e => setBulkEndDate(e.target.value)}
                    className="w-full p-2.5 bg-white border border-stone-200 rounded-xl text-xs font-bold focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>
              <div className="flex flex-wrap gap-2 pt-1">
                {weekDaysLabel.map((day, idx) => (
                  <button
                    key={day}
                    onClick={() => {
                      if (selectedWeekDays.includes(idx)) {
                        setSelectedWeekDays(selectedWeekDays.filter(d => d !== idx));
                      } else {
                        setSelectedWeekDays([...selectedWeekDays, idx]);
                      }
                    }}
                    className={`w-7 h-7 rounded-lg text-[9px] font-black transition-all cursor-pointer ${
                      selectedWeekDays.includes(idx)
                        ? "bg-stone-800 text-white"
                        : "bg-white border border-stone-200 text-stone-400"
                    }`}
                  >
                    {day}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col justify-end gap-3 pb-1">
              <button 
                disabled={saving} onClick={() => handleApplyBulk('block')}
                className="w-full py-4 bg-red-600 hover:bg-red-700 text-white rounded-2xl font-black text-xs uppercase tracking-widest shadow-lg shadow-red-900/20 transition-all cursor-pointer flex items-center justify-center gap-2"
              >
                <Shield className="w-4 h-4" />
                Khóa Tất Cả Chuyến {bulkTime}
              </button>
              <button 
                onClick={() => handleApplyBulk('unblock')}
                className="w-full py-4 bg-emerald-600 hover:bg-emerald-700 text-white rounded-2xl font-black text-xs uppercase tracking-widest shadow-lg shadow-emerald-900/20 transition-all cursor-pointer flex items-center justify-center gap-2"
              >
                <ShieldOff className="w-4 h-4" />
                Mở Tất Cả Chuyến {bulkTime}
              </button>
            </div>
          </div>
        </motion.div>
      )}

      {notice&&<p role="status" className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-900">{notice}</p>}
      {scheduleError && (
        <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-xs font-bold text-rose-800 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{scheduleError}</span>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        {/* Standard Schedule Management */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h4 className="font-black text-stone-900 uppercase tracking-widest text-xs flex items-center gap-2">
              <Clock className="w-4 h-4 text-emerald-600" />
              Lịch trình chuẩn ngày {new Date(selectedDate).toLocaleDateString('vi-VN')}
            </h4>
            <span className="text-[10px] text-stone-400 font-bold">Nhấn để Khóa/Mở · Chỉnh số ghế</span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            {standardSchedules.map(time => {
              const isBlocked = exceptions.some(e => e.date === selectedDate && normRoute(e.route) === selectedRoute && e.time === time && e.type === 'blocked');
              const activeBooked = countActiveBookedSeats(selectedDate, selectedRoute, time);
              const routeArrow = selectedRoute.replace(" - ", " ➔ ");
              const cap = tripOps[`${selectedDate}__${routeArrow}__${time}`]?.capacity || 11;
              return (
                <div
                  key={time}
                  className={`p-2.5 rounded-xl border-2 flex flex-col gap-1.5 ${
                    isBlocked
                      ? "bg-red-50 border-red-200 text-red-600"
                      : "bg-white border-stone-100 text-stone-700"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => handleToggleBlock(time)}
                    className="flex items-center justify-between text-sm font-black cursor-pointer"
                    disabled={saving} title="Khóa/Mở nhận đặt vé mới; giữ nguyên vé đã đặt"
                  >
                    <span>{time}</span>
                    {isBlocked ? (
                      <span className="text-[9px] uppercase font-black text-red-600">Đã khóa</span>
                    ) : activeBooked > 0 ? (
                      <span className="text-[9px] uppercase font-black text-emerald-700">{activeBooked} ghế đặt</span>
                    ) : (
                      <span className="text-[9px] uppercase font-black text-emerald-600">Mở</span>
                    )}
                  </button>
                  <div className="flex items-center justify-between text-[10px] border-t border-stone-100 pt-1">
                    <span className="text-stone-500 font-bold">Sức chứa:</span>
                    <input
                      type="number"
                      min={1}
                      max={45}
                      defaultValue={cap}
                      onBlur={(e) => {
                        const val = Number(e.target.value);
                        if (val > 0 && val !== cap) void handleCapacityChange(time, val);
                      }}
                      className="w-12 px-1.5 py-0.5 border border-stone-300 rounded text-center font-mono font-bold text-stone-900 bg-stone-50"
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Extra Trips Management */}
        <div className="space-y-4">
          <h4 className="font-black text-stone-900 uppercase tracking-widest text-xs flex items-center gap-2">
            <Plus className="w-4 h-4 text-emerald-600" />
            Chuyến tăng cường ngày {new Date(selectedDate).toLocaleDateString('vi-VN')}
          </h4>

          <div className="space-y-3">
            <div className="flex gap-2">
              <input 
                type="time" 
                className="flex-1 p-3 border-2 border-dashed border-stone-300 rounded-xl font-black outline-none focus:border-emerald-500 transition-all bg-white"
                value={newExtraTime}
                onChange={e => setNewExtraTime(e.target.value)}
              />
              <button 
                disabled={saving} onClick={handleAddExtra}
                className="bg-emerald-600 text-white px-6 rounded-xl font-black text-xs uppercase cursor-pointer hover:bg-emerald-700 transition-all shadow-lg shadow-emerald-900/20"
              >
                Tăng cường
              </button>
            </div>

            <div className="bg-white rounded-2xl border border-stone-200 overflow-hidden min-h-[140px] shadow-sm">
              {extraTrips.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center p-8 text-stone-300">
                  <Plus className="w-10 h-10 mb-2 opacity-20" />
                  <p className="text-xs font-bold uppercase tracking-widest">Chưa có chuyến bổ sung</p>
                </div>
              ) : (
                <div className="divide-y divide-stone-100">
                  {extraTrips.map(extra => (
                    <div key={extra.id} className="flex items-center justify-between p-4 hover:bg-stone-50 transition-all">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-emerald-50 rounded-xl flex items-center justify-center">
                          <Clock className="w-5 h-5 text-emerald-600" />
                        </div>
                        <div>
                          <p className="font-black text-stone-900">{extra.time}</p>
                          <p className="text-[10px] text-emerald-600 font-bold uppercase">Chuyến bổ sung</p>
                        </div>
                      </div>
                      <button 
                        disabled={saving} onClick={() => handleRemoveExtra(extra.id)}
                        className="p-2 text-stone-300 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
