import React, { useState, useEffect, useCallback } from "react";
import {
  AlertTriangle,
  Bell,
  Calendar,
  Check,
  Clock,
  CreditCard,
  RefreshCw,
  Tag,
  User,
  UserCog,
  X,
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import type { AdminAlertItem, AppNotification } from "../types";
import { fetchAdminAlertsApi, testAdminPushApi, updateAdminAlertStateApi } from "../lib/bookingApi";
import { enableAdminWebPush, getCurrentPushEndpoint } from "../lib/webPushClient";

interface NotificationCenterProps {
  notifications: AppNotification[];
  onMarkAsRead: (id: string) => void;
  onMarkAllAsRead: () => void;
  onDeleteNotification: (id: string) => void;
  onDeleteAll: () => void;
  onRequestPermission?: () => void;
  onOpenAdminModule?: (moduleId: string, relatedId?:string, kind?:string) => void;
}

export default function NotificationCenter({
  notifications,
  onMarkAsRead,
  onMarkAllAsRead,
  onDeleteNotification,
  onDeleteAll,
  onOpenAdminModule,
}: NotificationCenterProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [alerts, setAlerts] = useState<AdminAlertItem[]>([]);
  const [pushEndpoint, setPushEndpoint] = useState<string | null>(null);
  const [pushMsg, setPushMsg] = useState("");
  const [loadingAlerts, setLoadingAlerts] = useState(false);

  const refreshAlerts = useCallback(async () => {
    setLoadingAlerts(true);
    try {
      const [res, endpoint] = await Promise.all([
        fetchAdminAlertsApi().catch(() => ({ alerts: [] })),
        getCurrentPushEndpoint(),
      ]);
      setAlerts(res.alerts || []);
      setPushEndpoint(endpoint);
    } finally {
      setLoadingAlerts(false);
    }
  }, []);

  useEffect(() => {
    void refreshAlerts();
    const timer = setInterval(() => {
      void refreshAlerts();
    }, 60_000);
    return () => clearInterval(timer);
  }, [refreshAlerts]);

  const unreadCount = notifications.filter(n=>!n.isRead).length+alerts.filter(a=>!a.isRead).length;
  const updateAlerts=async(ids:string[],action:'read'|'delete')=>{try{if(ids.length)await updateAdminAlertStateApi(ids,action);setAlerts(prev=>action==='delete'?prev.filter(a=>!ids.includes(a.id)):prev.map(a=>ids.includes(a.id)?{...a,isRead:true}:a));}catch(e:any){setPushMsg(e?.message||'Không lưu được trạng thái thông báo.');}};

  const handleToggleWebPush = async () => {
    setPushMsg("");
    try {
      if (pushEndpoint) {
        const res = await testAdminPushApi();
        setPushMsg(`Đã gửi thử Web Push (${res.sent} thiết bị).`);
      } else {
        const { endpoint } = await enableAdminWebPush();
        setPushEndpoint(endpoint);
        setPushMsg("Đã bật thông báo đẩy Web Push thành công!");
      }
    } catch (err: any) {
      setPushMsg(err?.message || "Không bật được Web Push.");
    }
  };

  const formatTimestamp = (iso: string) => {
    const d = new Date(iso);
    if (isNaN(d.getTime())) return iso;
    return `${d.getHours().toString().padStart(2, "0")}:${d.getMinutes().toString().padStart(2, "0")} - ${d.getDate()}/${d.getMonth() + 1}`;
  };

  const renderAlertIcon = (type: AdminAlertItem["type"]) => {
    switch (type) {
      case "payment_proof":
        return <CreditCard className="w-4 h-4" />;
      case "exception_ticket":
        return <AlertTriangle className="w-4 h-4" />;
      case "passenger_change":
        return <UserCog className="w-4 h-4" />;
      case "trip_upcoming_24h":
        return <Clock className="w-4 h-4" />;
      case "coupon_expiring":
        return <Tag className="w-4 h-4" />;
      default:
        return <Calendar className="w-4 h-4" />;
    }
  };

  return (
    <div className="fixed bottom-20 right-4 sm:bottom-8 sm:right-8 z-[100]" id="notification_center_root">
      {/* Badge Button */}
      <button
        type="button"
        onClick={() => {
          const next = !isOpen;
          setIsOpen(next);
          if (next) void refreshAlerts();
        }}
        aria-label="Mở trung tâm cảnh báo Admin"
        className={`relative p-3.5 sm:p-4 rounded-full shadow-2xl transition-all cursor-pointer group active:scale-90 ${
          isOpen ? "bg-stone-900 text-white" : "bg-[#1b4332] text-white hover:scale-110"
        }`}
      >
        <Bell className={`w-5 h-5 sm:w-6 sm:h-6 ${unreadCount > 0 && !isOpen ? "animate-bounce" : ""}`} />
        {unreadCount > 0 && !isOpen && (
          <span className="absolute -top-1 -right-1 w-6 h-6 bg-red-500 text-white text-[10px] font-black flex items-center justify-center rounded-full border-2 border-white shadow-lg">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      {/* Notification Panel */}
      <AnimatePresence>
        {isOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsOpen(false)}
              className="fixed inset-0 bg-stone-900/20 backdrop-blur-[2px] z-[-1]"
            />
            <motion.div
              initial={{ opacity: 0, y: 20, scale: 0.95, transformOrigin: "bottom right" }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 20, scale: 0.95 }}
              className="absolute bottom-20 right-0 w-[92vw] max-w-[420px] bg-white rounded-3xl shadow-2xl border border-stone-200 overflow-hidden flex flex-col text-left"
            >
              <div className="bg-stone-50 px-5 py-4 border-b border-stone-100 flex justify-between items-center">
                <div>
                  <h3 className="text-sm font-black text-stone-900 uppercase tracking-tight">Cảnh Báo Điều Hành QT</h3>
                  <p className="text-[11px] text-stone-500 font-semibold">
                    {alerts.length} việc cần xử lý · {notifications.filter((n) => !n.isRead).length} tin mới
                  </p>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => void refreshAlerts()}
                    className="p-1.5 hover:bg-stone-200 rounded-full transition-all cursor-pointer"
                    title="Làm mới cảnh báo"
                  >
                    <RefreshCw className={`w-4 h-4 text-stone-500 ${loadingAlerts ? "animate-spin" : ""}`} />
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsOpen(false)}
                    className="p-1.5 hover:bg-stone-200 rounded-full transition-all cursor-pointer"
                  >
                    <X className="w-4 h-4 text-stone-500" />
                  </button>
                </div>
              </div>

              {/* Web Push + Quick Actions */}
              <div className="px-5 py-2.5 bg-stone-50/70 border-b border-stone-100 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleToggleWebPush()}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-bold transition-all cursor-pointer ${
                    pushEndpoint
                      ? "bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100"
                      : "bg-[#1b4332] text-white hover:bg-emerald-800"
                  }`}
                >
                  <Bell className="w-3 h-3" />
                  <span>{pushEndpoint ? "Gửi thử Web Push" : "Bật Web Push (điện thoại)"}</span>
                </button>

                {(notifications.length > 0 || alerts.length>0) && (
                  <>
                    <button
                      type="button"
                      onClick={()=>{onMarkAllAsRead();void updateAlerts(alerts.map(a=>a.id),'read')}}
                      className="text-[11px] font-bold text-emerald-700 hover:bg-emerald-50 px-2 py-1 rounded-lg cursor-pointer"
                    >
                      Đọc hết
                    </button>
                    <button
                      type="button"
                      onClick={()=>{onDeleteAll();void updateAlerts(alerts.map(a=>a.id),'delete')}}
                      className="text-[11px] font-bold text-red-600 hover:bg-red-50 px-2 py-1 rounded-lg ml-auto cursor-pointer"
                    >
                      Xóa tin cũ
                    </button>
                  </>
                )}
              </div>

              {pushMsg && (
                <div className="px-5 py-2 bg-emerald-50 text-emerald-900 text-[11px] font-bold border-b border-emerald-100">
                  {pushMsg}
                </div>
              )}

              <div className="max-h-[60vh] overflow-y-auto divide-y divide-stone-100">
                {/* 6 Server Operational Alerts */}
                {alerts.map((al) => (
                  <div key={al.id} className="flex flex-col"><button type="button" onClick={()=>{void updateAlerts([al.id],'read');setIsOpen(false);if(al.targetModule)onOpenAdminModule?.(al.targetModule,al.relatedId,al.type);}}
                    className={`w-full text-left p-4 hover:bg-stone-50 transition-colors flex gap-3 cursor-pointer ${
                      al.severity === "urgent" ? "bg-red-50/40" : al.severity === "warning" ? "bg-amber-50/30" : ""
                    }`}
                  >
                    <div
                      className={`w-9 h-9 rounded-xl shrink-0 flex items-center justify-center ${
                        al.severity === "urgent"
                          ? "bg-red-600 text-white"
                          : al.severity === "warning"
                            ? "bg-amber-500 text-white"
                            : "bg-emerald-100 text-emerald-800"
                      }`}
                    >
                      {renderAlertIcon(al.type)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <h4 className="text-xs font-black text-stone-900 truncate">{al.title}</h4>
                        <span className="text-[10px] text-stone-400 font-mono shrink-0">
                          {formatTimestamp(al.timestamp)}
                        </span>
                      </div>
                      <p className="text-xs text-stone-600 mt-0.5 leading-snug">{al.message}</p>
                    </div>
                  </button><div className="flex justify-end gap-3 px-4 pb-2 text-xs"><button type="button" disabled={al.isRead} className="text-emerald-800 disabled:text-stone-400" onClick={()=>void updateAlerts([al.id],'read')}>{al.isRead?'Đã đọc':'Đánh dấu đã đọc'}</button><button type="button" className="text-red-700" onClick={()=>void updateAlerts([al.id],'delete')}>Xóa</button></div></div>
                ))}

                {/* Firestore Live Notifications */}
                {notifications.map((n) => (
                  <div
                    key={n.id}
                    onClick={() => {onMarkAsRead(n.id);if(n.metadata?.bookingId){setIsOpen(false);onOpenAdminModule?.('limousine_bookings',n.metadata.bookingId,'booking_new')}}}
                    className={`p-4 transition-all cursor-pointer hover:bg-stone-50 relative group ${
                      !n.isRead ? "bg-emerald-50/30" : ""
                    }`}
                  >
                    {!n.isRead && <div className="absolute left-0 top-0 bottom-0 w-1 bg-emerald-600" />}
                    <div className="flex gap-3">
                      <div
                        className={`w-9 h-9 rounded-xl shrink-0 flex items-center justify-center ${
                          n.type === "booking_confirmed"
                            ? "bg-emerald-600 text-white"
                            : (n.type as string) === "deposit_transferred"
                              ? "bg-amber-500 text-white"
                              : "bg-emerald-100 text-emerald-800"
                        }`}
                      >
                        {n.type === "booking_confirmed" ? (
                          <Check className="w-4 h-4" />
                        ) : (n.type as string) === "deposit_transferred" ? (
                          <CreditCard className="w-4 h-4" />
                        ) : (
                          <Bell className="w-4 h-4" />
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex justify-between items-start gap-2">
                          <h4 className="text-xs font-black text-stone-900 truncate">{n.title}</h4>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <span className="text-[10px] text-stone-400 font-mono">{formatTimestamp(n.timestamp)}</span>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onDeleteNotification(n.id);
                              }}
                              className="p-0.5 text-stone-400 hover:text-red-600 cursor-pointer"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                        <p className="text-xs text-stone-600 mt-1 leading-relaxed">{n.message}</p>
                        {n.metadata?.customerName && (
                          <div className="flex flex-wrap items-center gap-2 mt-1.5 text-[10px] text-stone-500">
                            <span className="flex items-center gap-1 font-bold">
                              <User className="w-3 h-3" /> {n.metadata.customerName}
                            </span>
                            {n.metadata.travelDate && (
                              <span className="font-mono">
                                {n.metadata.travelDate} {n.metadata.departureTime || ""}
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                ))}

                {alerts.length === 0 && notifications.length === 0 && (
                  <div className="p-10 text-center text-stone-400">
                    <Bell className="w-10 h-10 mx-auto mb-2 opacity-20" />
                    <p className="text-xs font-bold uppercase tracking-wider">Không có cảnh báo mới</p>
                  </div>
                )}
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
