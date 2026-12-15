export const EXPLORE_REGIONS=["Mộc Châu","Vân Hồ"] as const;
export const EXPLORE_SUBTYPES=["Nhà hàng","Cà phê","Đặc sản","Thiên nhiên","Mùa hoa","Săn mây","Văn hóa","Vui chơi","Chụp ảnh","Homestay","Khách sạn","Resort","Camping","Limousine","Taxi","Xe máy","Bao xe","Combo","Quà địa phương"] as const;
export const PRICE_UNITS=["người","đêm","ngày","buổi","bộ","lượt"] as const;
export type ExploreDetails={area?:string;subcategory?:string;priceVnd?:number|null;priceUnit?:string;lat?:number|null;lng?:number|null};
export const EXPLORE_DETAIL_KEYS=["area","subcategory","priceVnd","priceUnit","lat","lng"] as const;
export function coordinates(row:ExploreDetails):{lat:number;lng:number}|null{
 return typeof row.lat==="number"&&Number.isFinite(row.lat)&&Math.abs(row.lat)<=90&&typeof row.lng==="number"&&Number.isFinite(row.lng)&&Math.abs(row.lng)<=180?{lat:row.lat,lng:row.lng}:null;
}
export function validExploreDetails(row:ExploreDetails){
 return (row.area===undefined||row.area===""||(EXPLORE_REGIONS as readonly string[]).includes(row.area))&&
 (row.subcategory===undefined||row.subcategory===""||(EXPLORE_SUBTYPES as readonly string[]).includes(row.subcategory))&&
 (row.priceUnit===undefined||row.priceUnit===""||(PRICE_UNITS as readonly string[]).includes(row.priceUnit))&&
 (row.priceVnd==null||Number.isSafeInteger(row.priceVnd)&&row.priceVnd>=0&&row.priceVnd<=1000000000&&(PRICE_UNITS as readonly string[]).includes(row.priceUnit||""))&&
 (row.lat==null&&row.lng==null||!!coordinates(row));
}
export function knownPrice(row:ExploreDetails,unit:string){
 return unit&&row.priceUnit===unit&&typeof row.priceVnd==="number"&&Number.isSafeInteger(row.priceVnd)&&row.priceVnd>=0&&validExploreDetails(row)?row.priceVnd:null;
}
export function subtype(row:ExploreDetails&{name?:string;category?:string;tag?:string}){
 if(row.subcategory&&(EXPLORE_SUBTYPES as readonly string[]).includes(row.subcategory))return row.subcategory;
 const text=String((row.name||"")+" "+(row.category||"")+" "+(row.tag||"")).toLowerCase();
 // Avoid assigning one subtype to bundled listings covering multiple kinds.
 const rules:[RegExp,string][]=[[/cà phê|coffee|cafe/,"Cà phê"],[/nhà hàng|đặt bàn/,"Nhà hàng"],[/homestay/,"Homestay"],[/khách sạn|hotel/,"Khách sạn"],[/resort/,"Resort"],[/camping|cắm trại/,"Camping"],[/xe máy/,"Xe máy"],[/taxi/,"Taxi"],[/limousine/,"Limousine"],[/bao xe/,"Bao xe"],[/săn mây/,"Săn mây"],[/mùa hoa/,"Mùa hoa"],[/trang phục|chụp ảnh/,"Chụp ảnh"]];
 const found=rules.filter(([r])=>r.test(text));return found.length===1?found[0][1]:"";
}
export function kmBetween(a:{lat:number;lng:number},b:{lat:number;lng:number}){
 const rad=Math.PI/180,dlat=(b.lat-a.lat)*rad,dlng=(b.lng-a.lng)*rad;
 const h=Math.sin(dlat/2)**2+Math.cos(a.lat*rad)*Math.cos(b.lat*rad)*Math.sin(dlng/2)**2;
 return 6371*2*Math.asin(Math.sqrt(Math.max(0,Math.min(1,h))));
}
export type ExploreFilters={area:string;subcategory:string;unit:string;max:string;favoritesOnly:boolean;distance:string;origin:{lat:number;lng:number}|null};
export const EMPTY_EXPLORE_FILTERS:ExploreFilters={area:"",subcategory:"",unit:"",max:"",favoritesOnly:false,distance:"",origin:null};
export function passesExploreFilters(row:ExploreDetails&{name?:string;category?:string;tag?:string},f:ExploreFilters,favorite:boolean){
 if(f.favoritesOnly&&!favorite||f.area&&row.area!==f.area||f.subcategory&&subtype(row)!==f.subcategory)return false;
 if(f.unit){const price=knownPrice(row,f.unit);if(price===null||f.max!==""&&price>Number(f.max))return false;}
 if(f.origin&&f.distance){const point=coordinates(row);if(!point||kmBetween(f.origin,point)>Number(f.distance))return false;}
 return true;
}
export const FAVORITE_KEY="qt-explore-favorites-v1";
export function parseFavorites(raw:string|null):string[]{try{const v=JSON.parse(raw||"[]");return Array.isArray(v)?[...new Set<string>(v.filter((x:unknown)=>typeof x==="string"&&/^(service|destination):[A-Za-z0-9_-]{1,100}$/.test(x)))].slice(0,500):[]}catch{return []}}
export function mapLink(row:ExploreDetails){const c=coordinates(row);return c?"https://www.google.com/maps/search/?api=1&query="+encodeURIComponent(c.lat+","+c.lng):"";}
