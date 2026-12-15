import React,{useMemo,useState} from "react";
import {CalendarDays,ChevronLeft,ChevronRight,Clock,Phone,MapPin,Bus,Car,RefreshCw,Search} from "lucide-react";
import type {Booking} from "../../types";
import {getBookingStatusMeta,normalizeBookingStatus,normalizeCharterVehicleLabel} from "../../lib/bookingStatus";
import {dayDispatch,bookingDay,bookedSeats,remainingMoney,money,shiftDay,activeDailyTicket,dispatchTicketCounts,dispatchTicketLabel,type DayMode} from "../../lib/dayDispatch";
const fmt=(d:string)=>d?d.split("-").reverse().join("/"):"Chưa có ngày";
const vnd=(n:number)=>n.toLocaleString("vi-VN")+"đ";
const service=(s:Booking["type"])=>s==="limousine"?"Limousine":s==="shared_car"?"Xe ghép":"Bao xe riêng";
export default function DailyDispatchBoard({bookings,today,now,onOpen,onRefresh}:{bookings:Booking[];today:string;now:number;onOpen:(id:string)=>void;onRefresh:()=>unknown}){
 const [chosen,setChosen]=useState("");const day=chosen||today;
 const [mode,setMode]=useState<DayMode>("departure");
 const [query,setQuery]=useState("");const [showClosed,setShowClosed]=useState(true);
 const [collapsed,setCollapsed]=useState<Record<string,boolean>>({});
 const [busy,setBusy]=useState(false),[notice,setNotice]=useState("");
 const daily=useMemo(()=>dayDispatch(bookings,day,mode),[bookings,day,mode]);
 const newToday=useMemo(()=>dayDispatch(bookings,today,"created").rows.length,[bookings,today]);
 const dates=useMemo(()=>Array.from({length:7},(_,i)=>{const date=shiftDay(today,i),s=dayDispatch(bookings,date,"departure");return {date,counts:dispatchTicketCounts(s.rows)}}),[bookings,today]);
 const refresh=async()=>{if(busy)return;setBusy(true);setNotice("");try{await onRefresh();setNotice("Đã yêu cầu đồng bộ danh sách.");}catch{setNotice("Chưa đồng bộ được. Kiểm tra mạng và thử lại.");}finally{setBusy(false)}};
 const [onlyUnassigned,setOnlyUnassigned]=useState(false);
 const [manifestNotice,setManifestNotice]=useState("");
 const needsAssignment=(b:Booking)=>normalizeBookingStatus(b.status,b.paymentReported)==="confirmed"&&(!(b.driverId||b.driverName)||!b.vehiclePlate);
 const copyManifest=async(id:string)=>{
  const group=daily.groups.find(g=>g.id===id);if(!group)return;
  const rows=group.rows.filter(b=>normalizeBookingStatus(b.status,b.paymentReported)==="confirmed");
  if(!rows.length){setManifestNotice("Không có vé đã xác nhận để gửi tài xế.");return;}
  if(!window.confirm("Sao chép thông tin liên hệ và điểm đón/trả của khách đã xác nhận? Chỉ gửi riêng cho tài xế được phân công."))return;
  const clean=(v:unknown)=>String(v??"").replace(/[\r\n]+/g," ").trim()||"Chưa có";
  const text=[service(group.type)+" · "+group.route+" · "+fmt(group.date)+" "+group.time,...rows.map((b,i)=>[i+1+". "+clean(b.passengerName)+" · "+clean(b.passengerPhone),b.type==="private_charter"?"Xe riêng":"Số ghế: "+(bookedSeats(b)||"Chưa rõ"),"Đón: "+clean(b.pickupPoint),"Trả: "+clean(b.dropoffPoint)].join("\n"))].join("\n\n");
  try{await navigator.clipboard.writeText(text);setManifestNotice("Đã sao chép "+rows.length+" đơn đã xác nhận. Chỉ gửi riêng cho tài xế.");}catch{setManifestNotice("Không thể sao chép. Kiểm tra quyền clipboard và thử lại.");}
 };
 const exportManifest=async(id:string)=>{
  const group=daily.groups.find(g=>g.id===id);if(!group)return;
  const rows=group.rows.filter(b=>normalizeBookingStatus(b.status,b.paymentReported)==="confirmed");
  if(!rows.length){setManifestNotice("Không có vé đã xác nhận để xuất ảnh.");return;}
  if(!window.confirm("Xuất ảnh chứa tên, điện thoại và điểm đón/trả của khách đã xác nhận? Chỉ gửi riêng cho tài xế được phân công."))return;
  try{
   const canvas=document.createElement("canvas");const ctx=canvas.getContext("2d");if(!ctx)throw Error("canvas");
   const width=1080,pad=48,lineHeight=40,inner=width-pad*2;
   const clean=(v:unknown)=>String(v??"").replace(/\s+/g," ").trim()||"Chưa có";
   const wrap=(text:string,max:number)=>{const result:string[]=[];let line="";for(const ch of Array.from(text)){if(line&&ctx.measureText(line+ch).width>max){result.push(line);line="";}line+=ch;}if(line)result.push(line);return result;};
   ctx.font="27px Arial, sans-serif";
   const blocks=rows.map((b,i)=>[...wrap((i+1)+". "+clean(b.passengerName)+" · "+clean(b.passengerPhone),inner-32),...wrap((b.type==="private_charter"?"Xe riêng":"Số ghế: "+(bookedSeats(b)||"Chưa rõ"))+" · "+clean(b.ticketCode||b.id),inner-32),...wrap("Đón: "+clean(b.pickupPoint),inner-32),...wrap("Trả: "+clean(b.dropoffPoint),inner-32)]);
   const heading=wrap(service(group.type)+" · "+group.route,inner);
   const headerHeight=180+heading.length*lineHeight;
   // Split by rendered height to stay below common mobile canvas limits.
   const pages:string[][][]=[];let current:string[][]=[],height=headerHeight+100;
   for(const block of blocks){for(let i=0;i<block.length;i+=60){const part=block.slice(i,i+60);const needed=part.length*lineHeight+36;if(current.length&&height+needed>3800){pages.push(current);current=[];height=headerHeight+100;}current.push(part);height+=needed;}}
   if(current.length)pages.push(current);
   for(let page=0;page<pages.length;page++){
    const parts=pages[page];canvas.width=width;canvas.height=headerHeight+100+parts.reduce((n,part)=>n+part.length*lineHeight+36,0);
    ctx.fillStyle="#f4f7f5";ctx.fillRect(0,0,width,canvas.height);ctx.fillStyle="#064e3b";ctx.fillRect(0,0,width,headerHeight);
    ctx.fillStyle="#ffffff";ctx.font="bold 36px Arial, sans-serif";ctx.fillText("QT LIMOUSINE · DANH SÁCH CHUYẾN",pad,60);
    ctx.font="27px Arial, sans-serif";let y=110;for(const line of heading){ctx.fillText(line,pad,y);y+=lineHeight;}
    ctx.fillText(fmt(group.date)+" · "+group.time+" · "+rows.length+" đơn xác nhận",pad,y);ctx.fillText("NỘI BỘ · Trang "+(page+1)+"/"+pages.length,pad,y+42);
    y=headerHeight+24;for(const part of parts){ctx.fillStyle="#ffffff";ctx.fillRect(pad,y,inner,part.length*lineHeight+20);ctx.fillStyle="#183b32";ctx.font="27px Arial, sans-serif";part.forEach((line,i)=>ctx.fillText(line,pad+16,y+33+i*lineHeight));y+=part.length*lineHeight+36;}
    ctx.fillStyle="#475569";ctx.font="23px Arial, sans-serif";ctx.fillText("Chỉ sử dụng nội bộ điều hành và tài xế được phân công.",pad,canvas.height-28);
    const blob=await new Promise<Blob|null>(resolve=>canvas.toBlob(resolve,"image/png"));if(!blob)throw Error("png");
    const url=URL.createObjectURL(blob);const link=document.createElement("a");link.href=url;link.download="danh-sach-chuyen-"+(group.date||"ngay")+"-"+group.time.replace(":","")+(pages.length>1?"-"+(page+1):"")+".png";document.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
   }
   setManifestNotice("Đã tạo "+pages.length+" ảnh PNG cho "+rows.length+" đơn xác nhận. Kiểm tra thư mục tải xuống; chỉ gửi riêng cho tài xế.");
  }catch{setManifestNotice("Không xuất được ảnh. Hãy thử lại hoặc dùng nút sao chép danh sách.");}
 };
 const q=query.trim().toLocaleLowerCase("vi");
 const visible=daily.groups.map(g=>({...g,rows:g.rows.filter(b=>(showClosed||activeDailyTicket(b))&&(!onlyUnassigned||needsAssignment(b))&&(!q||[b.passengerName,b.passengerPhone,b.ticketCode,b.pickupPoint,b.dropoffPoint,b.operatorNotes].some(s=>String(s||"").toLocaleLowerCase("vi").includes(q))))})).filter(g=>g.rows.length);
 return <section className="rounded-2xl bg-white border border-stone-200 p-3 sm:p-5 space-y-4 min-w-0" aria-label="Điều hành theo ngày">
  <div className="flex flex-wrap items-start justify-between gap-3"><div><div className="flex items-center gap-2 text-emerald-900"><CalendarDays size={21}/><h2 className="text-lg sm:text-xl font-black">Lịch xe trong ngày</h2></div><p className="text-xs text-stone-500 mt-1">Số vé ghế = số chỗ đặt, số đơn = số mã đặt xe. Đơn hủy / không đến không tính vào vé ghế. Giờ Việt Nam · không gồm yêu cầu bao xe chưa phát hành vé hoặc combo.</p></div><button type="button" disabled={busy} onClick={refresh} className="min-h-[44px] flex items-center gap-2 rounded-xl border px-3 text-sm font-bold disabled:opacity-50"><RefreshCw size={16} className={busy?"animate-spin":""}/>Đồng bộ</button></div>
  {notice&&<p role="status" className="text-xs text-stone-600">{notice}</p>}
  <div className="flex flex-wrap gap-2"><button type="button" aria-pressed={mode==="departure"} onClick={()=>setMode("departure")} className={"min-h-[44px] px-4 rounded-xl font-bold text-sm "+(mode==="departure"?"bg-emerald-900 text-white":"bg-stone-100 text-stone-700")}>Lịch khởi hành</button><button type="button" aria-pressed={mode==="created"} onClick={()=>{setMode("created");setChosen("")}} className={"min-h-[44px] px-4 rounded-xl font-bold text-sm "+(mode==="created"?"bg-emerald-900 text-white":"bg-stone-100 text-stone-700")}>Đơn đặt hôm nay ({newToday})</button></div>
  <div className="flex flex-wrap items-center gap-2"><button type="button" onClick={()=>setChosen(shiftDay(day,-1))} aria-label="Ngày trước" className="min-h-[44px] w-11 grid place-items-center rounded-xl border"><ChevronLeft size={19}/></button><input aria-label={mode==="departure"?"Ngày khởi hành":"Ngày tạo đơn"} type="date" value={day} onChange={e=>{if(bookingDay(e.target.value))setChosen(e.target.value)}} className="min-h-[44px] border rounded-xl px-2 font-bold text-base min-w-0"/><button type="button" onClick={()=>setChosen(shiftDay(day,1))} aria-label="Ngày tiếp theo" className="min-h-[44px] w-11 grid place-items-center rounded-xl border"><ChevronRight size={19}/></button><button type="button" onClick={()=>setChosen("")} className="min-h-[44px] px-3 text-sm font-bold rounded-xl bg-emerald-50 text-emerald-900">Hôm nay</button><button type="button" onClick={()=>setChosen(shiftDay(today,1))} className="min-h-[44px] px-3 text-sm font-bold rounded-xl border">Ngày mai</button></div>
  {mode==="departure"&&<div className="grid grid-cols-4 sm:grid-cols-7 gap-1.5">{dates.map(({date,counts},i)=><button key={date} type="button" aria-pressed={date===day} onClick={()=>setChosen(date)} className={"rounded-xl border min-h-[66px] px-1 py-2 text-center "+(date===day?"bg-emerald-900 text-white border-emerald-900":"bg-stone-50 text-stone-700 border-stone-200")}><span className="block text-[11px]">{i===0?"Hôm nay":i===1?"Ngày mai":fmt(date).slice(0,5)}</span><strong className="block text-lg tabular-nums">{counts.seatTickets}</strong><span className="block text-[10px]">vé ghế{counts.charters?` + ${counts.charters} xe riêng`:""}</span><span className="block text-[10px]">{counts.activeOrders} đơn</span></button>)}</div>}
  <div className="grid grid-cols-2 lg:grid-cols-5 gap-2" aria-label="Tổng quan ngày đã chọn">{[
   [mode==="departure"?"Nhóm chuyến có vé":"Nhóm hành trình",daily.activeGroups],
   ["Đơn đã xác nhận / hoàn thành",daily.confirmed],
   ["Vé ghế đã xác nhận",daily.seats],
   ["Xe riêng đã xác nhận",daily.charters],
   ["Đơn chờ xử lý",daily.pending]
  ].map(([label,value])=><div key={label} className="border rounded-xl p-3 bg-stone-50"><p className="text-xs text-stone-600 font-semibold">{label}</p><strong className="text-xl font-black text-emerald-950 tabular-nums">{value}</strong></div>)}</div>
  <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 flex flex-wrap justify-between items-center gap-2"><span className="text-xs font-bold text-amber-950">Còn thu theo đơn đã xác nhận (chưa hoàn thành)</span><strong className="text-base text-amber-900 tabular-nums">{vnd(daily.remaining)}</strong></div>
  <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-black text-emerald-950">{mode==="departure"?"Khởi hành":"Đơn tạo ngày"} {fmt(day)} · {dispatchTicketLabel(daily.rows)}</h3><label className="flex items-center gap-2 text-xs font-bold text-stone-600"><input type="checkbox" checked={showClosed} onChange={e=>setShowClosed(e.target.checked)}/>Hiện đơn hủy / không đến</label><label className="flex items-center gap-2 text-xs font-bold text-stone-600"><input type="checkbox" checked={onlyUnassigned} onChange={e=>setOnlyUnassigned(e.target.checked)}/>Chỉ vé xác nhận chưa đủ phân công</label></div>{manifestNotice&&<p role="status" className="text-xs text-stone-700">{manifestNotice}</p>}
  <label className="flex items-center gap-2 border rounded-xl px-3"><Search size={17} className="text-stone-500 shrink-0"/><input className="w-full min-w-0 min-h-[44px] outline-none text-base" placeholder="Tìm tên, SĐT, mã vé, điểm đón…" value={query} onChange={e=>setQuery(e.target.value)}/></label>
  {!visible.length&&<div className="rounded-xl border border-dashed p-6 text-center space-y-2"><Bus className="mx-auto text-stone-400" size={28}/><p className="font-bold text-stone-700">{daily.rows.length?"Không có vé phù hợp bộ lọc":"Chưa có vé xe trong ngày này"}</p><p className="text-sm text-stone-500">Chọn ngày khác, xem đơn mới hoặc đồng bộ lại dữ liệu.</p></div>}
  {visible.map(g=>{const active=g.rows.filter(activeDailyTicket),assigned=[...new Set(active.map(b=>[b.driverName,b.vehiclePlate].filter(Boolean).join(" · ")||"Chưa phân công"))];const confirmed=active.filter(b=>["confirmed","completed"].includes(normalizeBookingStatus(b.status,b.paymentReported)));const isPast=g.date&&g.time&&Date.parse(g.date+"T"+g.time+":00+07:00")<=now;
  return <article key={g.id} className="rounded-2xl overflow-hidden border border-stone-200 min-w-0"><button type="button" aria-expanded={!collapsed[g.id]} onClick={()=>setCollapsed(p=>({...p,[g.id]:!p[g.id]}))} className="w-full text-left flex flex-wrap items-center gap-3 bg-emerald-50 p-3"><div className="rounded-xl bg-emerald-900 text-white min-w-[82px] px-3 py-2 text-center"><Clock size={13} className="mx-auto"/><b className="text-lg tabular-nums">{g.time||"—"}</b></div><div className="flex-1 min-w-[130px]"><p className="font-black text-sm text-emerald-950 break-words">{service(g.type)} · {g.route}</p><p className="text-xs text-stone-600 mt-1">{fmt(g.date)} · {g.type==="private_charter"?g.rows.length+" đơn bao xe":dispatchTicketLabel(g.rows)+" · "+confirmed.reduce((n,b)=>n+bookedSeats(b),0)+" vé đã xác nhận"}{isPast?" · Đã qua giờ dự kiến":""}</p></div><span className="text-xs font-bold text-emerald-800">{collapsed[g.id]?"Mở ▼":"Thu gọn ▲"}</span></button>
   {!collapsed[g.id]&&<><div className="border-b p-3 text-xs text-stone-600 flex gap-2 items-start"><Car size={15} className="shrink-0"/><span><b>Lái xe / biển số:</b> {assigned.length?assigned.join(" / "):"Không có vé hoạt động"}</span><button type="button" onClick={()=>void copyManifest(g.id)} className="ml-auto min-h-[44px] rounded-lg border px-3 font-bold text-emerald-900">Sao chép danh sách chuyến</button><button type="button" onClick={()=>void exportManifest(g.id)} className="min-h-[44px] rounded-lg border px-3 font-bold text-emerald-900">Xuất ảnh PNG</button></div><div className="divide-y divide-stone-100">{g.rows.map(b=>{const meta=getBookingStatusMeta(b.status,b.paymentReported);const phone=String(b.passengerPhone||"").replace(/[^+\d]/g,"");const dep=money(b.depositAmount??b.actualAmountReceived);return <div key={b.id} className="p-3 sm:p-4 grid gap-3 lg:grid-cols-[minmax(150px,1fr)_minmax(220px,1.6fr)_minmax(135px,.8fr)_auto] items-start min-w-0">
     <div className="min-w-0"><p className="font-black text-base text-stone-900 break-words">{b.passengerName||"Chưa có tên"}</p>{phone&&<a href={"tel:"+phone} className="inline-flex gap-1 items-center min-h-[35px] font-bold text-emerald-800 text-sm"><Phone size={14}/>{b.passengerPhone}</a>}<p className="text-xs text-stone-500 break-all">{b.ticketCode||b.id}</p><p className="text-xs font-bold mt-1">{b.type==="private_charter"?normalizeCharterVehicleLabel(b.charterVehicle)||"Xe riêng":bookedSeats(b)?bookedSeats(b)+" vé ("+bookedSeats(b)+" chỗ)":"Chưa rõ số ghế"}</p></div>
     <div className="text-sm space-y-1 min-w-0"><p className="flex gap-1"><MapPin size={15} className="text-emerald-700 shrink-0 mt-0.5"/><span className="break-words"><b>Đón:</b> {b.pickupPoint||"Chưa có"}</span></p><p className="flex gap-1"><MapPin size={15} className="text-rose-600 shrink-0 mt-0.5"/><span className="break-words"><b>Trả:</b> {b.dropoffPoint||"Chưa có"}</span></p>{b.notes&&<p className="text-xs text-stone-700 break-words">Khách: {b.notes}</p>}{b.operatorNotes&&<p className="rounded-lg bg-amber-50 border border-amber-200 p-2 text-xs break-words">Nhà xe: {b.operatorNotes}</p>}</div>
     <div className="space-y-1 text-sm"><p className="font-bold">{vnd(money(b.totalPrice))}</p><p className="text-xs text-emerald-800">Cọc ghi nhận: {vnd(dep)}</p><p className="text-xs text-amber-900 font-bold">Còn lại theo đơn: {vnd(remainingMoney(b))}</p><span className={"inline-block text-xs font-bold px-2 py-1 rounded-full "+meta.badgeClass}>{meta.shortLabel}</span></div>
     <button type="button" onClick={()=>onOpen(b.id)} className="min-h-[44px] rounded-xl bg-emerald-900 text-white font-bold text-sm px-3">Mở vé / xử lý</button>
    </div>})}</div></>}
  </article>})}
 </section>;
}
