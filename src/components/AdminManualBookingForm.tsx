import React, { useMemo, useState } from "react";
import { Booking } from "../types";
import { adminCreateManualBookingApi } from "../lib/bookingApi";

function todayVN() {
  return new Date(Date.now() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10);
}
const money = (n:number) => Math.max(0,Number(n)||0).toLocaleString("vi-VN") + "đ";

export default function AdminManualBookingForm({ onCreated }: { onCreated?: () => void | Promise<void> }) {
  const [type,setType]=useState<"limousine"|"shared_car"|"private_charter">("limousine");
  const [name,setName]=useState("");
  const [phone,setPhone]=useState("");
  const [date,setDate]=useState(todayVN());
  const [time,setTime]=useState("06:30");
  const [route,setRoute]=useState("Hà Nội ➔ Mộc Châu");
  const [pickup,setPickup]=useState("Văn phòng Hà Nội");
  const [dropoff,setDropoff]=useState("Văn phòng Mộc Châu");
  const [seats,setSeats]=useState("A1");
  const [seatCount,setSeatCount]=useState(1);
  const [vehicle,setVehicle]=useState("Limousine VIP 9–11 chỗ");
  const [price,setPrice]=useState(300000);
  const [deposit,setDeposit]=useState(0);
  const [method,setMethod]=useState<"cash"|"bank_transfer">("cash");
  const [transactionCode,setTransactionCode]=useState("");
  const [notes,setNotes]=useState("");
  const [saving,setSaving]=useState(false);
  const [error,setError]=useState("");
  const [created,setCreated]=useState<Booking|null>(null);
  const seatList=useMemo(()=>seats.split(/[，,\s]+/).map(s=>s.trim().toUpperCase()).filter(Boolean),[seats]);
  const remaining=Math.max(0,price-deposit);
  const shareText=created ? [
    "🎫 PHIẾU XÁC NHẬN VÉ – XE ĐI MỘC CHÂU",
    "Mã vé: "+created.ticketCode,
    "Hành khách: "+created.passengerName,
    "Số điện thoại: "+created.passengerPhone,
    "Dịch vụ: "+(created.type==="limousine"?"Xe Limousine":created.type==="shared_car"?"Xe ghép":"Bao xe riêng"),
    "Hành trình: "+(created.routeSelection==="CUSTOM"?created.pickupPoint+" → "+created.dropoffPoint:created.routeSelection),
    "Ngày đi: "+created.travelDate+" · Giờ đi: "+created.departureTime,
    "Điểm đón: "+created.pickupPoint,
    "Điểm trả: "+created.dropoffPoint,
    ...(created.type==="private_charter"
      ? ["Hình thức: Bao nguyên xe","Số hành khách dự kiến: "+(created.seatCount||1)+" người","Loại xe / sức chứa: "+(created.charterVehicle||"Xe riêng")]
      : ["Số lượng ghế: "+(created.seatCount||1)+(created.seatNumbers?.length?" · Ghế: "+created.seatNumbers.join(", "):"")]),
    "Tổng tiền: "+money(created.totalPrice),
    "Đã cọc: "+money(created.depositAmount||0),
    "Còn lại: "+money(Math.max(0,created.totalPrice-(created.depositAmount||0))),
    "Tra cứu vé: https://xedimocchau.com",
    "Vào mục Tra cứu vé, nhập mã vé và số điện thoại để xem chi tiết."
  ].join("\n") : "";
  const submit=async(e:React.FormEvent)=>{
    e.preventDefault();setSaving(true);setError("");setCreated(null);
    try {
      const result=await adminCreateManualBookingApi({
        type,passengerName:name,passengerPhone:phone,travelDate:date,departureTime:time,
        routeSelection:type==="private_charter"?"CUSTOM":route,
        pickupPoint:pickup,dropoffPoint:dropoff,totalPrice:price,depositAmount:deposit,
        seatCount:type==="private_charter"?seatCount:seatList.length||seatCount,
        seatNumbers:type==="private_charter"?[]:seatList,
        charterVehicle:type==="private_charter"?vehicle:undefined,
        paymentMethod:method,transactionCode:method==="bank_transfer"?transactionCode:undefined,notes
      });
      setCreated(result.booking);
      await onCreated?.();
    } catch(err:any) { setError(err?.message||"Không tạo được vé."); }
    finally { setSaving(false); }
  };
  return <section className="rounded-2xl border border-emerald-200 bg-white p-4 sm:p-5 shadow-sm space-y-4">
    <div className="flex flex-wrap items-start justify-between gap-2">
      <div><h3 className="text-base font-black text-emerald-950">TẠO VÉ TRỰC TIẾP CHO KHÁCH</h3><p className="text-xs text-stone-500 mt-1">Admin nhập hộ thông tin, phát hành mã vé và gửi phiếu xác nhận cho khách.</p></div>
      <span className="rounded-full bg-emerald-50 text-emerald-800 px-3 py-1 text-[11px] font-bold">Không cần khách đặt online</span>
    </div>
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
      {([["limousine","Xe Limousine"],["shared_car","Xe ghép"],["private_charter","Bao xe riêng"]] as const).map(([v,label])=><button key={v} type="button" onClick={()=>{setType(v);setCreated(null);}} className={"rounded-xl border px-3 py-3 text-sm font-bold "+(type===v?"bg-emerald-800 text-white border-emerald-800":"bg-white text-stone-700 border-stone-200")}>{label}</button>)}
    </div>
    <form onSubmit={submit} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
      <label className="text-xs font-bold text-stone-700">Họ tên khách<input required maxLength={100} value={name} onChange={e=>setName(e.target.value)} className="mt-1 w-full rounded-xl border p-3 text-sm" placeholder="Nguyễn Văn A"/></label>
      <label className="text-xs font-bold text-stone-700">Số điện thoại<input required inputMode="tel" value={phone} onChange={e=>setPhone(e.target.value)} className="mt-1 w-full rounded-xl border p-3 text-sm" placeholder="09xxxxxxxx"/></label>
      <label className="text-xs font-bold text-stone-700">Ngày đi<input required type="date" min={todayVN()} value={date} onChange={e=>setDate(e.target.value)} className="mt-1 w-full rounded-xl border p-3 text-sm"/></label>
      <label className="text-xs font-bold text-stone-700">Giờ đi<input required type="time" value={time} onChange={e=>setTime(e.target.value)} className="mt-1 w-full rounded-xl border p-3 text-sm"/></label>
      {type!=="private_charter" && <label className="text-xs font-bold text-stone-700 sm:col-span-2">Tuyến đường<select value={route} onChange={e=>setRoute(e.target.value)} className="mt-1 w-full rounded-xl border p-3 text-sm"><option>Hà Nội ➔ Mộc Châu</option><option>Mộc Châu ➔ Hà Nội</option><option>Hà Nội ➔ Vân Hồ</option><option>Vân Hồ ➔ Hà Nội</option><option>Mộc Châu ➔ Vân Hồ</option><option>Vân Hồ ➔ Mộc Châu</option></select></label>}
      {type==="private_charter" && <label className="text-xs font-bold text-stone-700 sm:col-span-2">Loại xe<input value={vehicle} onChange={e=>setVehicle(e.target.value)} className="mt-1 w-full rounded-xl border p-3 text-sm" placeholder="Limousine 9–11 chỗ, xe 16 chỗ..."/></label>}
      <label className="text-xs font-bold text-stone-700">Điểm đón<input required value={pickup} onChange={e=>setPickup(e.target.value)} className="mt-1 w-full rounded-xl border p-3 text-sm" placeholder="Địa chỉ đón khách"/></label>
      <label className="text-xs font-bold text-stone-700">Điểm trả<input required value={dropoff} onChange={e=>setDropoff(e.target.value)} className="mt-1 w-full rounded-xl border p-3 text-sm" placeholder="Địa chỉ trả khách"/></label>
      {type!=="private_charter" ? <>
        <label className="text-xs font-bold text-stone-700">Số ghế<input type="number" min={1} max={20} value={seatCount} onChange={e=>setSeatCount(Math.max(1,Number(e.target.value)||1))} className="mt-1 w-full rounded-xl border p-3 text-sm"/></label>
        <label className="text-xs font-bold text-stone-700">Mã ghế, cách nhau dấu phẩy<input value={seats} onChange={e=>setSeats(e.target.value)} className="mt-1 w-full rounded-xl border p-3 text-sm" placeholder="A1, A2"/></label>
      </> : <label className="text-xs font-bold text-stone-700">Số hành khách dự kiến (không phải sức chứa xe)<input type="number" min={1} max={20} value={seatCount} onChange={e=>setSeatCount(Math.max(1,Number(e.target.value)||1))} className="mt-1 w-full rounded-xl border p-3 text-sm"/></label>}
      <label className="text-xs font-bold text-stone-700">Tổng giá vé (VNĐ)<input required type="number" min={1} value={price} onChange={e=>setPrice(Math.max(0,Number(e.target.value)||0))} className="mt-1 w-full rounded-xl border p-3 text-sm"/></label>
      <label className="text-xs font-bold text-stone-700">Tiền cọc đã nhận (VNĐ)<input type="number" min={0} max={price} value={deposit} onChange={e=>setDeposit(Math.min(price,Math.max(0,Number(e.target.value)||0)))} className="mt-1 w-full rounded-xl border p-3 text-sm"/></label>
      {deposit>0 && <>
        <label className="text-xs font-bold text-stone-700">Hình thức nhận cọc<select value={method} onChange={e=>setMethod(e.target.value as "cash"|"bank_transfer")} className="mt-1 w-full rounded-xl border p-3 text-sm"><option value="cash">Tiền mặt</option><option value="bank_transfer">Chuyển khoản</option></select></label>
        {method==="bank_transfer" && <label className="text-xs font-bold text-stone-700">Mã giao dịch ngân hàng<input required value={transactionCode} onChange={e=>setTransactionCode(e.target.value)} className="mt-1 w-full rounded-xl border p-3 text-sm"/></label>}
      </>}
      <label className="text-xs font-bold text-stone-700 sm:col-span-2">Ghi chú<textarea value={notes} onChange={e=>setNotes(e.target.value)} rows={2} className="mt-1 w-full rounded-xl border p-3 text-sm" placeholder="Yêu cầu riêng của khách..."/></label>
      <div className="sm:col-span-2 rounded-xl bg-stone-50 p-3 text-sm flex flex-wrap justify-between gap-2"><span>Tổng: <b>{money(price)}</b></span><span>Đã cọc: <b className="text-emerald-700">{money(deposit)}</b></span><span>Còn lại: <b className="text-red-700">{money(remaining)}</b></span></div>
      {error && <p role="alert" className="sm:col-span-2 text-sm text-red-700 bg-red-50 rounded-lg p-3">{error}</p>}
      <button disabled={saving} className="sm:col-span-2 rounded-xl bg-emerald-800 text-white py-3 font-black disabled:opacity-60">{saving?"ĐANG TẠO VÉ...":"TẠO VÉ VÀ PHÁT HÀNH MÃ VÉ"}</button>
    </form>
    {created && <div className="rounded-2xl border-2 border-emerald-300 bg-emerald-50 p-4 space-y-3">
      <div className="text-center"><p className="text-xs font-bold text-emerald-800">ĐÃ TẠO VÉ THÀNH CÔNG</p><p className="text-2xl font-black tracking-wider text-emerald-950">{created.ticketCode}</p><p className="text-xs text-emerald-800">Khách tra cứu bằng mã vé và số điện thoại tại trang chủ.</p></div>
      <div className="bg-white rounded-xl p-3 text-sm space-y-1"><p><b>Khách:</b> {created.passengerName} · {created.passengerPhone}</p><p><b>Chuyến:</b> {created.travelDate} · {created.departureTime}</p><p><b>Đón/trả:</b> {created.pickupPoint} → {created.dropoffPoint}</p>{created.type==="private_charter"&&<p><b>Hình thức:</b> Bao nguyên xe · <b>Loại xe:</b> {created.charterVehicle} · <b>Khách dự kiến:</b> {created.seatCount||1} người</p>}{created.type!=="private_charter"&&<p><b>Số ghế:</b> {created.seatCount||1}</p>}<p><b>Tổng:</b> {money(created.totalPrice)} · <b>Đã cọc:</b> {money(created.depositAmount||0)} · <b>Còn:</b> {money(remaining)}</p></div>
      <button type="button" onClick={()=>void navigator.clipboard.writeText(shareText)} className="w-full rounded-xl bg-emerald-800 text-white py-3 font-bold">Sao chép phiếu vé để gửi Zalo / SMS</button>
      <a target="_blank" rel="noreferrer" href={"https://zalo.me/"+created.passengerPhone.replace(/\D/g,"")} className="block text-center rounded-xl border border-emerald-700 py-3 font-bold text-emerald-900">Mở Zalo khách</a>
    </div>}
  </section>;
}
