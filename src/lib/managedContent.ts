import {useEffect,useMemo,useState,useCallback} from "react";
import {cachedPublic,loadPublic} from "./publicContentCache";
import {saveManagedTravelApi,fetchAdminCmsApi,fetchManagedTravelAdminApi} from "./bookingApi";
type Kind="articles"|"destinations"|"explore";
type Row={id:string;isDeleted?:boolean;isPublished?:boolean};
const collections={articles:"guide_articles",destinations:"destinations",explore:""};
export function useManagedContent<T extends Row>(kind:Kind,defaults:T[],admin=false,enabled=true){
 const [base,setBase]=useState<T[]|null>(null),[overrides,setOverrides]=useState<T[]|null>(null),[error,setError]=useState(""),[cloudError,setCloudError]=useState("");
 const load=useCallback(async()=>{try{
  let j;
  if(admin)j=await fetchManagedTravelAdminApi(kind);
  else{const r=await fetch("/api/map/content?kind="+kind,{cache:"no-store"});j=await r.json();if(!r.ok)throw Error(j?.error||"Không tải được dữ liệu.");}
  if(!Array.isArray(j?.items))throw Error("Dữ liệu không hợp lệ.");
  setOverrides(j.items);setError("");
 }catch(e){setError("Chưa đồng bộ được nội dung. Vui lòng tải lại.")}},[kind,admin]);
 useEffect(()=>{if(!enabled)return;let busy=false,last=0;const refresh=async()=>{if(busy||document.hidden||Date.now()-last<(admin?3000:60000))return;busy=true;last=Date.now();try{await load()}finally{busy=false}};void refresh();const timer=window.setInterval(refresh,admin?60000:300000);window.addEventListener("focus",refresh);return()=>{window.clearInterval(timer);window.removeEventListener("focus",refresh)}},[load,enabled,admin]);
 const reloadSource=useCallback(async()=>{
  if(kind==="explore")return;
  try{
   const loaded=admin?null:await loadPublic(kind,true);
   const result=admin?await fetchAdminCmsApi(kind):loaded!.data;
   if(!Array.isArray(result.items))throw Error("Dữ liệu không hợp lệ.");
   setBase(result.items);
   setCloudError(loaded?.stale?"Đang sử dụng nội dung có sẵn trong khi đồng bộ.":"");
  }catch(e){
   const reason=e instanceof Error?e.message:"";
   setCloudError(reason?("Không tải được nội dung quản trị: "+reason):"Chưa đọc được nội dung gốc; dữ liệu hiện có vẫn được giữ nguyên.");
  }
 },[kind,admin]);
 useEffect(()=>{
  if(!enabled||kind==="explore")return;
  if(!admin){const cached=cachedPublic(kind);if(Array.isArray(cached?.data?.items))setBase(cached!.data.items);}
  void reloadSource();
 },[kind,admin,reloadSource,enabled]);
 const items=useMemo(()=>{const m=new Map<string,T>();for(const x of defaults)m.set(x.id,x);for(const x of base||[])m.set(x.id,x);for(const x of overrides||[])m.set(x.id,x);return [...m.values()].filter(x=>!x.isDeleted&&(admin||x.isPublished!==false))},[defaults,base,overrides,admin]);
 const save=async(next:T[])=>{
  if(!admin)throw Error("Chỉ quản trị viên mới được lưu nội dung.");
  if(overrides===null||collections[kind]&&base===null)throw Error("Dữ liệu chưa tải xong. Không lưu để tránh mất nội dung cũ.");
  const old=new Map(items.map(x=>[x.id,x]));const changes:any[]=[];
  for(const x of next){if(JSON.stringify(x)!==JSON.stringify(old.get(x.id)))changes.push(x);old.delete(x.id)}
  for(const id of old.keys())changes.push({id,isDeleted:true});
  if(!changes.length)return;
  const r=await saveManagedTravelApi(kind,changes);setOverrides(r.items);setError("");window.dispatchEvent(new Event("travel-content-updated"));
 };
 useEffect(()=>{if(!enabled)return;window.addEventListener("travel-content-updated",load);return()=>window.removeEventListener("travel-content-updated",load)},[load,enabled]);
 return {items,error:error||cloudError,ready:overrides!==null&&(!collections[kind]||base!==null),save,load,reloadSource};
}
