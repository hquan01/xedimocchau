import {readDeviceBookingHistory,normalizeBookingPhone,rememberDeviceBooking} from "../lib/deviceBookingHistory";
import {ticketNotices,createTicketPng} from "../lib/manualTicketPng";
import React, { useState, useEffect } from "react";
import type { Booking } from "../types";
import { lookupBookingsApi, getGuestLookupToken } from "../lib/bookingApi";
import { normalizeCharterVehicleLabel } from "../lib/bookingStatus";

const money=(n:number)=>Math.max(0,Number(n)||0).toLocaleString("vi-VN")+"đ";
const statusLabel=(s:string)=>({confirmed:"Đã xác nhận",completed:"Đã hoàn thành",awaiting_payment:"Chờ thanh toán",pending_admin_confirmation:"Chờ nhà xe đối chiếu",payment_invalid:"Cần kiểm tra thanh toán",cancelled:"Đã hủy",no_show:"Khách không đến"} as Record<string,string>)[s]||s;
export default function PublicTicketLookup(){
 const [code,setCode]=useState("");
 const [phone,setPhone]=useState("");
 const [items,setItems]=useState<Booking[]>([]);
 const [error,setError]=useState("");
 const [loading,setLoading]=useState(false);
 const [searched,setSearched]=useState(false);
 useEffect(()=>{const token=new URLSearchParams(window.location.hash.slice(1)).get("ve");if(!token)return;window.history.replaceState(null,"",window.location.pathname+window.location.search+"#tra-cuu-ve");setLoading(true);lookupBookingsApi({lookupToken:token}).then(r=>{setItems(r.bookings||[]);for(const b of r.bookings||[])rememberDeviceBooking(b);if(!r.bookings?.length)setError("Đường dẫn vé không hợp lệ.");}).catch(()=>setError("Đường dẫn vé không hợp lệ hoặc chưa tải được.")).finally(()=>setLoading(false));document.getElementById("tra-cuu-ve")?.scrollIntoView();},[]);
 const search=async(e:React.FormEvent)=>{
  e.preventDefault();setLoading(true);setError("");setItems([]);setSearched(true);
  try{
   if(!code.trim()||!phone.trim()){const local=readDeviceBookingHistory().filter(b=>code.trim()?String(b.ticketCode||"").toUpperCase()===code.trim().toUpperCase():normalizeBookingPhone(b.passengerPhone)===normalizeBookingPhone(phone));const results=await Promise.all(local.map(async b=>{const token=getGuestLookupToken(b.id);if(!token)return [];try{return (await lookupBookingsApi({lookupToken:token})).bookings||[];}catch{return [];}}));const verified=[...new Map(results.flat().map(b=>[b.id,b])).values()];if(verified.length){setItems(verified);return;}setError("Để bảo mật, hãy mở đường dẫn vé nhà xe đã gửi hoặc nhập thêm mã vé và số điện thoại.");return;}
   const result=await lookupBookingsApi({ticketCode:code.trim(),phone:phone.trim()});
   if(result.lookupLimited){setError("Thông tin tra cứu chưa đủ. Vui lòng nhập cả mã vé và số điện thoại đã đăng ký.");}
   else if(!result.bookings?.length){setError("Không tìm thấy vé phù hợp.");}
   else {setItems(result.bookings);for(const b of result.bookings)rememberDeviceBooking(b);}
  }catch(err:any){setError(err?.message||"Không tra cứu được vé. Vui lòng thử lại.");}
  finally{setLoading(false);}
 };
 return <section id="tra-cuu-ve" className="max-w-5xl mx-auto my-8 px-4 scroll-mt-24">
  <div className="rounded-3xl overflow-hidden border border-emerald-200 bg-white shadow-sm">
   <div className="bg-[#164b36] text-white p-5 sm:p-7"><p className="text-xs font-bold tracking-widest text-emerald-100">XE ĐI MỘC CHÂU</p><h2 className="text-2xl font-black mt-1">TRA CỨU VÉ CỦA BẠN</h2><p className="text-sm text-emerald-50 mt-2">Nhập mã vé hoặc số điện thoại trên thiết bị đã xác minh. Thiết bị mới: mở link vé riêng hoặc nhập cả hai thông tin.</p></div>
   <form onSubmit={search} className="p-4 sm:p-6 grid grid-cols-1 sm:grid-cols-2 gap-3">
    <label className="text-xs font-bold text-stone-700">Mã vé<input value={code} onChange={e=>setCode(e.target.value.toUpperCase())} placeholder="VD: QT20261205001" className="mt-1 w-full rounded-xl border border-stone-300 p-3 text-sm font-mono"/></label>
    <label className="text-xs font-bold text-stone-700">Số điện thoại đặt vé<input inputMode="tel" value={phone} onChange={e=>setPhone(e.target.value)} placeholder="Số điện thoại khách đã đăng ký" className="mt-1 w-full rounded-xl border border-stone-300 p-3 text-sm"/></label>
    <button disabled={loading} className="sm:col-span-2 rounded-xl bg-emerald-800 text-white py-3 font-black disabled:opacity-60">{loading?"ĐANG TRA CỨU...":"TRA CỨU THÔNG TIN VÉ"}</button>
   </form>
   {error&&<p role="alert" className="mx-4 sm:mx-6 mb-4 rounded-xl bg-amber-50 border border-amber-200 p-3 text-sm text-amber-900">{error}</p>}
   {items.map(b=><article key={b.id} className="mx-4 sm:mx-6 mb-5 rounded-2xl border border-emerald-200 p-4 sm:p-5 space-y-3">
    <div className="flex flex-wrap justify-between gap-2 items-center"><div><p className="text-[11px] font-bold text-stone-500">MÃ VÉ</p><h3 className="text-xl font-black text-emerald-900">{b.ticketCode}</h3></div><span className="rounded-full bg-emerald-50 text-emerald-800 px-3 py-1 text-xs font-bold">{statusLabel(b.status)}</span></div>
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm text-stone-700">
     <p><b>Hành khách:</b> {b.passengerName}</p><p><b>Điện thoại:</b> {b.passengerPhone}</p>
     <p><b>Dịch vụ:</b> {b.type==="limousine"?"Xe Limousine":b.type==="shared_car"?"Xe ghép":b.type==="private_charter"?"Bao xe riêng":"Dịch vụ"}</p>
     <p><b>Ngày, giờ:</b> {b.travelDate} · {b.departureTime||"Theo hẹn"}</p>
     <p><b>Điểm đón:</b> {b.pickupPoint}</p><p><b>Điểm trả:</b> {b.dropoffPoint}</p>
     {b.type==="private_charter" ? <>
      <p><b>Hình thức:</b> Bao nguyên xe</p>
      <p><b>Số hành khách dự kiến:</b> {b.seatCount||1} người</p>
      {b.charterVehicle&&<p><b>Loại xe / sức chứa:</b> {normalizeCharterVehicleLabel(b.charterVehicle)}</p>}
     </> : b.type==="limousine" ? <p><b>Khách đã đặt:</b> {b.seatCount||b.seatNumbers?.length||1} chỗ Limousine</p> : <p><b>Số lượng ghế:</b> {b.seatCount||1}{b.seatNumbers?.length?" · "+b.seatNumbers.join(", "):""}</p>}
    </div>
    <div className="grid grid-cols-3 gap-2 rounded-xl bg-stone-50 p-3 text-xs sm:text-sm"><div><span className="text-stone-500 block">Tổng tiền</span><b>{money(b.totalPrice)}</b></div><div><span className="text-stone-500 block">Đã cọc</span><b className="text-emerald-700">{money(b.depositAmount||b.actualAmountReceived||0)}</b></div><div><span className="text-stone-500 block">Còn lại</span><b className="text-red-700">{money(Math.max(0,b.totalPrice-(b.depositAmount||b.actualAmountReceived||0)))}</b></div></div>
    <div className="rounded-xl bg-amber-50 p-3 text-sm text-stone-800"><b>Lưu ý trước chuyến đi</b><ul className="mt-2 list-disc pl-5 space-y-1">{ticketNotices(b.departureTime).map((v,i)=><li key={v} className={i===0?"font-bold":""}>{v}</li>)}</ul></div>
    {b.driverPublished&&<div className="text-sm"><b>Thông tin xe và tài xế:</b> {b.vehiclePlate||""} · {b.driverName||""} · {b.driverPhone||""}</div>}
    <button type="button" onClick={async()=>{const url=await createTicketPng(b);const a=document.createElement("a");a.href=url;a.download="Phieu-ve-"+b.ticketCode+".png";a.click();}} className="w-full rounded-xl bg-emerald-800 text-white py-3 font-bold">Tải ảnh vé PNG</button>
    <button type="button" onClick={()=>void navigator.clipboard.writeText(["PHIẾU VÉ XE ĐI MỘC CHÂU", "Mã vé: "+b.ticketCode,"Khách: "+b.passengerName,"Điện thoại: "+b.passengerPhone,"Dịch vụ: "+b.type,"Ngày đi: "+b.travelDate+" "+(b.departureTime||""),"Điểm đón: "+b.pickupPoint,"Điểm trả: "+b.dropoffPoint,"Số lượng ghế: "+(b.type==="limousine"?(b.seatCount||b.seatNumbers?.length||1)+" chỗ Limousine":(b.seatCount||1)+(b.seatNumbers?.length?" · "+b.seatNumbers.join(", "):"")),"Tổng: "+money(b.totalPrice),"Đã cọc: "+money(b.depositAmount||b.actualAmountReceived||0),"Còn lại: "+money(Math.max(0,b.totalPrice-(b.depositAmount||b.actualAmountReceived||0))),...ticketNotices(b.departureTime)].join("\n"))} className="w-full rounded-xl border border-emerald-700 text-emerald-900 py-2.5 text-sm font-bold">Sao chép thông tin vé</button>
   </article>)}
   {searched&&!loading&&!error&&!items.length&&<div className="p-4"/>}
  </div>
 </section>;
}
