type Result={data:any;stale:boolean};
const pending=new Map<string,Promise<Result>>();
const memory=new Map<string,{data:any,at:number}>();
const blocked=new Map<string,number>();
export function cachedPublic(kind:string):{data:any,at:number}|null{if(memory.has(kind))return memory.get(kind)!;try{const v=JSON.parse(localStorage.getItem("qt-public-content-v4:"+kind)||"null");return v&&typeof v.at==="number"&&v.data&&typeof v.data==="object"?v:null}catch{return null}}
export function loadPublic(kind:string,force=false):Promise<Result>{
 const previous=cachedPublic(kind);
 if(!force&&previous&&Date.now()-previous.at<600000)return Promise.resolve({data:previous.data,stale:false});
 if((blocked.get(kind)||0)>Date.now())return previous?Promise.resolve({data:previous.data,stale:true}):Promise.reject(Error("Nguồn dữ liệu tạm thời chưa sẵn sàng."));
 const existing=pending.get(kind);if(existing)return existing;
 const p=(async()=>{try{
  const r=await fetch("/api/public-content/"+kind,{signal:AbortSignal.timeout(12000)});if(!r.ok)throw Error("Không đọc được nội dung.");
  const data=await r.json();if(kind==="site"&&!Object.prototype.hasOwnProperty.call(data,"content")||kind==="community"&&!Array.isArray(data.groups)||["articles","destinations"].includes(kind)&&!Array.isArray(data.items))throw Error("Dữ liệu không hợp lệ.");
  if(data.migrationPending&&previous){
   if(kind==="community"&&data.recovered&&Array.isArray(data.groups)){const links=new Map<string,any>();for(const g of [...(previous.data.groups||[]),...data.groups])links.set(String(g.zaloUrl||"").split("?")[0].replace(/[/]+$/,""),g);return {data:{...data,groups:[...links.values()]},stale:true};}
   return {data:previous.data,stale:true};
  }
  const entry={data,at:Date.now()};if(!data.stale){memory.set(kind,entry);try{localStorage.setItem("qt-public-content-v4:"+kind,JSON.stringify(entry))}catch{}}
  return {data,stale:Boolean(data.stale)};
 }catch(e){blocked.set(kind,Date.now()+300000);if(previous)return {data:previous.data,stale:true};throw e;}finally{pending.delete(kind)}})();
 pending.set(kind,p);return p;
}

export function rememberPublic(kind:string,data:any){
 const entry={data,at:Date.now()};memory.set(kind,entry);blocked.delete(kind);
 try{localStorage.setItem("qt-public-content-v4:"+kind,JSON.stringify(entry))}catch{}
}
