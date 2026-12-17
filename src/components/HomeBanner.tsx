import {bannerInSeason} from "../lib/appearanceTime";
import {resolveExploreBannerTarget} from "../lib/exploreCategories";
import React,{useEffect,useMemo,useRef,useState} from "react";
import {ArrowRight,ChevronLeft,ChevronRight,Pause,Play,Image as ImageIcon} from "lucide-react";
import {useSiteContent} from "../lib/siteContent";
import {publicImage,validBannerTarget} from "../lib/publicMedia";
type Slide={id:string;imageUrl:string;title:string;description:string;target:string;visible:boolean;ctaLabel?:string;advertising?:boolean;startDate?:string;endDate?:string};
export default function HomeBanner({onTarget}:{onTarget:(target:string)=>void}){
 const {content,error,ready}=useSiteContent();
 const slides=useMemo<Slide[]>(()=>{
  const first={id:"main",imageUrl:content.heroImageUrl,title:content.heroTitle,description:content.heroDescription,target:content.heroTarget||"guide",visible:content.heroVisible!==false,ctaLabel:content.heroCtaLabel,advertising:content.heroAdvertising};
  return [first,...(content.heroSlides||[])].filter(s=>bannerInSeason(s)&&publicImage(s.imageUrl)&&typeof s.title==="string"&&s.title.trim()&&validBannerTarget(s.target));
 },[content]);
 const [index,setIndex]=useState(0),[paused,setPaused]=useState(false),[interacting,setInteracting]=useState(false),[reduced,setReduced]=useState(false),[hidden,setHidden]=useState(false),[failed,setFailed]=useState<string[]>([]);
 const start=useRef<{x:number;y:number}|null>(null),swiped=useRef(false);
 useEffect(()=>{const q=window.matchMedia("(prefers-reduced-motion: reduce)");const update=()=>setReduced(q.matches);update();q.addEventListener?.("change",update);return()=>q.removeEventListener?.("change",update)},[]);
 useEffect(()=>{const update=()=>setHidden(document.hidden);update();document.addEventListener("visibilitychange",update);return()=>document.removeEventListener("visibilitychange",update)},[]);
 const available=slides.filter(s=>!failed.includes(s.imageUrl));
 const total=available.length,s=available[index%Math.max(total,1)];
 useEffect(()=>{setIndex(0);setFailed([])},[slides]);
 useEffect(()=>{if(total<2||paused||interacting||reduced||hidden)return;const id=window.setInterval(()=>setIndex(i=>(i+1)%total),5000);return()=>window.clearInterval(id)},[total,paused,interacting,reduced,hidden]);
 const move=(offset:number)=>{setIndex(i=>(i+offset+total)%total)};
 if(!ready&&!error)return <div aria-label="Đang tải banner" className="rounded-[22px] bg-emerald-50 aspect-[16/9] sm:aspect-[16/9] animate-pulse"/>;
 if(!s)return null;
 return <section aria-label="Banner quảng bá" aria-roledescription="carousel" className="overflow-hidden rounded-[22px] bg-white border border-emerald-900/10 shadow-sm" onFocus={e=>{if(e.target.matches(":focus-visible"))setInteracting(true)}} onBlur={()=>setInteracting(false)}>
 {error&&<p className="text-xs px-3 py-2 text-stone-600">Nội dung tạm thời · Đang sử dụng hình ảnh dự phòng.</p>}
 <div className="relative bg-emerald-950">
  <button type="button" aria-label={s.title+" – "+(s.ctaLabel||"Xem chi tiết")} onTouchStart={e=>{start.current={x:e.touches[0].clientX,y:e.touches[0].clientY};swiped.current=false}} onTouchEnd={e=>{const a=start.current;if(!a)return;const b=e.changedTouches[0],dx=b.clientX-a.x,dy=b.clientY-a.y;start.current=null;if(total>1&&Math.abs(dx)>50&&Math.abs(dx)>Math.abs(dy)*1.5){swiped.current=true;move(dx<0?1:-1)}}} onClick={()=>{if(swiped.current){swiped.current=false;return}onTarget(resolveExploreBannerTarget(s.target,s.title))}} className="relative block w-full aspect-[16/9] sm:aspect-[16/9] overflow-hidden touch-pan-y">
   <img key={s.imageUrl} src={publicImage(s.imageUrl)} alt={s.title} width={1280} height={720} className="w-full h-full object-contain" fetchPriority={index===0?"high":"auto"} decoding="async" onError={()=>setFailed(v=>[...v,s.imageUrl])}/>
  </button>
  {s.advertising&&<span className="absolute top-2 left-2 rounded-md px-2 py-1 text-[10px] font-bold bg-black/70 text-white pointer-events-none">Quảng cáo</span>}
  {total>1&&<><button type="button" aria-label="Banner trước" onClick={()=>move(-1)} className="absolute left-1.5 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/90 text-emerald-950 shadow flex items-center justify-center"><ChevronLeft size={20}/></button><button type="button" aria-label="Banner sau" onClick={()=>move(1)} className="absolute right-1.5 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/90 text-emerald-950 shadow flex items-center justify-center"><ChevronRight size={20}/></button><span className="absolute bottom-2 right-2 bg-black/60 text-white text-[10px] rounded-full px-2 py-1 pointer-events-none">{index%total+1}/{total}</span></>}
 </div>
 <div className="px-3.5 py-3 sm:px-5 sm:py-4 flex items-center gap-3">
  <div className="flex-1 min-w-0"><h2 className="text-base sm:text-xl leading-tight font-black text-emerald-950 line-clamp-2">{s.title}</h2>{s.description&&<p className="text-xs sm:text-sm leading-relaxed text-stone-600 line-clamp-2 mt-1">{s.description}</p>}</div>
  <button type="button" onClick={()=>onTarget(resolveExploreBannerTarget(s.target,s.title))} className="shrink-0 flex items-center justify-center gap-1 rounded-xl bg-[#064E3B] text-white font-bold text-xs min-h-[44px] px-3 max-w-[44%]"><span className="line-clamp-2">{s.ctaLabel||"Xem ngay"}</span><ArrowRight size={14} className="shrink-0"/></button>
 </div>
 {total>1&&<div className="flex items-center justify-center gap-1 px-2 pb-2">
  {available.map((slide,i)=><button type="button" key={slide.id} aria-label={"Banner "+(i+1)+": "+slide.title} aria-current={i===index%total?"true":undefined} onClick={()=>{setIndex(i)}} className="w-8 h-7 flex items-center justify-center"><span className={"block rounded-full h-1.5 "+(i===index%total?"w-5 bg-emerald-800":"w-2 bg-stone-300")}/></button>)}
  {!reduced&&<button type="button" aria-label={paused?"Tự động chuyển banner":"Tạm dừng chuyển banner"} onClick={()=>setPaused(v=>!v)} className="ml-1 w-9 h-9 rounded-full text-emerald-900 flex items-center justify-center">{paused?<Play size={14}/>:<Pause size={14}/>}</button>}
 </div>}
 </section>
}
