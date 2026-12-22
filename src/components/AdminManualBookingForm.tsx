import React, { useEffect, useMemo, useState } from "react";
import type { Booking, LocationPoint } from "../types";
import {routeLabel} from "../lib/dayDispatch";
import { adminCreateManualBookingApi,fetchTicketPayersApi,fetchTicketAddressesApi,saveTicketAddressApi,type TicketAddressOverride,type TicketPayer } from "../lib/bookingApi";

function todayVN() {
  return new Date(Date.now() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10);
}
const money = (n:number) => Math.max(0,Number(n)||0).toLocaleString("vi-VN") + "đ";

function createTicketPng(booking: Booking): string {
  const canvas=document.createElement("canvas");
  canvas.width=1200; canvas.height=960;
  const ctx=canvas.getContext("2d");
  if(!ctx) throw new Error("Trình duyệt không hỗ trợ tạo ảnh vé.");
  const rounded=(x:number,y:number,w:number,h:number,r:number,fill:string,stroke?:string)=>{
    ctx.beginPath();ctx.moveTo(x+r,y);ctx.lineTo(x+w-r,y);ctx.quadraticCurveTo(x+w,y,x+w,y+r);
    ctx.lineTo(x+w,y+h-r);ctx.quadraticCurveTo(x+w,y+h,x+w-r,y+h);ctx.lineTo(x+r,y+h);
    ctx.quadraticCurveTo(x,y+h,x,y+h-r);ctx.lineTo(x,y+r);ctx.quadraticCurveTo(x,y,x+r,y);
    ctx.closePath();ctx.fillStyle=fill;ctx.fill();if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=3;ctx.stroke();}
  };
  const wrapped=(value:string,x:number,y:number,maxWidth:number,lineHeight:number,maxLines=2)=>{
    const words=String(value||"—").split(/\s+/);const lines:string[]=[];let line="";
    for(const word of words){const test=line?line+" "+word:word;if(ctx.measureText(test).width>maxWidth&&line){lines.push(line);line=word;}else line=test;}
    if(line)lines.push(line);
    const shown=lines.slice(0,maxLines);
    if(lines.length>maxLines&&shown.length){let last=shown[shown.length-1];while(last&&ctx.measureText(last+"…").width>maxWidth)last=last.slice(0,-1);shown[shown.length-1]=last+"…";}
    shown.forEach((lineText,i)=>ctx.fillText(lineText,x,y+i*lineHeight));
  };
  const deposit=Math.max(0,Number(booking.depositAmount??booking.actualAmountReceived??0)||0);
  const total=Math.max(0,Number(booking.totalPrice)||0);
  const remaining=Math.max(0,total-deposit);
  const service=booking.type==="private_charter"?(booking.charterVehicle||"Bao xe riêng"):booking.type==="shared_car"?"Xe ghép":"Xe Limousine";
  const route=booking.routeSelection==="CUSTOM"||!booking.routeSelection?booking.pickupPoint+" → "+booking.dropoffPoint:booking.routeSelection;
  const date=(booking.travelDate||"").split("-").reverse().join("/");
  const seats=booking.type==="limousine"
    ? (booking.seatCount||booking.seatNumbers?.length||1)+" chỗ Limousine"
    : String(booking.seatCount||1)+(booking.seatNumbers?.length?" · Ghế "+booking.seatNumbers.join(", "):"");
  const seatLabel=booking.type==="limousine"?"Khách đã đặt":booking.type==="private_charter"?"Số hành khách dự kiến":"Số lượng ghế";
  ctx.fillStyle="#edf7f1";ctx.fillRect(0,0,canvas.width,canvas.height);
  rounded(36,36,1128,888,34,"#ffffff","#cfe7da");
  rounded(36,36,1128,238,34,"#075c46");
  ctx.fillStyle="#d9f4e7";ctx.font="700 22px Arial, sans-serif";ctx.fillText("XE ĐI MỘC CHÂU · QT LIMOUSINE",88,94);
  ctx.fillStyle="#ffffff";ctx.font="800 38px Arial, sans-serif";ctx.fillText("PHIẾU XÁC NHẬN VÉ",88,151);
  ctx.font="800 48px Arial, sans-serif";ctx.fillText(String(booking.ticketCode||"VÉ ĐÃ ĐẶT"),88,224);
  rounded(870,78,238,54,24,"#d1fae5");
  ctx.fillStyle="#065f46";ctx.font="700 19px Arial, sans-serif";ctx.textAlign="center";ctx.fillText("ĐÃ PHÁT HÀNH VÉ",989,113);ctx.textAlign="left";
  const field=(label:string,value:string,x:number,y:number,w:number,maxLines=2)=>{
    ctx.fillStyle="#64748b";ctx.font="700 18px Arial, sans-serif";ctx.fillText(label.toUpperCase(),x,y);
    ctx.fillStyle="#172b24";ctx.font="700 27px Arial, sans-serif";wrapped(value,x,y+38,w,34,maxLines);
  };
  field("Hành khách",booking.passengerName||"",88,326,480,1);
  field("Số điện thoại",booking.passengerPhone||"",630,326,480,1);
  field("Dịch vụ / loại xe",service,88,438,480,1);
  field("Hành trình",route,630,438,480,2);
  field("Ngày khởi hành",date+" · "+(booking.departureTime||""),88,550,480,1);
  field(seatLabel,seats,630,550,480,1);
  field("Điểm đón",booking.pickupPoint||"",88,662,480,2);
  field("Điểm trả",booking.dropoffPoint||"",630,662,480,2);
  rounded(78,786,1044,100,22,"#f2faf6","#d8eee3");
  const pay=(label:string,value:string,x:number)=>{
    ctx.fillStyle="#64748b";ctx.font="700 17px Arial, sans-serif";ctx.fillText(label,x,824);
    ctx.fillStyle="#075c46";ctx.font="800 29px Arial, sans-serif";ctx.fillText(value,x,864);
  };
  pay("TỔNG TIỀN VÉ",money(total),108);
  pay("TIỀN CỌC ĐÃ GHI NHẬN",money(deposit),440);
  pay("CÒN LẠI THANH TOÁN",money(remaining),790);
  ctx.fillStyle="#64748b";ctx.font="600 17px Arial, sans-serif";ctx.textAlign="center";
  ctx.fillText("Tra cứu vé tại xedimocchau.com · Nhập mã vé và số điện thoại để xem chi tiết",600,910);
  ctx.textAlign="left";
  return canvas.toDataURL("image/png");
}


