import React,{useEffect,useState} from "react";
import {ALL_ADMIN_MODULES} from "./AdminNavStructure";
import {ADMIN_RECENT_KEY,recentAdminModules,matchesAdminModule} from "../../lib/adminWorkspace";
import {Search,ChevronRight} from "lucide-react";
const allowed=ALL_ADMIN_MODULES.map(m=>m.id);
const defaults=["limousine_bookings","limousine_seatlock","service_orders","articles_guide","travel_map","growth_analytics"];
export default function AdminQuickAccess({active,onSelect}:{active:string;onSelect:(id:string)=>void}){
 const [recent,setRecent]=useState<string[]>(()=>{try{return recentAdminModules(JSON.parse(localStorage.getItem(ADMIN_RECENT_KEY)||"[]"),allowed)}catch{return []}});
 const [query,setQuery]=useState("");
 useEffect(()=>{setRecent(old=>recentAdminModules(old,allowed,active));},[active]);
 useEffect(()=>{try{localStorage.setItem(ADMIN_RECENT_KEY,JSON.stringify(recent))}catch{}},[recent]);
 const rows=query.trim()?ALL_ADMIN_MODULES.filter(m=>matchesAdminModule(m,query)).slice(0,8):recentAdminModules([...recent,...defaults],allowed).map(id=>ALL_ADMIN_MODULES.find(m=>m.id===id)!).filter(Boolean);
 return <section className="rounded-2xl border border-emerald-100 bg-white p-3 sm:p-4 space-y-3" aria-label="Truy cập nhanh quản trị">
 <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-black text-sm text-emerald-900">Truy cập nhanh</h3><span className="text-xs text-stone-500">{query.trim()?"Kết quả tìm kiếm":"Gần đây & thường dùng"}</span></div>
 <label className="flex items-center gap-2 border border-stone-200 rounded-xl px-3"><Search size={17} className="text-emerald-800 shrink-0"/><input aria-label="Tìm chức năng quản trị" type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Tìm vé, khóa ghế, bài viết, SEO…" className="min-h-[44px] w-full min-w-0 bg-transparent text-sm outline-none"/></label>
 <button type="button" onClick={()=>{onSelect("articles_guide");setQuery("")}} className="w-full flex items-center justify-between min-h-[48px] rounded-xl border border-emerald-200 bg-emerald-50 px-3 text-left text-sm font-bold text-emerald-950">Quản lý bài viết · Nhập bản nháp <ChevronRight size={17}/></button>
 <div className="grid grid-cols-2 lg:grid-cols-3 gap-2">{rows.map(m=><button type="button" key={m.id} aria-current={active===m.id?"page":undefined} onClick={()=>{onSelect(m.id);setQuery("")}} className={"min-h-[48px] rounded-xl border px-3 py-2 text-left text-xs font-bold flex items-center gap-2 "+(active===m.id?"bg-emerald-900 text-white border-emerald-900":"bg-stone-50 text-emerald-900 border-stone-200 hover:bg-emerald-50")}><span className="flex-1 break-words">{m.shortName}</span><ChevronRight size={14} className="shrink-0"/></button>)}</div>
 {!rows.length&&<p className="text-xs text-stone-600" role="status">Không tìm thấy chức năng phù hợp.</p>}
 </section>;
}
