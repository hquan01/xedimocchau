import React,{useEffect,useState} from "react";
import type {Booking} from "../../types";
import {adminEditHistoryBookingApi,type HistoryBookingFields} from "../../lib/bookingApi";
import {getBookingStatusMeta} from "../../lib/bookingStatus";
import {X} from "lucide-react";
const read=(b:Booking)=>({passengerName:b.passengerName||"",pickupPoint:b.pickupPoint||"",dropoffPoint:b.dropoffPoint||"",operatorNotes:b.operatorNotes||""});
const labels=[["passengerName","Tên hành khách",120],["pickupPoint","Điểm đón (thông tin lịch sử)",500],["dropoffPoint","Điểm trả (thông tin lịch sử)",500],["operatorNotes","Ghi chú điều hành",2000]] as const;
export default function HistoryBookingEditor({booking,onClose,onSaved}:{booking:Booking;onClose:()=>void;onSaved:(booking:Booking)=>void|Promise<void>}){
 const [original]=useState(()=>read(booking)),[draft,setDraft]=useState(()=>read(booking)),[busy,setBusy]=useState(false),[error,setError]=useState("");
 useEffect(()=>{const old=document.body.style.overflow;document.body.style.overflow="hidden";return()=>{document.body.style.overflow=old}},[]);
 const save=async(e:React.FormEvent)=>{e.preventDefault();if(busy)return;const patch:Partial<HistoryBookingFields>={};for(const [key] of labels)if(draft[key]!==original[key])patch[key]=draft[key];if(!Object.keys(patch).length){onClose();return;}setBusy(true);setError("");try{const r=await adminEditHistoryBookingApi(booking.id,patch,original);await onSaved(r.booking);onClose();}catch(e){setError((e as Error).message||"Không lưu được thông tin.");}finally{setBusy(false)}};
 return <div className="fixed inset-0 z-[180] bg-black/60 p-3 flex items-center justify-center"><form onSubmit={save} role="dialog" aria-modal="true" aria-label="Chỉnh sửa vé cũ" className="bg-white rounded-2xl w-full max-w-lg max-h-[90dvh] overflow-y-auto p-4 space-y-3">
 <div className="flex items-start justify-between gap-2"><div><h2 className="text-lg font-black text-emerald-950">Chỉnh sửa vé cũ</h2><p className="text-xs text-stone-600">{booking.ticketCode||booking.id} · {getBookingStatusMeta(booking.status,booking.paymentReported).label}</p></div><button type="button" disabled={busy} onClick={onClose} aria-label="Đóng" className="p-3 rounded-xl bg-stone-100"><X size={18}/></button></div>
 {labels.map(([key,label,max])=><label key={key} className="block text-xs font-bold text-stone-700">{label}{key==="operatorNotes"?<textarea rows={4} maxLength={max} value={draft[key]} onChange={e=>setDraft(p=>({...p,[key]:e.target.value}))} className="block w-full border rounded-xl p-3 mt-1 text-sm font-normal"/>:<input required={key==="passengerName"} maxLength={max} value={draft[key]} onChange={e=>setDraft(p=>({...p,[key]:e.target.value}))} className="block w-full min-h-[44px] border rounded-xl px-3 mt-1 text-sm font-normal"/>}</label>)}
 <div className="rounded-xl bg-stone-50 p-3 text-xs text-stone-600 space-y-1"><p>SĐT: {booking.passengerPhone} · Ngày đi: {booking.travelDate}</p><p>Giữ nguyên mã vé, số điện thoại tra cứu, tài khoản, lịch sử thanh toán, giá vé, ngày giờ và trạng thái. Điều chỉnh tài chính hoặc đổi thông tin xác thực phải qua quy trình riêng.</p></div>
 {error&&<p role="alert" className="text-xs text-red-800 bg-red-50 p-3 rounded-xl">{error}</p>}
 <div className="grid grid-cols-2 gap-2"><button type="button" disabled={busy} onClick={onClose} className="border rounded-xl min-h-[44px] font-bold text-sm">Hủy</button><button type="submit" disabled={busy} className="bg-emerald-900 text-white rounded-xl min-h-[44px] font-bold text-sm disabled:opacity-50">{busy?"Đang lưu…":"Lưu thay đổi"}</button></div>
 </form></div>;
}