const EMPTY_BOOKINGS:Booking[]=[];
const EMPTY_LOCATIONS:LocationPoint[]=[];
const locationKey=(v:string)=>v.trim().replace(/\s+/g," ").toLocaleLowerCase("vi");
const routeParts=(route:string)=>route.split(/\s*(?:➔|→|->| - )\s*/);
function SavedAddressField({label,value,onChange,options,onSave}:{label:string;value:string;onChange:(s:string)=>void;options:string[];onSave?:(name:string,previous?:string)=>Promise<void>}){
 const [chosen,setChosen]=useState(""),[busy,setBusy]=useState(false),[notice,setNotice]=useState("");
 const save=async()=>{if(!onSave||busy||!value.trim())return;setBusy(true);setNotice("");try{await onSave(value.trim(),chosen||undefined);setChosen(value.trim());setNotice("Đã lưu vào danh sách riêng.")}catch(e){setNotice((e as Error).message||"Chưa lưu được địa chỉ.")}finally{setBusy(false)}};
 return <div className="min-w-0 space-y-1"><label className="block text-xs font-bold text-stone-700">{label}<input required maxLength={300} value={value} onChange={e=>onChange(e.target.value)} className="mt-1 w-full rounded-xl border p-3 text-sm" placeholder="Nhập địa chỉ mới hoặc sửa địa chỉ đã chọn"/></label><select aria-label={"Chọn "+label.toLowerCase()+" đã dùng"} value="" onChange={e=>{if(e.target.value){setChosen(e.target.value);onChange(e.target.value);setNotice("")}}} className="w-full min-h-[44px] rounded-xl border border-emerald-100 bg-emerald-50 text-emerald-950 px-2 text-sm"><option value="">Chọn địa điểm đã dùng ({options.length})</option>{options.map(v=><option key={v} value={v}>{v}</option>)}</select>{onSave&&<div className="flex flex-wrap gap-2 items-center"><button type="button" disabled={busy||!value.trim()} onClick={()=>void save()} className="min-h-[36px] px-2 rounded-lg border text-xs font-bold text-emerald-900">{busy?"Đang lưu…":chosen&&chosen!==value.trim()?"Đổi tên địa chỉ đã chọn":"Lưu địa chỉ vào danh sách"}</button>{chosen&&<button type="button" onClick={()=>setChosen("")} className="text-xs underline">Thêm mới thay vì đổi tên</button>}{notice&&<p role="status" className="text-xs">{notice}</p>}</div>}</div>;
}
export default function AdminManualBookingForm({ onCreated, bookings=EMPTY_BOOKINGS, locations=EMPTY_LOCATIONS }: { onCreated?: () => void | Promise<void>; bookings?:Booking[]; locations?:LocationPoint[] }) {
  const [expanded,setExpanded]=useState(false);
  const [addressOverrides,setAddressOverrides]=useState<TicketAddressOverride[]>([]);
  useEffect(()=>{if(!expanded)return;let live=true;fetchTicketAddressesApi().then(r=>{if(live)setAddressOverrides(r.items)}).catch(()=>{});return()=>{live=false}},[expanded]);
  const [payerKind,setPayerKind]=useState<"customer"|TicketPayer["kind"]>("customer"),[payerName,setPayerName]=useState(""),[partners,setPartners]=useState<TicketPayer[]>([]),[partnerError,setPartnerError]=useState("");
  useEffect(()=>{if(!expanded)return;let live=true;fetchTicketPayersApi().then(r=>{if(live){setPartners(r.partners);setPartnerError("")}}).catch(()=>{if(live)setPartnerError("Không tải được danh sách đối tác. Có thể nhập tên mới hoặc thử lại.")});return()=>{live=false}},[expanded]);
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
  const [ticketPng,setTicketPng]=useState("");
  const [copied,setCopied]=useState(false);
  // Derive private suggestions from saved tickets; do not copy customer addresses into public location settings.
  const addressOptions=useMemo(()=>{
   const [from,to]=routeParts(route),sameService=(b:Booking)=>b.type===type;
   const rows=[...(created?[created]:[]),...bookings].filter(b=>sameService(b)&&!b.adminArchivedAt&&b.status!=="cancelled").sort((a,b)=>String(b.bookingDate||"").localeCompare(String(a.bookingDate||"")));
   const unique=(items:string[])=>{const seen=new Set<string>();return items.map(v=>String(v||"").trim()).filter(v=>{const k=locationKey(v);if(!k||v.length>300||seen.has(k))return false;seen.add(k);return true;}).slice(0,150)};
   const get=(side:"pickup"|"dropoff",city:string)=>{
    const official=locations.filter(l=>l.type===side&&l.city===city&&(l.serviceType==="both"||l.serviceType===(type==="limousine"?"limousine":"shared"))).map(l=>l.name);
    const remembered=rows.filter(b=>type==="private_charter"||routeParts(routeLabel(b))[side==="pickup"?0:1]===city).map(b=>side==="pickup"?b.pickupPoint:b.dropoffPoint);
    const scope=type+"|"+side+"|"+(type==="private_charter"?"CUSTOM":city);
    const overrides=addressOverrides.filter(r=>r.scope===scope),hidden=new Set(overrides.filter(r=>r.hidden).map(r=>locationKey(r.name)));
    return unique([...overrides.filter(r=>!r.hidden).map(r=>r.name),...official,...remembered].filter(v=>!hidden.has(locationKey(v))));
   };
   return {pickup:get("pickup",from),dropoff:get("dropoff",to)};
  },[bookings,locations,created,type,route,addressOverrides]);
  const saveAddress=async(side:"pickup"|"dropoff",name:string,previous?:string)=>{const city=routeParts(route)[side==="pickup"?0:1];const res=await saveTicketAddressApi(type+"|"+side+"|"+(type==="private_charter"?"CUSTOM":city),name,previous);setAddressOverrides(res.items)};
  const createdDeposit=created?Math.max(0,Number(created.depositAmount??created.actualAmountReceived??0)||0):0;
  const createdRemaining=created?Math.max(0,Number(created.totalPrice||0)-createdDeposit):0;
  useEffect(()=>{if(!created){setTicketPng("");return;}try{setTicketPng(createTicketPng(created));}catch{setTicketPng("");}},[created]);
  const downloadTicketImage=()=>{if(!created)return;try{const data=ticketPng||createTicketPng(created);const link=document.createElement("a");link.href=data;link.download="Phieu-ve-"+(created.ticketCode||"xe-di-moc-chau")+".png";document.body.appendChild(link);link.click();link.remove();}catch(err:any){setError(err?.message||"Không tạo được ảnh vé PNG.");}};
  const copyTicketText=async()=>{try{await navigator.clipboard.writeText(shareText);setCopied(true);}catch{setError("Không thể sao chép tự động. Vui lòng thử lại trên trình duyệt HTTPS.");}};
  const seatList=useMemo(()=>seats.split(/[，,\s]+/).map(s=>s.trim().toUpperCase()).filter(Boolean),[seats]);
  const remaining=Math.max(0,price-deposit);
  const shareText=created ? [
    "🎫 PHIẾU XÁC NHẬN VÉ – XE ĐI MỘC CHÂU",
    "Mã vé: "+created.ticketCode,
    "Hành khách: "+created.passengerName,
    "Số điện thoại: "+created.passengerPhone,
    "Dịch vụ: "+(created.type==="limousine"?"Xe Limousine":created.type==="shared_car"?"Xe ghép":"Bao xe riêng"),
    "Loại xe: "+(created.charterVehicle||(created.type==="limousine"?"Limousine VIP 9–11 chỗ":created.type==="shared_car"?"Xe ghép":"Xe riêng")),
    "Hành trình: "+(created.routeSelection==="CUSTOM"?created.pickupPoint+" → "+created.dropoffPoint:created.routeSelection),
    "Ngày đi: "+created.travelDate+" · Giờ đi: "+created.departureTime,
    "Điểm đón: "+created.pickupPoint,
    "Điểm trả: "+created.dropoffPoint,
    created.type==="limousine"
      ? "Khách đã đặt: "+(created.seatCount||created.seatNumbers?.length||1)+" chỗ Limousine"
      : "Số khách/ghế: "+(created.seatCount||1)+(created.seatNumbers?.length?" · Ghế: "+created.seatNumbers.join(", "):""),
    "Tổng tiền: "+money(created.totalPrice),
    "Đã cọc: "+money(createdDeposit),
    "Còn lại: "+money(createdRemaining),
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
        paymentMethod:method,transactionCode:method==="bank_transfer"?transactionCode:undefined,notes,payer:payerKind==="customer"?null:{kind:payerKind,name:payerName}
      });
      setCreated(result.booking);
      if(payerKind!=="customer"){const p={kind:payerKind,name:payerName.trim()};setPartners(old=>old.some(x=>x.kind===p.kind&&x.name.toLocaleLowerCase("vi")===p.name.toLocaleLowerCase("vi"))?old:[...old,p]);}
      await onCreated?.();
    } catch(err:any) { setError(err?.message||"Không tạo được vé."); }
    finally { setSaving(false); }
  };
  return <section className="rounded-2xl border border-emerald-200 bg-white p-4 sm:p-5 shadow-sm space-y-4">
    <div className="flex flex-wrap items-start justify-between gap-2">
      <div><h3 className="text-base font-black text-emerald-950">TẠO VÉ TRỰC TIẾP CHO KHÁCH</h3><p className="text-xs text-stone-500 mt-1">Admin nhập hộ thông tin, phát hành mã vé và gửi phiếu xác nhận cho khách.</p></div>
      <button type="button" aria-expanded={expanded} aria-controls="manual-booking-fields" onClick={()=>setExpanded(v=>!v)} className="rounded-xl bg-emerald-800 text-white px-4 py-2.5 text-sm font-bold">{expanded?"Thu gọn ↑":"+ Tạo vé cho khách"}</button>
    </div>
    {expanded&&<div id="manual-booking-fields" className="space-y-4"><div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
      {([["limousine","Xe Limousine"],["shared_car","Xe ghép"],["private_charter","Bao xe riêng"]] as const).map(([v,label])=><button key={v} type="button" onClick={()=>{setType(v);setCreated(null);}} className={"rounded-xl border px-3 py-3 text-sm font-bold "+(type===v?"bg-emerald-800 text-white border-emerald-800":"bg-white text-stone-700 border-stone-200")}>{label}</button>)}
    </div>
    <form onSubmit={submit} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
      <label className="text-xs font-bold text-stone-700">Họ tên khách<input required maxLength={100} value={name} onChange={e=>setName(e.target.value)} className="mt-1 w-full rounded-xl border p-3 text-sm" placeholder="Nguyễn Văn A"/></label>
      <label className="text-xs font-bold text-stone-700">Số điện thoại<input required inputMode="tel" value={phone} onChange={e=>setPhone(e.target.value)} className="mt-1 w-full rounded-xl border p-3 text-sm" placeholder="09xxxxxxxx"/></label>
      <label className="text-xs font-bold text-stone-700">Ngày đi<input required type="date" min={todayVN()} value={date} onChange={e=>setDate(e.target.value)} className="mt-1 w-full rounded-xl border p-3 text-sm"/></label>
      <label className="text-xs font-bold text-stone-700">Giờ đi<input required type="time" value={time} onChange={e=>setTime(e.target.value)} className="mt-1 w-full rounded-xl border p-3 text-sm"/></label>
      {type!=="private_charter" && <label className="text-xs font-bold text-stone-700 sm:col-span-2">Tuyến đường<select value={route} onChange={e=>{const [from,to]=routeParts(route),[nextFrom,nextTo]=routeParts(e.target.value);if(pickup==="Văn phòng "+from)setPickup("Văn phòng "+nextFrom);if(dropoff==="Văn phòng "+to)setDropoff("Văn phòng "+nextTo);setRoute(e.target.value)}} className="mt-1 w-full rounded-xl border p-3 text-sm"><option>Hà Nội ➔ Mộc Châu</option><option>Mộc Châu ➔ Hà Nội</option><option>Hà Nội ➔ Vân Hồ</option><option>Vân Hồ ➔ Hà Nội</option><option>Mộc Châu ➔ Vân Hồ</option><option>Vân Hồ ➔ Mộc Châu</option></select></label>}
      {type==="private_charter" && <label className="text-xs font-bold text-stone-700 sm:col-span-2">Loại xe<input value={vehicle} onChange={e=>setVehicle(e.target.value)} className="mt-1 w-full rounded-xl border p-3 text-sm" placeholder="Limousine 9–11 chỗ, xe 16 chỗ..."/></label>}
      <SavedAddressField key={type+route+"pickup"} label="Điểm đón" value={pickup} onChange={setPickup} options={addressOptions.pickup} onSave={(name,previous)=>saveAddress("pickup",name,previous)}/>
      <SavedAddressField key={type+route+"dropoff"} label="Điểm trả" value={dropoff} onChange={setDropoff} options={addressOptions.dropoff} onSave={(name,previous)=>saveAddress("dropoff",name,previous)}/>
      <p className="sm:col-span-2 text-xs text-stone-600">Địa chỉ mới sẽ được gợi ý từ vé đã lưu thành công. Bạn có thể chọn địa chỉ cũ rồi chỉnh lại cho vé này; thông tin các vé trước không bị thay đổi.</p>
      {type!=="private_charter" ? <>
        <label className="text-xs font-bold text-stone-700">Số ghế<input type="number" min={1} max={20} value={seatCount} onChange={e=>setSeatCount(Math.max(1,Number(e.target.value)||1))} className="mt-1 w-full rounded-xl border p-3 text-sm"/></label>
        <label className="text-xs font-bold text-stone-700">Mã ghế, cách nhau dấu phẩy<input value={seats} onChange={e=>setSeats(e.target.value)} className="mt-1 w-full rounded-xl border p-3 text-sm" placeholder="A1, A2"/></label>
      </> : <label className="text-xs font-bold text-stone-700">Số hành khách<input type="number" min={1} max={20} value={seatCount} onChange={e=>setSeatCount(Math.max(1,Number(e.target.value)||1))} className="mt-1 w-full rounded-xl border p-3 text-sm"/></label>}
      <label className="text-xs font-bold text-stone-700">Đơn vị thanh toán<select value={payerKind} onChange={e=>{setPayerKind(e.target.value as typeof payerKind);setPayerName("")}} className="mt-1 w-full min-h-[44px] border rounded-xl p-3 text-sm"><option value="customer">Khách tự thanh toán</option><option value="ctv">Cộng tác viên</option><option value="homestay">Homestay / khách sạn</option><option value="other">Đối tác khác</option></select></label>
      {payerKind!=="customer"&&<SavedAddressField label="Tên đơn vị thanh toán" value={payerName} onChange={setPayerName} options={partners.filter(p=>p.kind===payerKind).map(p=>p.name)}/>}
      {payerKind!=="customer"&&<p className="sm:col-span-2 text-xs text-emerald-900">Vé sẽ tự xuất hiện trong Tài chính → Đối soát CTV/homestay. Chỉ nhập tiền cọc đã thực nhận. {partnerError}</p>}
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
      <div className="text-center"><p className="text-xs font-black tracking-wide text-emerald-800">ĐÃ TẠO VÉ THÀNH CÔNG</p><p className="text-3xl font-black tracking-wider text-emerald-950">{created.ticketCode}</p><p className="text-xs text-emerald-800">{created.userId ? "Vé đã tự động liên kết với tài khoản hội viên. Khách sẽ thấy vé trong mục Vé & Tài khoản." : "Chưa tự liên kết tài khoản: khách vẫn tra cứu được bằng mã vé và số điện thoại. Nếu khách đã có tài khoản, cần xác minh đúng số điện thoại để bảo đảm an toàn."}</p></div>
      <div className="bg-white rounded-xl p-3 text-sm space-y-1"><p><b>Khách:</b> {created.passengerName} · {created.passengerPhone}</p><p><b>Dịch vụ / loại xe:</b> {created.type==="limousine"?"Xe Limousine":created.type==="shared_car"?"Xe ghép":"Bao xe riêng"} · {created.charterVehicle||(created.type==="limousine"?"Limousine VIP 9–11 chỗ":created.type==="shared_car"?"Xe ghép":"Xe riêng")}</p><p><b>Chuyến:</b> {created.travelDate} · {created.departureTime}</p><p><b>Đón/trả:</b> {created.pickupPoint} → {created.dropoffPoint}</p><p><b>Tổng:</b> {money(created.totalPrice)} · <b>Đã cọc:</b> {money(createdDeposit)} · <b>Còn:</b> {money(createdRemaining)}</p></div>
      {ticketPng&&<div className="rounded-xl bg-white border border-emerald-100 p-2 space-y-2"><p className="text-xs font-bold text-emerald-900">ẢNH VÉ ĐIỆN TỬ GỬI KHÁCH</p><img src={ticketPng} alt={"Ảnh vé "+created.ticketCode} className="w-full max-h-[420px] object-contain rounded-lg"/></div>}
      <button type="button" onClick={()=>void downloadTicketImage()} className="w-full rounded-xl bg-emerald-800 text-white py-3 font-black">Tải ảnh vé (PNG)</button>
      <button type="button" onClick={()=>void copyTicketText()} className="w-full rounded-xl border border-emerald-700 py-3 font-bold text-emerald-900">{copied?"Đã sao chép phiếu vé":"Sao chép phiếu vé để gửi Zalo / SMS"}</button>
      <a target="_blank" rel="noreferrer" href={"https://zalo.me/"+created.passengerPhone.replace(/\D/g,"")} className="block text-center rounded-xl border border-emerald-700 py-3 font-bold text-emerald-900">Mở Zalo khách</a>
    </div>}
    </div>}
  </section>;
}
