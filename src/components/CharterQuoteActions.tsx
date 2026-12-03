import React,{useState} from "react";
import {confirmCharterQuoteApi} from "../lib/bookingApi";
import type {Booking} from "../types";
import {MessageCircle} from "lucide-react";
type Quote={code:string;phone:string;status?:string;amount?:number;sentAt?:string;message?:string};
export default function CharterQuoteActions({quote,onChange,onHome,onRefresh}:{quote:Quote;onChange:(b:Booking)=>void|Promise<void>;onHome:()=>void;onRefresh?:()=>Promise<Booking>}){
 const [busy,setBusy]=useState(false),[error,setError]=useState("");
 const [updated,setUpdated]=useState<Booking|null>(null);
 const [refreshing,setRefreshing]=useState(false);
 const refresh=async()=>{if(!onRefresh||refreshing||busy)return;setRefreshing(true);setError("");try{const b=await onRefresh();setUpdated(b)}catch(e){setError((e as Error).message||"Chưa đồng bộ được báo giá.")}finally{setRefreshing(false)}};
 const status=updated?.charterQuoteStatus||quote.status;
 const amount=updated?.charterQuoteAmount??quote.amount;
 const sentAt=updated?.charterQuoteSentAt??quote.sentAt;
 const message=updated?.charterQuoteMessage??quote.message;
 const send=async(decision:"accept"|"decline")=>{
  if(busy||status!=="quoted"||!amount)return;
  if(!window.confirm(decision==="accept"?"Đồng ý mức giá "+amount.toLocaleString("vi-VN")+"đ và gửi nhà xe xác nhận vé?":"Từ chối báo giá này? Yêu cầu sẽ được hủy, chưa phát hành vé."))return;
  setBusy(true);setError("");
  try{const r=await confirmCharterQuoteApi({requestCode:quote.code,passengerPhone:quote.phone,decision,quoteAmount:amount,quoteSentAt:sentAt});setUpdated(r.booking);await onChange(r.booking);}
  catch(e){setError((e as Error).message||"Không xử lý được báo giá.");}finally{setBusy(false)}
 };
 return <section className="w-full rounded-2xl border border-emerald-200 bg-emerald-50/60 p-3 space-y-2.5 text-sm">
 <p className="font-black text-emerald-950">{status==="quoted"?"Nhà xe đã gửi báo giá":status==="customer_accepted"?"Đã đồng ý giá · Chờ Admin xác nhận vé":status==="declined"?"Yêu cầu đã hủy / từ chối":status==="accepted"?"Nhà xe đã phát hành vé":"Đang chờ nhà xe báo giá"}</p>
 {typeof amount==="number"&&amount>0&&<p className="text-xl font-black text-emerald-900">{amount.toLocaleString("vi-VN")}đ</p>}
 {message&&<p className="text-xs whitespace-pre-wrap break-words text-stone-700">{message}</p>}
 {onRefresh&&["pending_quote","quoted","customer_accepted"].includes(status||"")&&<button type="button" disabled={refreshing||busy} onClick={()=>void refresh()} className="min-h-[44px] w-full rounded-xl bg-white border border-emerald-200 text-emerald-900 text-xs font-bold">{refreshing?"Đang kiểm tra…":"Cập nhật báo giá / trạng thái"}</button>}
 {status==="quoted"&&<div className="grid grid-cols-2 gap-2"><button type="button" disabled={busy||refreshing} onClick={()=>void send("accept")} className="min-h-[44px] rounded-xl bg-emerald-900 text-white text-xs font-black disabled:opacity-50">{busy?"Đang xử lý…":"Đồng ý báo giá"}</button><button type="button" disabled={busy||refreshing} onClick={()=>void send("decline")} className="min-h-[44px] rounded-xl border border-red-200 bg-white text-red-800 text-xs font-black disabled:opacity-50">Từ chối / Hủy</button></div>}
 {["quoted","customer_accepted","pending_quote"].includes(status||"")&&<a href="https://zalo.me/0971050324" target="_blank" rel="noopener noreferrer" className="min-h-[44px] flex items-center justify-center gap-2 rounded-xl bg-sky-50 border border-sky-200 text-sky-900 text-xs font-black"><MessageCircle size={17}/> Trao đổi giá với Admin qua Zalo</a>}
 {status==="customer_accepted"&&<p className="text-xs text-stone-600">Chưa phát hành vé. Vui lòng chờ nhà xe xác nhận, không cần gửi lại yêu cầu.</p>}
 {status==="declined"&&<button type="button" onClick={onHome} className="min-h-[44px] w-full rounded-xl bg-emerald-900 text-white text-xs font-black">Quay về trang chủ</button>}
 {error&&<p role="alert" className="text-xs text-red-800 bg-red-50 rounded-xl p-2">{error}</p>}
 </section>
}
