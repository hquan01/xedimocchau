import React,{useEffect,useRef,useState} from "react";
import {getEcosystemArchiveStatusApi,writeEcosystemArchiveApi} from "../../lib/bookingApi";
import {ECOSYSTEM_KINDS,validEcosystemRows} from "../../lib/ecosystemArchive";
const names:Record<string,string>={restaurants:"Nhà hàng",accommodations:"Lưu trú",partners:"Đối tác (riêng tư)",flower_seasons:"Mùa hoa",tour_combos:"Combo du lịch",ai_faqs:"Tri thức FAQ"};
export default function EcosystemDataStudio(){
 const [status,setStatus]=useState<{kind:string;exists:boolean;count:number}[]>([]),[busy,setBusy]=useState(false),[notice,setNotice]=useState(""),[file,setFile]=useState<File|null>(null);
 const picker=useRef<HTMLInputElement>(null);
 const refresh=async()=>{try{setStatus((await getEcosystemArchiveStatusApi()).status)}catch(e){setNotice((e as Error).message)}};
 useEffect(()=>{void refresh()},[]);
 const restore=async()=>{if(!file||busy)return;setBusy(true);setNotice("");try{
 if(file.size>4000000)throw Error("Tệp quá lớn.");
 const b=JSON.parse(await file.text());
 if(b.version!==1||!b.collections||ECOSYSTEM_KINDS.some(k=>!validEcosystemRows(k,b.collections[k])||!b.collections[k].length))throw Error("Tệp khôi phục hệ sinh thái không hợp lệ.");
 if(!confirm("Khôi phục các kho riêng còn thiếu? Không ghi đè kho đã tồn tại và không tự công bố dữ liệu."))return;
 const messages:string[]=[];
 for(const k of ECOSYSTEM_KINDS){setNotice("Đang xử lý "+names[k]+"…");const r=await writeEcosystemArchiveApi(k,b.collections[k],"restore");messages.push(names[k]+": "+r.count+" ("+(r.status==="existing"?"giữ nguyên":"đã lưu")+")");}
 setNotice(messages.join(" • "));await refresh();
 }catch(e){setNotice((e as Error).message+" — Có thể thử lại; kho đã có không bị ghi đè.");await refresh();}finally{setBusy(false)}};
 return <section className="rounded-2xl bg-white border p-4 space-y-4"><h2 className="font-black text-lg text-emerald-900">Kho dữ liệu du lịch 3.0</h2><p className="text-sm text-stone-600">Khôi phục 6 nhóm dữ liệu từ bản sao lưu gốc vào kho mã hóa riêng. Chỉ chủ sở hữu được truy cập; không tự công bố nội dung hoặc tài khoản đối tác. Nhà hàng, đối tác, mùa hoa và FAQ chỉnh sửa qua kho này sau khi khôi phục. Lưu trú và combo có thể sửa thông tin cơ bản trong kho riêng; không tự công bố và không thay đổi quy trình đặt dịch vụ.</p>
 <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">{ECOSYSTEM_KINDS.map(k=>{const s=status.find(x=>x.kind===k);return <div key={k} className="rounded-xl border p-3"><b className="text-sm">{names[k]}</b><p className="text-xs text-stone-600">{!s?"Chưa kiểm tra":s.exists?s.count+" bản ghi đã lưu":"Chưa khôi phục"}</p></div>})}</div>
 <div onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();if(!busy)setFile(e.dataTransfer.files[0]||null)}} className="rounded-xl border-2 border-dashed border-emerald-400 p-4 space-y-2"><input ref={picker} type="file" accept=".json,application/json" className="sr-only" disabled={busy} onChange={e=>setFile(e.target.files?.[0]||null)}/><button type="button" disabled={busy} onClick={()=>{try{if(typeof picker.current?.showPicker==="function"){picker.current.showPicker();return;}}catch{}picker.current?.click()}} className="min-h-[48px] px-4 rounded-xl bg-emerald-800 text-white font-bold text-sm">Chọn tệp khôi phục hệ sinh thái</button><p className="text-xs break-all">{file?file.name:"Hoặc kéo thả tệp JSON vào đây."}</p><button type="button" disabled={!file||busy} onClick={()=>void restore()} className="min-h-[44px] px-4 rounded-xl border font-bold disabled:opacity-50">Kiểm tra và khôi phục</button></div>
 <button type="button" disabled={busy} onClick={()=>void refresh()} className="underline min-h-[44px] text-sm">Kiểm tra trạng thái</button>{notice&&<p role="status" className="text-sm break-words">{notice}</p>}</section>
}
