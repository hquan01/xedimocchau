import ExploreDetailFields from "./ExploreDetailFields";
import React,{useState,useRef} from "react";
import {getCmsRestoreStatusApi,restoreCmsBackupApi,uploadCmsImageApi} from "../../lib/bookingApi";
import {useManagedContent} from "../../lib/managedContent";
import {INITIAL_ARTICLES} from "../../data/articles";
import {NEW_TRAVEL_GUIDES} from "../../data/travelGuides";
import {INITIAL_DESTINATIONS} from "../../data/destinations";
import {INITIAL_ECOSYSTEM,type ExploreItem} from "../../data/ecosystem";
import type {GuideArticle,Destination} from "../../types";
import ArticleManagement from "./ArticleManagement";
import DestinationManagement from "./DestinationManagement";
const GUIDE_DEFAULTS=[...INITIAL_ARTICLES,...NEW_TRAVEL_GUIDES];
const cats=["Dịch vụ Mộc Châu","Homestay & Khách sạn","Combo trọn gói","Nhà hàng đặc sản","Điểm check-in","Mua sắm","Ăn uống","Lưu trú","Di chuyển","Trải nghiệm"];
function ExploreEditor(){
 const {items,error,ready,save,load}=useManagedContent<ExploreItem>("explore",INITIAL_ECOSYSTEM,true);
 const [draft,setDraft]=useState<ExploreItem|null>(null),[busy,setBusy]=useState(false),[notice,setNotice]=useState("");
 const persist=async(next:ExploreItem[])=>{setBusy(true);setNotice("");try{await save(next);setDraft(null);setNotice("Đã lưu trên máy chủ.")}catch(e){setNotice((e as Error).message)}finally{setBusy(false)}};
 return <section className="space-y-3">{error&&<p className="text-xs text-red-700">{error}</p>}<div className="flex gap-2 items-center"><h3 className="font-black flex-1">Dịch vụ & đối tác trong Khám phá</h3><button disabled={!ready||busy} onClick={()=>setDraft({id:"ec-"+crypto.randomUUID(),name:"",category:cats[0],description:"",priceText:"",featured:false,isPublished:true})} className="rounded-xl bg-emerald-900 text-white px-3 min-h-[44px] text-xs font-bold">Thêm mục</button><button onClick={()=>void load()} className="min-h-[44px] text-xs underline">Làm mới</button></div>{notice&&<p role="status" className="text-xs">{notice}</p>}
 {draft&&<form onSubmit={e=>{e.preventDefault();void persist([...items.filter(x=>x.id!==draft.id),draft])}} className="border rounded-xl p-3 space-y-2">{(["name","priceText","description","imageUrl"] as const).map((k,i)=><label key={k} className="block text-xs font-bold">{["Tên mục","Giá / liên hệ","Mô tả","URL ảnh HTTPS"][i]}<input required={k==="name"} value={draft[k]||""} onChange={e=>setDraft(p=>p?{...p,[k]:e.target.value}:p)} className="w-full border rounded-xl min-h-[44px] p-2"/></label>)}<select value={draft.category} onChange={e=>setDraft(p=>p?{...p,category:e.target.value}:p)} className="w-full border rounded-xl p-2">{[...new Set([...cats,draft.category])].map(x=><option key={x}>{x}</option>)}</select><ExploreDetailFields value={draft} onChange={patch=>setDraft(p=>p?{...p,...patch}:p)}/><label className="flex gap-2 text-xs"><input type="checkbox" checked={draft.featured} onChange={e=>setDraft(p=>p?{...p,featured:e.target.checked}:p)}/> Nổi bật</label><label className="flex gap-2 text-xs"><input type="checkbox" checked={draft.isPublished!==false} onChange={e=>setDraft(p=>p?{...p,isPublished:e.target.checked}:p)}/> Hiển thị</label><div className="flex gap-2"><button disabled={busy||!ready} className="bg-emerald-900 text-white px-4 rounded-xl min-h-[44px] text-xs">Lưu</button><button type="button" onClick={()=>setDraft(null)} className="border px-4 rounded-xl text-xs">Hủy</button></div></form>}
 {items.map(x=><div key={x.id} className="border rounded-xl p-3 space-y-2"><b className="text-sm">{x.name}</b><p className="text-xs">{x.category} · {x.priceText||"Chưa ghi giá"} · {x.isPublished===false?"Đang ẩn":"Đang hiển thị"}</p><div className="flex gap-2 flex-wrap"><button disabled={busy||!ready} onClick={()=>setDraft(x)} className="border rounded-lg px-3 min-h-[40px] text-xs">Sửa</button><button disabled={busy||!ready} onClick={()=>void persist(items.map(y=>y.id===x.id?{...y,isPublished:x.isPublished===false}:y))} className="border rounded-lg px-3 text-xs">{x.isPublished===false?"Hiện":"Ẩn"}</button><button disabled={busy||!ready} onClick={()=>{if(confirm("Xóa mục này khỏi website?"))void persist(items.filter(y=>y.id!==x.id))}} className="border rounded-lg px-3 text-xs text-red-700">Xóa</button></div></div>)}</section>
}
function Guides(){const m=useManagedContent<GuideArticle>("articles",GUIDE_DEFAULTS,true);return <>{m.error&&<p className="text-xs text-red-700">{m.error}</p>}{m.ready?<ArticleManagement articles={m.items} onUpdateArticles={m.save}/>:<p className="p-3 text-xs">Chưa đồng bộ đầy đủ kho bài viết; không thể nhập hoặc lưu để tránh ghi đè. <button onClick={()=>{void m.load();void m.reloadSource()}} className="underline">Tải lại cả hai nguồn</button></p>}</>}
function Destinations(){const m=useManagedContent<Destination>("destinations",INITIAL_DESTINATIONS,true);return <>{m.error&&<p className="text-xs text-red-700">{m.error}</p>}{m.ready?<DestinationManagement destinations={m.items} onUpdateDestinations={m.save}/>:<p className="text-xs">Chưa tải xong dữ liệu. <button onClick={()=>void m.reloadSource()} className="underline">Thử tải lại nội dung gốc</button></p>}</>}
function CmsRestore(){
 const [file,setFile]=useState<File|null>(null),[busy,setBusy]=useState(false),[notice,setNotice]=useState(""),[open,setOpen]=useState(false);
 const picker=useRef<HTMLInputElement>(null);
 const [paste,setPaste]=useState(""),[showPaste,setShowPaste]=useState(false);
 const choose=(next:File|null)=>{if(!next)return;setFile(next);setPaste("");setNotice("Đã chọn: "+next.name);};
 const openPicker=()=>{if(busy)return;const input=picker.current;if(!input){setNotice("Không mở được bộ chọn tệp. Hãy kéo tệp vào khung hoặc dán JSON.");return;}try{if(typeof input.showPicker==="function"){input.showPicker();return;}}catch{}try{input.click();}catch{setNotice("Không mở được bộ chọn tệp. Hãy kéo tệp vào khung hoặc dán JSON.");}};

 const restore=async()=>{
  if((!file&&!paste.trim())||busy)return;setBusy(true);setNotice("Đang kiểm tra bản sao lưu…");
  try{
   if((file?.size||new Blob([paste]).size)>4000000)throw Error("Tệp vượt giới hạn 4 MB.");
   const backup=JSON.parse(file?await file.text():paste);const kinds=["articles","destinations","community"];
   if(backup.version!==1||!backup.collections||kinds.some(k=>!Array.isArray(backup.collections[k])||!backup.collections[k].length))throw Error("Tệp khôi phục CMS không đúng định dạng.");
   const status=await getCmsRestoreStatusApi();
   const pending=kinds.filter(k=>!status.status.some(s=>s.kind===k&&s.exists));
   const info=kinds.map(k=>k+": "+backup.collections[k].length).join("; ");
   if(!pending.length){setNotice("Các kho nội dung đã tồn tại. Không ghi đè dữ liệu.");return;}
   if(!confirm("Khôi phục những kho còn thiếu từ bản sao lưu ("+info+")? Kho đã tồn tại sẽ không bị ghi đè.")){setNotice("Đã hủy.");return;}
   const uploaded=new Map<string,string>(),results:string[]=[];
   const convert=async(value:any):Promise<any>=>{if(Array.isArray(value)){const output=[];for(const item of value)output.push(await convert(item));return output;}if(typeof value==="string"&&value.startsWith("data:image/")){const cached=uploaded.get(value);if(cached)return cached;const result=await uploadCmsImageApi(value);uploaded.set(value,result.url);return result.url;}return value;};
   for(const kind of kinds){
    if(!pending.includes(kind)){results.push(kind+": giữ nguyên");continue;}
    const rows=[];let index=0;
    for(const row of backup.collections[kind]){setNotice("Đang xử lý "+kind+" "+(++index)+"/"+backup.collections[kind].length+"…");const next={...row};for(const key of ["image","imageUrl","albumImages"])if(next[key]!==undefined)next[key]=await convert(next[key]);rows.push(next);}
    const result=await restoreCmsBackupApi(kind,rows);results.push(kind+": "+result.count+" ("+(result.status==="restored"?"đã khôi phục":"giữ nguyên")+")");
   }
   setNotice(results.join(" • ")+" — Hãy tải lại trang để kiểm tra nội dung.");window.dispatchEvent(new Event("travel-content-updated"));
  }catch(e){setNotice((e as Error).message+" — Có thể thử lại; kho đã tồn tại sẽ không bị ghi đè.");}finally{setBusy(false);}
 };
 return <section className="rounded-xl border p-3 space-y-2"><button type="button" className="text-sm font-bold underline min-h-[44px]" onClick={()=>setOpen(v=>!v)}>Khôi phục bản sao lưu Firebase</button>{open&&<><p className="text-xs">Chỉ chủ sở hữu: chọn tệp JSON khôi phục CMS. Chỉ tạo kho còn thiếu, không ghi đè kho cũ, không đụng tới vé xe.</p><div className="rounded-xl border-2 border-dashed border-emerald-500 bg-emerald-50 p-4 space-y-3" onDragOver={e=>{e.preventDefault();e.stopPropagation()}} onDrop={e=>{e.preventDefault();e.stopPropagation();if(!busy)choose(e.dataTransfer.files[0]||null)}}>
 <input ref={picker} id="cms-restore-file" type="file" accept=".json,application/json" disabled={busy} onChange={e=>choose(e.currentTarget.files?.[0]||null)} className="sr-only" aria-label="Tệp sao lưu CMS"/>
 <button type="button" disabled={busy} onClick={openPicker} className="relative z-10 cursor-pointer rounded-xl bg-emerald-800 text-white px-5 min-h-[48px] font-bold text-sm disabled:opacity-50" style={{pointerEvents:"auto"}}>Chọn tệp JSON từ máy tính</button>
 <p className="text-sm font-medium break-all" aria-live="polite">{file?"Đã chọn: "+file.name:"Hoặc kéo và thả tệp JSON vào khung này."}</p>
 <button type="button" className="text-sm underline min-h-[44px]" onClick={()=>setShowPaste(x=>!x)} disabled={busy}>Không mở được tệp? Dán nội dung JSON</button>
 {showPaste&&<textarea aria-label="Nội dung JSON sao lưu" value={paste} disabled={busy} onChange={e=>{setPaste(e.target.value);setFile(null);setNotice("");if(picker.current)picker.current.value="";}} placeholder="Mở tệp JSON bằng Notepad, Ctrl+A, Ctrl+C rồi dán vào đây" className="block w-full min-h-[120px] border rounded-lg p-2 bg-white text-sm"/>}
 </div><button type="button" disabled={(!file&&!paste.trim())||busy} onClick={()=>void restore()} className="rounded-lg bg-emerald-900 text-white px-4 min-h-[44px] text-xs disabled:opacity-50">{busy?"Đang khôi phục…":"Kiểm tra và khôi phục"}</button>{notice&&<p role="status" className="text-xs break-words">{notice}</p>}</>}</section>;
}
export default function ManagedTravelStudio({initial="articles",articlesOnly=false}:{initial?:"articles"|"destinations";articlesOnly?:boolean}){const [tab,setTab]=useState(initial as string);if(articlesOnly)return <Guides/>;return <div className="space-y-4"><CmsRestore/><div className="flex flex-wrap gap-2">{[["articles","Cẩm nang"],["explore","Dịch vụ & khám phá"],["destinations","Điểm đến"]].map(([id,t])=><button key={id} onClick={()=>setTab(id)} className={"px-3 min-h-[44px] border rounded-xl font-bold text-xs "+(tab===id?"bg-emerald-900 text-white":"bg-white")}>{t}</button>)}</div>{tab==="articles"?<Guides/>:tab==="explore"?<ExploreEditor/>:<Destinations/>}</div>}
