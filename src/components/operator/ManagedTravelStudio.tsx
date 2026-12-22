import ExploreDetailFields from "./ExploreDetailFields";
import React,{useState,useRef} from "react";
import {getCmsRestoreStatusApi,restoreCmsBackupApi,uploadCmsImageApi} from "../../lib/bookingApi";
import {uploadSiteImage} from "../../lib/siteContent";
import {exploreGroup} from "../../lib/exploreCategories";
import {useManagedContent} from "../../lib/managedContent";
import {INITIAL_ARTICLES} from "../../data/articles";
import {NEW_TRAVEL_GUIDES} from "../../data/travelGuides";
import {INITIAL_DESTINATIONS} from "../../data/destinations";
import {INITIAL_ECOSYSTEM,type ExploreItem} from "../../data/ecosystem";
import type {GuideArticle,Destination} from "../../types";
import ArticleManagement from "./ArticleManagement";
import DestinationManagement from "./DestinationManagement";
const GUIDE_DEFAULTS=[...INITIAL_ARTICLES,...NEW_TRAVEL_GUIDES];
const cats=["Nhà hàng đặc sản","Ăn uống","Cà phê","Điểm check-in","Trải nghiệm","Homestay & Khách sạn","Lưu trú","Di chuyển","Combo trọn gói","Mua sắm","Dịch vụ Mộc Châu"];
const quickGroups=[{id:"food",title:"Ăn gì?",label:"Thêm nhà hàng / quán ăn",category:"Nhà hàng đặc sản"},{id:"play",title:"Chơi gì?",label:"Thêm điểm tham quan",category:"Điểm check-in"},{id:"stay",title:"Ở đâu?",label:"Thêm nơi lưu trú",category:"Homestay & Khách sạn"},{id:"transport",title:"Đi bằng gì?",label:"Thêm dịch vụ xe",category:"Di chuyển"},{id:"combo",title:"Combo du lịch",label:"Thêm combo",category:"Combo trọn gói"},{id:"shopping",title:"Mua gì?",label:"Thêm đặc sản",category:"Mua sắm"}] as const;
function ExploreEditor({onGuides,onTrust}:{onGuides:()=>void;onTrust?:()=>void}){
 const {items,error,ready,save,load}=useManagedContent<ExploreItem>("explore",INITIAL_ECOSYSTEM,true);
 const [draft,setDraft]=useState<ExploreItem|null>(null),[busy,setBusy]=useState(false),[notice,setNotice]=useState(""),[uploading,setUploading]=useState(false),[filter,setFilter]=useState("all"),[query,setQuery]=useState("");
 const formRef=useRef<HTMLFormElement>(null);
 const start=(category:string,group:string)=>{if(draft&&!confirm("Bỏ nội dung đang soạn để thêm mục mới?"))return;setFilter(group);setQuery("");setNotice("");setDraft({id:"ec-"+crypto.randomUUID(),name:"",category,description:"",priceText:"",featured:false,isPublished:true});};
 React.useEffect(()=>{if(draft)formRef.current?.scrollIntoView({block:"nearest",behavior:"smooth"});},[draft?.id]);
 const persist=async(next:ExploreItem[])=>{setBusy(true);setNotice("");try{await save(next);setDraft(null);setNotice("Đã lưu trên máy chủ. Nội dung hiển thị theo danh mục đã chọn.")}catch(e){setNotice((e as Error).message)}finally{setBusy(false)}};
 const upload=async(file:File)=>{if(!draft)return;const id=draft.id;setUploading(true);setNotice("");try{const url=await uploadSiteImage(file);setDraft(p=>p?.id===id?{...p,imageUrl:url}:p);}catch(e){setNotice("Không tải được ảnh: "+(e as Error).message);}finally{setUploading(false)}};
 const visible=items.filter(x=>(filter==="all"||exploreGroup(x)===filter)&&[x.name,x.category,x.description].join(" ").toLocaleLowerCase("vi").includes(query.trim().toLocaleLowerCase("vi")));
 return <section className="space-y-4">
 <div><h2 className="font-black text-xl text-emerald-950">Quản lý Khám phá</h2><p className="text-sm text-stone-600">Chọn đúng danh mục của website để thêm nhanh. Chỉ công bố thông tin và hình ảnh đã kiểm tra.</p></div>
 {error&&<p className="text-sm text-red-700">{error}</p>}
 <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">{quickGroups.map(g=><div key={g.id} className="rounded-2xl border border-emerald-100 p-3 space-y-2"><button type="button" onClick={()=>setFilter(g.id)} className="w-full text-left min-h-[44px]"><strong className="block text-sm text-emerald-950">{g.title}</strong><span className="text-xs text-stone-600">{items.filter(x=>exploreGroup(x)===g.id&&x.isPublished!==false).length} mục hiển thị</span></button><button type="button" disabled={!ready||busy||uploading} onClick={()=>start(g.category,g.id)} className="w-full rounded-xl bg-emerald-900 text-white min-h-[44px] px-2 text-xs font-bold disabled:opacity-50">+ {g.label}</button></div>)}
 <div className="rounded-2xl border border-emerald-100 p-3 space-y-2"><strong className="block text-sm min-h-[44px]">Cẩm nang</strong><button type="button" onClick={()=>{if(!draft||confirm("Bỏ nội dung đang soạn?"))onGuides();}} disabled={busy||uploading} className="w-full rounded-xl border border-emerald-200 min-h-[44px] px-2 text-xs font-bold text-emerald-900">Quản lý / thêm bài</button></div>
 {onTrust&&<div className="rounded-2xl border border-emerald-100 p-3 space-y-2"><strong className="block text-sm min-h-[44px]">Đối tác uy tín</strong><button type="button" onClick={()=>{if(!draft||confirm("Bỏ nội dung đang soạn?"))onTrust();}} disabled={busy||uploading} className="w-full rounded-xl border border-emerald-200 min-h-[44px] px-2 text-xs font-bold text-emerald-900">Quản lý / thêm đối tác</button></div>}</div>
 {notice&&<p role="status" className="rounded-xl bg-stone-50 p-3 text-sm">{notice}</p>}
 {draft&&<form ref={formRef} onSubmit={e=>{e.preventDefault();if(!draft.name.trim()||!draft.description.trim()){setNotice("Nhập tên và mô tả trước khi lưu.");return;}if(!uploading&&!busy)void persist([...items.filter(x=>x.id!==draft.id),draft]);}} className="border border-emerald-200 rounded-2xl p-4 space-y-3"><h3 className="font-bold text-emerald-950">{items.some(x=>x.id===draft.id)?"Chỉnh sửa":"Thêm mới"} · {quickGroups.find(g=>g.id===exploreGroup(draft))?.title||draft.category}</h3>
 <label className="block text-sm font-bold">Danh mục<select value={draft.category} onChange={e=>setDraft(p=>p?{...p,category:e.target.value}:p)} className="w-full border rounded-xl min-h-[44px] p-2">{[...new Set([...cats,draft.category])].map(x=><option key={x}>{x}</option>)}</select></label>
 {(["name","priceText","imageUrl"] as const).map((k,i)=><label key={k} className="block text-sm font-bold">{["Tên địa điểm / dịch vụ","Giá / liên hệ","URL ảnh (HTTPS hoặc ảnh đã tải)"][i]}<input required={k==="name"} value={draft[k]||""} onChange={e=>setDraft(p=>p?{...p,[k]:e.target.value}:p)} className="w-full border rounded-xl min-h-[44px] p-2"/></label>)}
 <label className="block text-sm font-bold">Mô tả<textarea required value={draft.description||""} onChange={e=>setDraft(p=>p?{...p,description:e.target.value}:p)} className="w-full min-h-[100px] border rounded-xl p-2"/></label>
 <label className="block text-sm font-bold">Tải ảnh thật từ máy tính<input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy||uploading} className="block w-full text-sm mt-1" onChange={e=>{const file=e.currentTarget.files?.[0];e.currentTarget.value="";if(file)void upload(file);}}/></label>{uploading&&<p role="status" className="text-sm">Đang nén và tải ảnh…</p>}{draft.imageUrl&&<img src={draft.imageUrl} alt={draft.name||"Ảnh xem trước"} className="max-h-40 max-w-full object-contain rounded-xl" loading="lazy"/>}
 <ExploreDetailFields value={draft} onChange={patch=>setDraft(p=>p?{...p,...patch}:p)}/><label className="flex gap-2 text-sm"><input type="checkbox" checked={draft.featured} onChange={e=>setDraft(p=>p?{...p,featured:e.target.checked}:p)}/> Nổi bật</label><label className="flex gap-2 text-sm"><input type="checkbox" checked={draft.isPublished!==false} onChange={e=>setDraft(p=>p?{...p,isPublished:e.target.checked}:p)}/> Hiển thị trên website</label><div className="flex gap-2"><button disabled={busy||uploading||!ready} className="bg-emerald-900 text-white px-4 rounded-xl min-h-[44px] text-sm disabled:opacity-50">{busy?"Đang lưu…":"Lưu mục"}</button><button type="button" disabled={busy||uploading} onClick={()=>setDraft(null)} className="border px-4 rounded-xl text-sm">Hủy</button></div></form>}
 <div className="flex flex-wrap gap-2 items-center"><select aria-label="Lọc danh mục" value={filter} onChange={e=>setFilter(e.target.value)} className="border rounded-xl min-h-[44px] px-2 text-sm"><option value="all">Tất cả danh mục</option>{quickGroups.map(g=><option key={g.id} value={g.id}>{g.title}</option>)}<option value="other">Chưa phân loại</option></select><input aria-label="Tìm mục" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Tìm theo tên, mô tả..." className="flex-1 min-w-[120px] min-h-[44px] border rounded-xl px-3 text-sm"/><button type="button" onClick={()=>void load()} className="min-h-[44px] text-sm underline">Làm mới</button></div><p className="text-xs text-stone-600">{visible.length} mục</p>
 {visible.map(x=><div key={x.id} className="border rounded-xl p-3 space-y-2"><b className="text-sm">{x.name}</b><p className="text-xs">{x.category} · {x.priceText||"Chưa ghi giá"} · {x.isPublished===false?"Đang ẩn":"Đang hiển thị"}</p><div className="flex gap-2 flex-wrap"><button disabled={busy||uploading||!ready} onClick={()=>{if(!draft||confirm("Bỏ nội dung đang soạn?"))setDraft({...x});}} className="border rounded-lg px-3 min-h-[44px] text-xs">Sửa</button><button disabled={busy||uploading||!ready||!!draft} onClick={()=>void persist(items.map(y=>y.id===x.id?{...y,isPublished:x.isPublished===false}:y))} className="border rounded-lg px-3 min-h-[44px] text-xs">{x.isPublished===false?"Hiện":"Ẩn"}</button><button disabled={busy||uploading||!ready||!!draft} onClick={()=>{if(confirm("Xóa mục này khỏi website?"))void persist(items.filter(y=>y.id!==x.id))}} className="border rounded-lg px-3 min-h-[44px] text-xs text-red-700">Xóa</button></div></div>)}</section>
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
export default function ManagedTravelStudio({initial="articles",articlesOnly=false,onTrust}:{initial?:"articles"|"destinations"|"explore";articlesOnly?:boolean;onTrust?:()=>void}){const [tab,setTab]=useState(initial as string);if(articlesOnly)return <Guides/>;return <div className="space-y-4"><div className="flex flex-wrap gap-2">{[["explore","Quản lý Khám phá"],["articles","Cẩm nang"],["destinations","Điểm đến & bản đồ"]].map(([id,t])=><button key={id} onClick={()=>setTab(id)} className={"px-3 min-h-[44px] border rounded-xl font-bold text-xs "+(tab===id?"bg-emerald-900 text-white":"bg-white")}>{t}</button>)}</div>{tab==="articles"?<Guides/>:tab==="explore"?<ExploreEditor onGuides={()=>setTab("articles")} onTrust={onTrust}/>:<Destinations/>}<CmsRestore/></div>}
