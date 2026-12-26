import React,{useState} from "react";
import {ArrowUpRight,Utensils,Mountain,House,Car,Package,ShoppingBag,BookOpen,ShieldCheck} from "lucide-react";
import {EXPLORE_CATEGORIES,normalizeExploreBanners,type ExploreBanner,type ExploreId} from "../lib/exploreCategories";
import {publicImage} from "../lib/publicMedia";
const icons={food:Utensils,play:Mountain,stay:House,transport:Car,combo:Package,shopping:ShoppingBag,guide:BookOpen,trust:ShieldCheck};
const accents:Record<ExploreId,string>={food:"bg-orange-50 text-orange-800",play:"bg-emerald-50 text-emerald-800",stay:"bg-amber-50 text-amber-800",transport:"bg-sky-50 text-sky-800",combo:"bg-violet-50 text-violet-800",shopping:"bg-amber-50 text-amber-800",guide:"bg-lime-50 text-lime-800",trust:"bg-teal-50 text-teal-800"};
const oldBanners=new Set(["/mocchau-tea-v5.jpg","/mocchau-stay-v5.jpg","/mocchau-flower-v5.jpg"]);
export default function ExploreBannerGrid({banners,onSelect,active}:{banners?:ExploreBanner[];onSelect:(id:ExploreId)=>void;active:string}){
 const [failed,setFailed]=useState<string[]>([]);
 const rows=normalizeExploreBanners(banners).filter(b=>b.visible);
 return <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3" aria-label="Khám phá theo nhu cầu">{rows.map(b=>{
  const item=EXPLORE_CATEGORIES.find(x=>x.id===b.id)!,Icon=icons[b.id],src=publicImage(b.image),image=src&&!oldBanners.has(b.image)&&!failed.includes(src)?src:"";
  return <button type="button" key={b.id} aria-pressed={active===b.id} onClick={()=>onSelect(b.id)} className={"relative min-w-0 text-left min-h-[124px] sm:min-h-[142px] rounded-2xl border bg-white p-3 sm:p-4 flex flex-col gap-2 transition-colors focus-visible:ring-2 focus-visible:ring-emerald-800 "+(active===b.id?"ring-2 ring-emerald-700 border-emerald-700 bg-emerald-50/40":"border-emerald-100 hover:border-emerald-400")}>
  <span className="flex items-center justify-between gap-2"><span className={"rounded-xl w-10 h-10 grid place-items-center "+accents[b.id]}><Icon size={23} aria-hidden="true"/></span>{image?<img src={image} alt="" loading="lazy" decoding="async" className="w-14 h-10 rounded-lg object-cover" onError={()=>setFailed(v=>[...v,src])}/>:<ArrowUpRight size={16} className="text-stone-400" aria-hidden="true"/>}</span>
  <span className="font-black text-sm sm:text-lg text-emerald-950 leading-snug">{item.title}</span><span className="text-[11px] sm:text-xs text-stone-600 leading-snug">{item.description}</span></button>
 })}</div>;
}
