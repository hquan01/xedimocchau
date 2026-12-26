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

export type EditorialSeoInput={id?:string;name?:string;description?:string;category?:string;area?:string;subcategory?:string;image?:string;imageUrl?:string;lat?:number|null;lng?:number|null;priceText?:string;isPublished?:boolean;seoSlug?:string};
export const editorialSlug=(value:unknown)=>clean(value).normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/đ/gi,"d").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"").slice(0,100).replace(/-$/,"")||"moc-chau";
export function editorialPath(kind:"explore"|"destinations",row:EditorialSeoInput){return "/kham-pha/"+kind+"/"+(typeof row.seoSlug==="string"&&/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(row.seoSlug)?row.seoSlug:editorialSlug(row.name))+"--"+encodeURIComponent(row.id||"");}
export function editorialSeo(row:EditorialSeoInput,kind:"explore"|"destinations",search?:{impressions:number;ctr:number|null;position:number|null}){
 const name=clean(row.name),body=clean(row.description),area=clean(row.area),category=clean(row.subcategory)||clean(row.category),image=clean(row.imageUrl)||clean(row.image);
 const hasArea=!!area&&!name.toLocaleLowerCase("vi").includes(area.toLocaleLowerCase("vi"));
 const contextual=name+(hasArea?" – "+area:"");
 const title=clip(contextual.length<=65?contextual:name,65);
 const prefix=hasArea&&!body.toLocaleLowerCase("vi").includes(area.toLocaleLowerCase("vi"))?name+" ("+area+"). ":"";
 const description=clip((search&&search.impressions>=30&&search.ctr!==null&&search.ctr<0.025&&body.length>40?prefix:(!body.toLocaleLowerCase("vi").includes(name.toLocaleLowerCase("vi"))&&name.length+body.length<180?name+". ":""))+body,160);
 const checks=[{label:"Tên địa điểm rõ ràng",ok:name.length>=8,weight:20},{label:"Mô tả đầy đủ, hữu ích",ok:body.length>=120,weight:25},{label:"Danh mục / loại trải nghiệm",ok:!!category||kind==="destinations",weight:15},{label:"Ảnh thật được cung cấp",ok:/^(https:\/\/|\/(?!\/))/.test(image),weight:15},{label:"Khu vực được xác định",ok:!!area,weight:10},{label:"Tọa độ hợp lệ",ok:typeof row.lat==="number"&&typeof row.lng==="number"&&Math.abs(row.lat)<=90&&Math.abs(row.lng)<=180,weight:10},{label:"URL có định danh",ok:!!row.id,weight:5}];
 return {title,description,score:checks.reduce((n,c)=>n+(c.ok?c.weight:0),0),checks,path:editorialPath(kind,row),imageAlt:name,keywords:[name,category,area].filter(Boolean)};
}
