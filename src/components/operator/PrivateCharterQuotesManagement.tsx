import React, { useState } from "react";
import type { Booking } from "../../types";
import { adminSetCharterQuoteApi } from "../../lib/bookingApi";
import { RefreshCw, Send, MapPin, Phone } from "lucide-react";

export default function PrivateCharterQuotesManagement({ bookings, onRefresh,targetId }: { bookings: Booking[]; onRefresh: () => Promise<void> | void;targetId?:string }) {
  const [focus,setFocus]=useState(targetId||"");React.useEffect(()=>setFocus(targetId||""),[targetId]);
  const requests = bookings.filter(b => b.type === "private_charter"&&(!focus||b.id===focus)).sort((a,b) => (b.bookingDate || "").localeCompare(a.bookingDate || ""));
  const [amounts,setAmounts] = useState<Record<string,string>>({});
  const [messages,setMessages] = useState<Record<string,string>>({});
  const [saving,setSaving] = useState("");
  const [notice,setNotice] = useState("");
  const pending = requests.filter(b => b.charterQuoteStatus === "pending_quote").length;
  const saveQuote = async (b: Booking) => {
    const amount = Number(String(amounts[b.id] ?? b.charterQuoteAmount ?? "").replace(/[^0-9]/g,""));
    if (!Number.isFinite(amount) || amount <= 0) { setNotice("Vui lòng nhập giá báo hợp lệ."); return; }
    setSaving(b.id); setNotice("");
    try { await adminSetCharterQuoteApi({ bookingId:b.id, quoteAmount:amount, quoteMessage:messages[b.id] || "" }); await onRefresh(); setNotice("Đã lưu báo giá. Khách có thể tra cứu bằng mã yêu cầu và số điện thoại để xác nhận."); }
    catch(e:any) { setNotice(e?.message || "Không lưu được báo giá."); } finally { setSaving(""); }
  };
  return <section className="bg-white border border-stone-200 rounded-2xl p-4 sm:p-6 space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-2"><div><h2 className="text-lg font-black text-[#1b4332]">Báo giá Bao xe riêng</h2><p className="text-xs text-stone-500">Khách gửi lịch trình → Admin báo giá → Khách xác nhận → hệ thống mới phát hành vé</p></div><div className="rounded-xl bg-amber-50 border border-amber-200 px-3 py-2 text-xs font-black text-amber-900">{pending} yêu cầu chờ báo giá · {requests.length} tổng đơn</div></div>
    {focus&&<button type="button" onClick={()=>setFocus("")} className="text-xs underline">Xem toàn bộ yêu cầu báo giá</button>}
    {notice && <p role="status" className="rounded-xl bg-emerald-50 text-emerald-900 p-3 text-xs font-bold">{notice}</p>}
    <div className="grid grid-cols-1 xl:grid-cols-2 gap-3">
      {requests.map(b => <article key={b.id} className="rounded-2xl border border-stone-200 p-4 space-y-3">
        <div className="flex items-start justify-between gap-2"><div><strong className="text-sm">{b.charterVehicle || "Bao xe riêng"}</strong><p className="text-[11px] text-stone-500">Mã yêu cầu: {b.charterRequestCode || b.id} · {b.travelDate} {b.departureTime}</p></div><span className="rounded-lg bg-amber-50 text-amber-900 px-2 py-1 text-[10px] font-bold">{b.charterQuoteStatus === "quoted" ? "Đã báo giá" : b.charterQuoteStatus === "accepted" ? "Khách đã xác nhận" : "Chờ báo giá"}</span></div>
        <p className="text-sm font-bold">{b.passengerName}</p><a className="inline-flex items-center gap-2 text-sm text-emerald-800 font-semibold" href={"tel:" + b.passengerPhone}><Phone className="w-4 h-4"/>{b.passengerPhone}</a>
        <p className="text-xs text-stone-700"><MapPin className="w-3.5 h-3.5 inline"/> Đón: {b.pickupPoint}</p><p className="text-xs text-stone-700"><MapPin className="w-3.5 h-3.5 inline"/> Trả: {b.dropoffPoint}</p>
        {b.notes && <p className="text-xs text-stone-500">Ghi chú: {b.notes}</p>}
        {b.charterQuoteStatus === "quoted" && <a href={"https://zalo.me/" + b.passengerPhone.replace(/[^0-9]/g,"")} target="_blank" rel="noreferrer" className="inline-flex items-center justify-center w-full rounded-xl border border-sky-200 bg-sky-50 text-sky-900 p-2.5 text-xs font-bold">Mở Zalo để gửi mã yêu cầu và báo giá cho khách</a>}
        {b.charterQuoteStatus !== "accepted" ? <div className="space-y-2 border-t pt-3">
          <label className="block text-xs font-bold text-stone-600">Giá báo cho khách (VNĐ)</label>
          <input inputMode="numeric" value={amounts[b.id] ?? (b.charterQuoteAmount ? String(b.charterQuoteAmount) : "")} onChange={e=>setAmounts(p=>({...p,[b.id]:e.target.value.replace(/[^0-9]/g,"")}))} placeholder="Ví dụ: 2500000" className="w-full border rounded-xl p-3 text-sm font-bold"/>
          <textarea value={messages[b.id] ?? b.charterQuoteMessage ?? ""} onChange={e=>setMessages(p=>({...p,[b.id]:e.target.value}))} placeholder="Ghi chú báo giá, điều kiện, phí phát sinh (nếu có)..." className="w-full border rounded-xl p-3 text-sm min-h-20"/>
          <button disabled={saving===b.id} onClick={()=>void saveQuote(b)} className="w-full flex items-center justify-center gap-2 rounded-xl bg-[#1b4332] text-white p-3 text-sm font-black disabled:opacity-50">{saving===b.id ? <RefreshCw className="w-4 h-4 animate-spin"/> : <Send className="w-4 h-4"/>}{b.charterQuoteStatus === "quoted" ? "Cập nhật báo giá" : "Gửi báo giá cho khách"}</button>
        </div> : <div className="rounded-xl bg-emerald-50 p-3 text-sm"><strong>Khách đã xác nhận: {Number(b.charterQuoteAmount || b.totalPrice).toLocaleString("vi-VN")}đ</strong><p className="text-xs mt-1">Mã vé: {b.ticketCode || "Đã phát hành sau xác nhận"}</p></div>}
      </article>)}
    </div>
    {requests.length===0 && <p className="text-center text-sm text-stone-500 py-10">Chưa có yêu cầu báo giá bao xe riêng.</p>}
  </section>;
}