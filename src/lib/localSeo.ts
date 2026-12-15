export const LOCAL_SEO_ORG={"@id":"https://xedimocchau.com/#business","@type":"Organization",name:"Xe Đi Mộc Châu – QT Limousine",url:"https://xedimocchau.com/",telephone:"+84971050324",areaServed:[{"@type":"Place",name:"Hà Nội"},{"@type":"Place",name:"Mộc Châu, Sơn La"}]};
const clean=(value:unknown)=>typeof value==="string"?value.trim().replace(/\s+/g," "):"";
function clip(v:string,n:number){if(v.length<=n)return v;const chunk=v.slice(0,n-1),end=chunk.lastIndexOf(" ");return (end>n/2?chunk.slice(0,end):chunk).trim()+"…";}
export function publicContentSeo(name:unknown,description:unknown,kind:"destination"|"map"|"explore"){
 const text=clean(name),desc=clean(description);const suffix=kind==="map"?" | Mộc Châu – Vân Hồ":" | Xe Đi Mộc Châu";
 return {title:clip(text+(text.length+suffix.length<=65?suffix:""),65),description:clip(desc,160)};
}
export function localSeoGraph(kind:"destination"|"explore",name:string,description:string,canonical:string,image?:string){
 const type=kind==="destination"?"Place":"WebPage";
 return {"@type":type,"@id":canonical+"#content",name,description,url:canonical,...(image?{image}:{}),...(kind==="explore"?{inLanguage:"vi-VN"}:{})};
}
