import React,{useEffect,useMemo,useState} from "react";
import {cachedPublic,loadPublic} from "../lib/publicContentCache";
import {Users,Search,ExternalLink,ArrowLeft,MessageCircle,MapPin} from "lucide-react";
import type {ZaloGroup} from "../types";
import {communityLink} from "../lib/communityLink";

export default function CommunityReview({onHome,onMap}:{onHome:()=>void;onMap:()=>void}){
 const [groups,setGroups]=useState<ZaloGroup[]>([]),[loading,setLoading]=useState(true),[error,setError]=useState(""),[term,setTerm]=useState(""),[topic,setTopic]=useState("all"),[attempt,setAttempt]=useState(0);
 useEffect(()=>{
  let alive=true;setLoading(true);setError("");
  const apply=(rows:ZaloGroup[])=>setGroups(rows.filter(g=>g.isActive===true&&!g.isDeleted&&typeof g.name==="string"&&communityLink(g.zaloUrl)).sort((a,b)=>(a.order||0)-(b.order||0)));
  const cached=cachedPublic("community");if(Array.isArray(cached?.data?.groups)){apply(cached.data.groups);setLoading(false);}
  void loadPublic("community",attempt>0).then(r=>{if(!alive)return;apply(r.data.groups);setLoading(false);}).catch(()=>{if(alive){setLoading(false);if(!cached)setError("Danh sách nhóm tạm thời chưa tải được. Vui lòng thử lại sau.");}});
  return()=>{alive=false};
 },[attempt]);
 const topics=useMemo(()=>[...new Set(groups.map(g=>g.topic).filter(Boolean))], [groups]);
 const normalize=(v:string)=>v.normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/đ/g,"d").toLowerCase();
 const shown=groups.filter(g=>(topic==="all"||g.topic===topic)&&normalize([g.name,g.description,g.topic].filter(Boolean).join(" ")).includes(normalize(term.trim())));
 return <main className="max-w-6xl mx-auto px-3 sm:px-5 pt-3 pb-5 space-y-4">
 <button type="button" onClick={onHome} className="inline-flex items-center gap-2 min-h-[44px] px-3 rounded-xl border border-emerald-200 text-emerald-900 bg-white text-sm font-bold"><ArrowLeft size={17}/>Trang chủ</button>
 <section className="rounded-3xl bg-[#064E3B] text-white p-5 sm:p-8 space-y-3"><div className="flex gap-2 items-center text-emerald-100 text-xs font-bold"><Users size={16}/> CỘNG ĐỒNG DU LỊCH</div><h1 className="font-black text-2xl sm:text-3xl">Review Mộc Châu</h1><p className="text-sm text-emerald-50 max-w-2xl">Kết nối các nhóm cộng đồng, tham khảo kinh nghiệm du lịch, hỏi đáp lịch trình, thời tiết, ăn uống, lưu trú và di chuyển.</p><button type="button" onClick={onMap} className="inline-flex items-center gap-2 rounded-xl bg-white text-emerald-900 min-h-[44px] px-4 text-xs font-bold"><MapPin size={16}/> Khám phá bản đồ du lịch</button></section>
 <div className="space-y-2"><h2 className="text-lg font-black text-emerald-900">Các nhóm cộng đồng của Xe Đi Mộc Châu</h2><label className="relative block"><Search className="absolute left-3 top-3 text-stone-500" size={18}/><input value={term} onChange={e=>setTerm(e.target.value)} placeholder="Tìm tên nhóm hoặc chủ đề..." className="w-full bg-white min-h-[44px] rounded-xl border border-stone-200 pl-10 pr-3 text-sm"/></label>
 <div className="flex gap-2 overflow-x-auto py-1">{["all",...topics].map(t=><button key={t} type="button" onClick={()=>setTopic(t)} className={"min-h-[40px] shrink-0 rounded-full px-4 text-xs font-bold border "+(t===topic?"bg-emerald-900 text-white border-emerald-900":"bg-white text-stone-700 border-stone-200")}>{t==="all"?"Tất cả nhóm":t}</button>)}</div></div>
 {loading?<p className="rounded-2xl p-5 bg-white text-sm text-stone-500">Đang tải nhóm cộng đồng…</p>:error?<div role="alert" className="rounded-2xl p-4 bg-red-50 text-red-800 text-sm">{error}<button type="button" onClick={()=>setAttempt(n=>n+1)} className="block underline mt-2 font-bold">Tải lại</button></div>:!shown.length?<div className="rounded-2xl border bg-white p-6 text-center text-sm text-stone-600"><MessageCircle className="mx-auto mb-2 text-emerald-700" size={28}/>{groups.length?"Không có nhóm phù hợp.":"Các nhóm cộng đồng đang được cập nhật."}</div>:<div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">{shown.map(g=>{const link=communityLink(g.zaloUrl);if(!link)return null;return <article key={g.id} className="rounded-2xl border border-stone-200 bg-white p-4 flex flex-col gap-3 shadow-sm"><div className="flex gap-3 items-start"><span className="w-12 h-12 shrink-0 rounded-2xl bg-emerald-50 flex items-center justify-center text-2xl">{g.iconEmoji||"💬"}</span><div className="min-w-0"><p className="text-xs font-bold text-emerald-700">{link.platform} · {g.topic||"Cộng đồng"}</p><h3 className="font-black text-stone-900 text-base break-words">{g.name}</h3></div></div><p className="text-sm text-stone-600 leading-relaxed flex-1 whitespace-pre-line">{g.description}</p><a href={link.href} target="_blank" rel="noopener noreferrer" className="flex items-center justify-center gap-2 rounded-xl min-h-[44px] bg-[#064E3B] text-white text-sm font-bold">Tham gia nhóm {link.platform}<ExternalLink size={15}/></a></article>;})}</div>}
 <p className="text-xs text-stone-500">Các nhóm được quản lý bởi nhà xe. Thông tin do thành viên chia sẻ cần được kiểm chứng trước chuyến đi.</p>
 </main>;
}
