import React, { useState } from "react";
import type { Booking } from "../../types";
import { adminSetCharterQuoteApi,adminIssueCharterApi,adminManageCharterApi,adminAdjustConfirmedDepositApi,adminConfirmPaymentApi,type CharterEditFields } from "../../lib/bookingApi";
import {normalizeBookingStatus} from "../../lib/bookingStatus";
import { RefreshCw, Send, MapPin, Phone } from "lucide-react";

export default function PrivateCharterQuotesManagement({ bookings, onRefresh,targetId }: { bookings: Booking[]; onRefresh: () => Promise<void> | void;targetId?:string }) {
  const [focus,setFocus]=useState(targetId||"");React.useEffect(()=>setFocus(targetId||""),[targetId]);
  const [scope,setScope]=useState("active"),[search,setSearch]=useState(""),[editing,setEditing]=useState<Booking|null>(null);
  const [overrides,setOverrides]=useState<Record<string,Booking>>({});
  React.useEffect(()=>{setOverrides(prev=>{const next={...prev};let changed=false;for(const b of bookings){const x=next[b.id];if(x&&x.charterQuoteStatus===b.charterQuoteStatus&&x.charterQuoteSentAt===b.charterQuoteSentAt&&x.charterArchivedAt===b.charterArchivedAt&&x.status===b.status&&x.statusHistory?.at(-1)?.at===b.statusHistory?.at(-1)?.at){delete next[b.id];changed=true}}return changed?next:prev})},[bookings]);
  const closed=(b:Booking)=>["cancelled","completed","no_show"].includes(normalizeBookingStatus(b.status,b.paymentReported));
  const all=bookings.filter(b=>b.type==="private_charter").map(b=>overrides[b.id]||b).map(b=>!b.ticketCode&&!b.charterQuoteStatus?{...b,charterQuoteStatus:(closed(b)?"declined":"pending_quote") as Booking["charterQuoteStatus"]}:b);
  const editable=(b:Booking)=>!b.ticketCode&&!closed(b)&&!b.charterArchivedAt;
  const inScope=(b:Booking)=>{
    if(focus)return b.id===focus;
    if(scope==="all")return true;
    if(scope==="trash")return !!b.charterArchivedAt;
    if(b.charterArchivedAt)return false;
    if(scope==="issued")return Boolean(b.ticketCode)&&!closed(b);
    if(scope==="closed")return closed(b);
    if(scope==="active")return !closed(b)&&!b.ticketCode;
    return !closed(b)&&!b.ticketCode&&b.charterQuoteStatus===scope;
  };
  const requests=all.filter(b=>inScope(b)&&[b.charterRequestCode,b.ticketCode,b.passengerName,b.passengerPhone].join(" ").toLowerCase().includes(search.toLowerCase().trim())).sort((a,b)=>(b.bookingDate||"").localeCompare(a.bookingDate||""));
  const [amounts,setAmounts] = useState<Record<string,string>>({});
  const [messages,setMessages] = useState<Record<string,string>>({});
  const [depositEditing,setDepositEditing]=useState("");
  const [depositDrafts,setDepositDrafts]=useState<Record<string,string>>({});
  const [depositNotes,setDepositNotes]=useState<Record<string,string>>({});
  const [confirming,setConfirming]=useState("");
  const [confirmAmounts,setConfirmAmounts]=useState<Record<string,string>>({});
  const [confirmCodes,setConfirmCodes]=useState<Record<string,string>>({});
  const [confirmNotes,setConfirmNotes]=useState<Record<string,string>>({});
  const [saving,setSaving] = useState("");
  const [notice,setNotice] = useState("");
  const pending = all.filter(b => editable(b)&&b.charterQuoteStatus === "pending_quote").length;
  const awaitingIssue=all.filter(b=>editable(b)&&b.charterQuoteStatus==="customer_accepted").length;
  const issue=async(b:Booking)=>{if(saving||!window.confirm("Xác nhận phát hành vé với giá "+Number(b.charterQuoteAmount).toLocaleString("vi-VN")+"đ?"))return;setSaving(b.id);setNotice("");try{const r=await adminIssueCharterApi(b.id);setOverrides(p=>({...p,[b.id]:r.booking}));setNotice("Đã phát hành vé "+r.booking.ticketCode+". Khách có thể xem vé và thanh toán cọc.");await onRefresh()}catch(e:any){setNotice(e.message)}finally{setSaving("")}};
  const saveDeposit = async (b:Booking) => {
    const amount=Number(String(depositDrafts[b.id]??b.depositAmount??b.actualAmountReceived??0).replace(/[^0-9]/g,""));
    const note=(depositNotes[b.id]||"").trim();
    if(!Number.isFinite(amount)||amount<0||amount>Number(b.totalPrice||0)){setNotice("Tiền cọc phải từ 0 đến không vượt tổng giá vé.");return;}
    if(!note){setNotice("Vui lòng ghi rõ lý do điều chỉnh cọc.");return;}
    setSaving(b.id);setNotice("");
    try{const r=await adminAdjustConfirmedDepositApi({bookingId:b.id,depositAmount:amount,notes:note});setOverrides(p=>({...p,[b.id]:r.booking}));setDepositEditing("");await onRefresh();setNotice("Đã cập nhật tiền cọc và ghi sổ điều chỉnh cho vé "+(b.ticketCode||b.id)+".");}
    catch(e:any){setNotice(e?.message||"Không điều chỉnh được tiền cọc.");}finally{setSaving("");}
  };
  const confirmDeposit = async (b:Booking) => {
    const amount=Number(String(confirmAmounts[b.id]??b.requiredDepositAmount??"").replace(/[^0-9]/g,""));
    const code=(confirmCodes[b.id]||"").trim();
    if(!Number.isFinite(amount)||amount<=0){setNotice("Nhập số tiền thực nhận hợp lệ.");return;}
    if(!code){setNotice("Nhập mã giao dịch ngân hàng trước khi xác nhận cọc.");return;}
    setSaving(b.id);setNotice("");
    try{const r=await adminConfirmPaymentApi({bookingIds:[b.id],transactionCode:code,actualAmountReceived:amount,operatorNotes:confirmNotes[b.id]||""});setOverrides(p=>({...p,[b.id]:(r.bookings||[]).find(x=>x.id===b.id)||b}));setConfirming("");await onRefresh();setNotice("Đã xác nhận tiền cọc cho vé "+(b.ticketCode||b.id)+".");}
    catch(e:any){setNotice(e?.message||"Không xác nhận được tiền cọc.");}finally{setSaving("");}
  };
  const saveQuote = async (b: Booking) => {
    const amount = Number(String(amounts[b.id] ?? b.charterQuoteAmount ?? "").replace(/[^0-9]/g,""));
    if (!Number.isFinite(amount) || amount <= 0) { setNotice("Vui lòng nhập giá báo hợp lệ."); return; }
    setSaving(b.id); setNotice("");
    try { const r=await adminSetCharterQuoteApi({ bookingId:b.id, quoteAmount:amount, quoteMessage:messages[b.id] ?? b.charterQuoteMessage ?? "" }); setOverrides(p=>({...p,[b.id]:r.booking}));await onRefresh(); setNotice("Đã lưu báo giá. Khách có thể tra cứu bằng mã yêu cầu và số điện thoại để xác nhận."); }
    catch(e:any) { setNotice(e?.message || "Không lưu được báo giá."); } finally { setSaving(""); }
  };
  const manage=async(b:Booking,action:"edit"|"cancel"|"archive"|"restore",patch?:Partial<CharterEditFields>,expected?:CharterEditFields)=>{
    if(saving)return;
    const confirmMessage=action==="edit"?(b.ticketCode?"Lưu chỉnh sửa thông tin vé? Mã vé, giá và lịch sử cọc được giữ nguyên.":"Lưu sửa đổi? Báo giá cũ hết hiệu lực và phải báo giá lại."):action==="restore"?"Khôi phục vào danh sách, giữ nguyên trạng thái?":action==="cancel"?"Hủy yêu cầu chưa phát hành vé?":b.ticketCode?"Chuyển vé đã phát hành vào Thùng rác quản trị? Vé của khách, mã vé, trạng thái và lịch sử cọc vẫn được giữ nguyên.":closed(b)?"Chuyển yêu cầu vào thùng rác? Dữ liệu gốc giữ nguyên.":"Hủy yêu cầu chưa phát hành vé và chuyển vào thùng rác?";
    if(!window.confirm(confirmMessage))return;
    setSaving(b.id);setNotice("");try{const r=await adminManageCharterApi({bookingId:b.id,action,patch,expected});setOverrides(p=>({...p,[b.id]:r.booking}));setEditing(null);setAmounts(p=>{const n={...p};delete n[b.id];return n});setMessages(p=>{const n={...p};delete n[b.id];return n});setNotice(action==="edit"?(b.ticketCode?"Đã lưu thông tin vé; giữ nguyên mã vé, giá và lịch sử cọc.":"Đã sửa yêu cầu. Hãy gửi báo giá mới."):action==="restore"?"Đã khôi phục.":action==="cancel"?"Đã hủy yêu cầu.":"Đã chuyển vào thùng rác.");await onRefresh()}catch(e:any){setNotice(e.message||"Không cập nhật được yêu cầu.")}finally{setSaving("")}
  };
  return <section className="bg-white border border-stone-200 rounded-2xl p-4 sm:p-6 space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-2"><div><h2 className="text-lg font-black text-[#1b4332]">Báo giá Bao xe riêng</h2><p className="text-xs text-stone-500">Khách gửi lịch trình → Admin báo giá → Khách đồng ý → Admin xác nhận phát hành vé</p></div><div className="rounded-xl bg-amber-50 border border-amber-200 px-3 py-2 text-xs font-black text-amber-900">{pending} chờ báo giá · {awaitingIssue} chờ phát hành vé · {all.length} tổng yêu cầu</div></div>
    <input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Tìm mã yêu cầu, tên, SĐT..." className="w-full min-h-[44px] rounded-xl border p-3 text-sm"/>
    <div className="flex flex-wrap gap-2">{[["active","Đang xử lý"],["pending_quote","Chờ báo giá"],["quoted","Chờ khách"],["customer_accepted","Chờ phát hành"],["issued","Đã phát hành"],["closed","Lịch sử"],["trash","Thùng rác"],["all","Tất cả"]].map(([id,title])=><button type="button" key={id} onClick={()=>{setScope(id);setFocus("")}} className={"min-h-[40px] px-3 rounded-xl border text-xs font-bold "+(scope===id?"bg-emerald-900 text-white":"bg-white")}>{title}</button>)}<button type="button" onClick={()=>void onRefresh()} className="min-h-[40px] px-3 rounded-xl border text-xs font-bold">Làm mới</button></div>
    {focus&&<button type="button" onClick={()=>setFocus("")} className="text-xs underline">Xem toàn bộ yêu cầu báo giá</button>}
    {notice && <p role="status" className="rounded-xl bg-emerald-50 text-emerald-900 p-3 text-xs font-bold">{notice}</p>}
    <div className="grid grid-cols-1 xl:grid-cols-2 gap-3">
      {requests.map(b => <article key={b.id} className="rounded-2xl border border-stone-200 p-4 space-y-3">
        <div className="flex items-start justify-between gap-2"><div><strong className="text-sm">{(b.charterVehicle || "Bao xe riêng").replace(/Limousine VIP 11 chỗ/i,"Limousine VIP 9–11 chỗ")}</strong><p className="text-[11px] text-stone-500">Mã yêu cầu: {b.charterRequestCode || b.id} · {b.travelDate} {b.departureTime}</p></div><span className="rounded-lg bg-amber-50 text-amber-900 px-2 py-1 text-[10px] font-bold">{b.charterArchivedAt?"Đã lưu trữ":closed(b)?"Đã kết thúc":b.ticketCode||b.charterQuoteStatus==="accepted"?"Đã phát hành vé":b.charterQuoteStatus === "quoted" ? "Đã báo giá" : b.charterQuoteStatus==="customer_accepted" ? "Khách đồng ý · Chờ Admin" : b.charterQuoteStatus==="declined" ? "Khách đã từ chối" : "Chờ báo giá"}</span></div>
        <p className="text-sm font-bold">{b.passengerName}</p><a className="inline-flex items-center gap-2 text-sm text-emerald-800 font-semibold" href={"tel:" + b.passengerPhone}><Phone className="w-4 h-4"/>{b.passengerPhone}</a>
        <p className="text-xs text-stone-700"><MapPin className="w-3.5 h-3.5 inline"/> Đón: {b.pickupPoint}</p><p className="text-xs text-stone-700"><MapPin className="w-3.5 h-3.5 inline"/> Trả: {b.dropoffPoint}</p>
        {b.notes && <p className="text-xs text-stone-500">Ghi chú: {b.notes}</p>}
        {editable(b)&&b.charterQuoteStatus === "quoted" && <a href={"https://zalo.me/" + b.passengerPhone.replace(/[^0-9]/g,"")} target="_blank" rel="noreferrer" className="inline-flex items-center justify-center w-full rounded-xl border border-sky-200 bg-sky-50 text-sky-900 p-2.5 text-xs font-bold">Mở Zalo để gửi mã yêu cầu và báo giá cho khách</a>}
        {!b.ticketCode&&editable(b)&&["pending_quote","quoted"].includes(String(b.charterQuoteStatus)) ? <div className="space-y-2 border-t pt-3">
          <label className="block text-xs font-bold text-stone-600">Giá báo cho khách (VNĐ)</label>
          <input inputMode="numeric" value={amounts[b.id] ?? (b.charterQuoteAmount ? String(b.charterQuoteAmount) : "")} onChange={e=>setAmounts(p=>({...p,[b.id]:e.target.value.replace(/[^0-9]/g,"")}))} placeholder="Ví dụ: 2500000" className="w-full border rounded-xl p-3 text-sm font-bold"/>
          <textarea value={messages[b.id] ?? b.charterQuoteMessage ?? ""} onChange={e=>setMessages(p=>({...p,[b.id]:e.target.value}))} placeholder="Ghi chú báo giá, điều kiện, phí phát sinh (nếu có)..." className="w-full border rounded-xl p-3 text-sm min-h-20"/>
          <button disabled={!!saving} onClick={()=>void saveQuote(b)} className="w-full flex items-center justify-center gap-2 rounded-xl bg-[#1b4332] text-white p-3 text-sm font-black disabled:opacity-50">{saving===b.id ? <RefreshCw className="w-4 h-4 animate-spin"/> : <Send className="w-4 h-4"/>}{b.charterQuoteStatus === "quoted" ? "Cập nhật báo giá" : "Gửi báo giá cho khách"}</button>
        </div> : closed(b)||b.charterArchivedAt?<p className="rounded-xl bg-stone-100 p-3 text-xs">Yêu cầu đã kết thúc hoặc lưu trữ. Không còn chờ thanh toán.</p>:<div className="rounded-xl bg-emerald-50 p-3 space-y-2 text-sm"><strong>Giá khách đồng ý: {Number(b.charterQuoteAmount || b.totalPrice).toLocaleString("vi-VN")}đ</strong>{b.charterQuoteStatus==="customer_accepted"&&!b.ticketCode?<button type="button" disabled={!!saving} onClick={()=>void issue(b)} className="w-full min-h-[44px] bg-emerald-900 text-white rounded-xl font-black text-xs">Xác nhận & phát hành vé</button>:<p className="text-xs">Mã vé: {b.ticketCode||"Chưa có"} · {normalizeBookingStatus(b.status,b.paymentReported)==="confirmed"?"Đã xác nhận cọc · "+Number(b.depositAmount??b.actualAmountReceived??0).toLocaleString("vi-VN")+"đ":"Chưa xác nhận cọc"}</p>}</div>}
        {b.ticketCode&&!closed(b)&&!b.charterArchivedAt&&<div className="rounded-xl border border-emerald-200 bg-white p-3 space-y-2">
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={!!saving} onClick={()=>setEditing(b)} className="min-h-[42px] px-3 rounded-xl border text-xs font-bold">Chỉnh sửa thông tin vé</button>
            {normalizeBookingStatus(b.status,b.paymentReported)==="confirmed"?<button type="button" disabled={!!saving} onClick={()=>{setDepositDrafts(p=>({...p,[b.id]:String(b.depositAmount??b.actualAmountReceived??0)}));setDepositEditing(depositEditing===b.id?"":b.id)}} className="min-h-[42px] px-3 rounded-xl border border-amber-300 text-amber-900 text-xs font-bold">Điều chỉnh tiền cọc</button>:<button type="button" disabled={!!saving} onClick={()=>{setConfirmAmounts(p=>({...p,[b.id]:String(b.requiredDepositAmount||"")}));setConfirming(confirming===b.id?"":b.id)}} className="min-h-[42px] px-3 rounded-xl bg-emerald-900 text-white text-xs font-bold">Xác nhận đã nhận cọc</button>}
          </div>
          {depositEditing===b.id&&<div className="space-y-2 border-t pt-2"><label className="block text-xs font-bold">Số tiền cọc đúng (VNĐ)<input inputMode="numeric" value={depositDrafts[b.id]??""} onChange={e=>setDepositDrafts(p=>({...p,[b.id]:e.target.value.replace(/[^0-9]/g,"")}))} className="mt-1 w-full border rounded-xl p-2.5"/></label><textarea value={depositNotes[b.id]||""} onChange={e=>setDepositNotes(p=>({...p,[b.id]:e.target.value}))} placeholder="Lý do điều chỉnh (bắt buộc)..." className="w-full border rounded-xl p-2.5 text-xs"/><div className="flex gap-2"><button type="button" onClick={()=>setDepositEditing("")} className="border rounded-xl px-3 py-2 text-xs">Đóng</button><button type="button" disabled={!!saving} onClick={()=>void saveDeposit(b)} className="bg-emerald-900 text-white rounded-xl px-3 py-2 text-xs font-bold">Lưu điều chỉnh cọc</button></div></div>}
          {confirming===b.id&&<div className="space-y-2 border-t pt-2"><label className="block text-xs font-bold">Số tiền thực nhận (VNĐ)<input inputMode="numeric" value={confirmAmounts[b.id]??""} onChange={e=>setConfirmAmounts(p=>({...p,[b.id]:e.target.value.replace(/[^0-9]/g,"")}))} className="mt-1 w-full border rounded-xl p-2.5"/></label><label className="block text-xs font-bold">Mã giao dịch ngân hàng<input value={confirmCodes[b.id]||""} onChange={e=>setConfirmCodes(p=>({...p,[b.id]:e.target.value}))} className="mt-1 w-full border rounded-xl p-2.5"/></label><textarea value={confirmNotes[b.id]||""} onChange={e=>setConfirmNotes(p=>({...p,[b.id]:e.target.value}))} placeholder="Ghi chú đối soát..." className="w-full border rounded-xl p-2.5 text-xs"/><div className="flex gap-2"><button type="button" onClick={()=>setConfirming("")} className="border rounded-xl px-3 py-2 text-xs">Đóng</button><button type="button" disabled={!!saving} onClick={()=>void confirmDeposit(b)} className="bg-emerald-900 text-white rounded-xl px-3 py-2 text-xs font-bold">Xác nhận cọc</button></div></div>}
        </div>}
        <div className="flex flex-wrap gap-2 border-t pt-3">{!b.ticketCode&&editable(b)&&<><button type="button" disabled={!!saving} onClick={()=>setEditing(b)} className="min-h-[44px] px-3 border rounded-xl text-xs font-bold">Chỉnh sửa yêu cầu</button><button type="button" disabled={!!saving} onClick={()=>void manage(b,"cancel")} className="min-h-[44px] px-3 border rounded-xl text-xs text-red-700 font-bold">Hủy yêu cầu</button></>}{b.charterArchivedAt?<button type="button" disabled={!!saving} onClick={()=>void manage(b,"restore")} className="min-h-[44px] px-3 border rounded-xl text-xs font-bold">Khôi phục</button>:(editable(b)||closed(b)||Boolean(b.ticketCode))&&<button type="button" disabled={!!saving} onClick={()=>void manage(b,"archive")} className="min-h-[44px] px-3 border border-red-200 rounded-xl text-xs text-red-700 font-bold">{b.ticketCode?"Xóa vé":"Xóa khỏi danh sách"}</button>}</div>
        {editing?.id===b.id&&<QuoteRequestEditor key={b.id} booking={editing} issued={!!b.ticketCode} busy={!!saving} onClose={()=>setEditing(null)} onSave={(patch,expected)=>void manage(b,"edit",patch,expected)}/>}
      </article>)}
    </div>
    {requests.length===0 && <p className="text-center text-sm text-stone-500 py-10">Chưa có yêu cầu báo giá bao xe riêng.</p>}
  </section>;
}
function QuoteRequestEditor({booking,issued=false,busy,onClose,onSave}:{booking:Booking;issued?:boolean;busy:boolean;onClose:()=>void;onSave:(patch:Partial<CharterEditFields>,expected:CharterEditFields)=>void}){
 const read=()=>({passengerName:booking.passengerName||"",pickupPoint:booking.pickupPoint||"",dropoffPoint:booking.dropoffPoint||"",travelDate:booking.travelDate||"",departureTime:booking.departureTime||"",charterVehicle:booking.charterVehicle||"",notes:booking.notes||""});
 const [original]=useState(read),[draft,setDraft]=useState(read);
 const fields=[["passengerName","Tên khách",120],["pickupPoint","Điểm đón",500],["dropoffPoint","Điểm trả",500],["travelDate","Ngày đi",10],["departureTime","Giờ đi",5],["charterVehicle","Loại xe",80],["notes","Ghi chú",2000]] as const;
 const vehicles=["Xe 4 chỗ riêng","Xe 7 chỗ riêng","Limousine VIP 9–11 chỗ","Xe 16 chỗ riêng"];
 return <form onSubmit={e=>{e.preventDefault();const patch:Partial<CharterEditFields>={};for(const [k] of fields)if(draft[k]!==original[k])patch[k]=draft[k];if(!Object.keys(patch).length){onClose();return}onSave(patch,original)}} className="rounded-xl border bg-stone-50 p-3 space-y-3"><h3 className="font-black text-sm">{issued?"Chỉnh sửa vé":"Sửa thông tin yêu cầu"}</h3>{fields.map(([k,label,max])=><label key={k} className="block text-xs font-bold">{label}{k==="charterVehicle"?<select value={draft[k]} onChange={e=>setDraft(p=>({...p,[k]:e.target.value}))} className="block w-full min-h-[44px] border rounded-xl p-2 mt-1">{!vehicles.includes(draft[k])&&<option value={draft[k]}>{draft[k]||"Chọn xe"}</option>}{vehicles.map(v=><option key={v}>{v}</option>)}</select>:k==="notes"?<textarea value={draft[k]} maxLength={max} onChange={e=>setDraft(p=>({...p,[k]:e.target.value}))} className="block w-full border rounded-xl p-2 mt-1"/>:<input required type={k==="travelDate"?"date":k==="departureTime"?"time":"text"} value={draft[k]} maxLength={max} onChange={e=>setDraft(p=>({...p,[k]:e.target.value}))} className="block w-full min-h-[44px] border rounded-xl p-2 mt-1"/>}</label>)}<p className="text-xs text-amber-900">{issued?"Vé đã phát hành: có thể chỉnh sửa thông tin chuyến và loại xe. Mã vé, giá và lịch sử cọc được giữ nguyên.":"Giữ nguyên SĐT tra cứu. Thay đổi sẽ vô hiệu báo giá cũ và cần gửi giá mới."}</p><div className="grid grid-cols-2 gap-2"><button type="button" disabled={busy} onClick={onClose} className="min-h-[44px] rounded-xl border font-bold text-xs">Đóng</button><button disabled={busy} type="submit" className="min-h-[44px] rounded-xl bg-emerald-900 text-white font-bold text-xs">Lưu sửa đổi</button></div></form>
}
