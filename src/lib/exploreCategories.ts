// Presentation categories only: never rename stored categories, IDs or public SEO URLs.
export const EXPLORE_CATEGORIES=[
 {id:"food",title:"Ăn gì?",description:"Nhà hàng · Đặc sản · Cà phê",icon:"🍜",image:""},
 {id:"play",title:"Chơi gì?",description:"Tham quan · Check-in · Trải nghiệm",icon:"🌿",image:"/mocchau-tea-v5.jpg"},
 {id:"stay",title:"Ở đâu?",description:"Homestay · Khách sạn · Resort",icon:"🏡",image:"/mocchau-stay-v5.jpg"},
 {id:"transport",title:"Đi bằng gì?",description:"Xe tuyến · Taxi · Thuê xe",icon:"🚗",image:""},
 {id:"combo",title:"Combo du lịch",description:"Xe · Phòng · Gói trải nghiệm",icon:"🎒",image:""},
 {id:"shopping",title:"Mua gì?",description:"Đặc sản · Quà địa phương",icon:"🛍️",image:""},
 {id:"guide",title:"Cẩm nang",description:"Kinh nghiệm · Mùa hoa · Lịch trình",icon:"📖",image:"/mocchau-flower-v5.jpg"},
 {id:"trust",title:"Đối tác uy tín",description:"Tra cứu đối tác đã xác nhận",icon:"🛡️",image:""},
] as const;
export type ExploreId=typeof EXPLORE_CATEGORIES[number]["id"];
export type ExploreBanner={id:ExploreId;image:string;visible:boolean;order:number;previewLimit?:number};
export const DEFAULT_EXPLORE_BANNERS:ExploreBanner[]=EXPLORE_CATEGORIES.map((x,i)=>({id:x.id,image:x.image,visible:true,order:i}));
const ids=new Set<string>(EXPLORE_CATEGORIES.map(x=>x.id));
export function normalizeExploreBanners(raw:unknown):ExploreBanner[]{
 const saved=Array.isArray(raw)?raw:[],seen=new Set<string>();
 const rows:ExploreBanner[]=[];
 for(const r of saved){if(!r||!ids.has(r.id)||seen.has(r.id)||typeof r.image!=="string"||typeof r.visible!=="boolean"||!Number.isInteger(r.order))continue;seen.add(r.id);rows.push({id:r.id,image:r.image,visible:r.visible,order:r.order,...(Number.isInteger(r.previewLimit)&&r.previewLimit>=2&&r.previewLimit<=8?{previewLimit:r.previewLimit}:{})});}
 for(const r of DEFAULT_EXPLORE_BANNERS)if(!seen.has(r.id))rows.push({...r});
 return rows.sort((a,b)=>a.order-b.order||DEFAULT_EXPLORE_BANNERS.findIndex(x=>x.id===a.id)-DEFAULT_EXPLORE_BANNERS.findIndex(x=>x.id===b.id));
}
const norm=(v:unknown)=>String(v||"").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/đ/g,"d").trim();
export function exploreGroup(item:{category?:string;name?:string}):ExploreId|"other"{
 const c=norm(item.category),n=norm(item.name);
 if(/^(nha hang dac san|an uong|nha hang|ca phe|an gi\??)$/.test(c))return "food";
 if(/^(homestay & khach san|luu tru|homestay|khach san|resort|camping|o dau\??)$/.test(c))return "stay";
 if(/^(combo tron goi|combo du lich|combo)$/.test(c))return "combo";
 if(/^(diem check-in|diem den|tham quan|trai nghiem|chup anh|choi gi\??)$/.test(c))return "play";
 if(/^(dac san|mua sam|qua luu niem|mua gi\??)$/.test(c))return "shopping";
 if(/^(di chuyen|thue xe|taxi|di bang gi\??)$/.test(c))return "transport";
 if(c==="dich vu moc chau"){
  if(/trang phuc|chup anh|cam trai|bbq/.test(n))return "play";
  if(/thue xe|taxi|limousine|bao xe|xe ghep/.test(n))return "transport";
 }
 return "other";
}
export function exploreBannerDestination(target:string):ExploreId|"all"|null{
 const map:Record<string,ExploreId|"all">={explore_food:"food",explore_play:"play",explore_stay:"stay",explore_transport:"transport",explore_combo:"combo",explore_shopping:"shopping",explore_legacy:"play",motorbike:"transport",combo:"combo","ticket-prices":"play",services:"all"};
 return Object.hasOwn(map,target)?map[target]:null;
}
export function exploreMatches(item:{name?:string;description?:string;category?:string},query:string){return norm([item.name,item.description,item.category].join(" ")).includes(norm(query));}

// Legacy home banners often shared a generic services target; use explicit titles only.
export function resolveExploreBannerTarget(target:string,title:string){
 if(target!=="services"&&target!=="explore_legacy")return target;
 const t=norm(title);const rules:[RegExp,string][]=[[/^(an gi|an uong|nha hang|ca phe)(?:\b|$)/,"explore_food"],[/^(choi gi|diem den|dia diem|check-in)(?:\b|$)/,"explore_play"],[/^(o dau|luu tru|homestay|khach san|resort)(?:\b|$)/,"explore_stay"],[/^(di bang gi|thue xe|taxi)(?:\b|$)/,"explore_transport"],[/^combo(?:\b|$)/,"explore_combo"],[/^(mua gi|dac san|qua luu niem)(?:\b|$)/,"explore_shopping"]];
 return rules.find(([rule])=>rule.test(t))?.[1]||target;
}
