import {exploreGroup} from "./exploreCategories.ts";
export const EXPLORE_SEO_GROUPS=[
 {id:"food",slug:"an-gi",title:"Ăn gì ở Mộc Châu – Vân Hồ?",description:"Tìm nhà hàng, quán ăn, cà phê và đặc sản Mộc Châu – Vân Hồ từ danh mục đã công bố."},
 {id:"play",slug:"choi-gi",title:"Chơi gì ở Mộc Châu – Vân Hồ?",description:"Khám phá các điểm tham quan, check-in và trải nghiệm đã công bố tại Mộc Châu – Vân Hồ."},
 {id:"stay",slug:"o-dau",title:"Ở đâu tại Mộc Châu – Vân Hồ?",description:"Tìm thông tin homestay, khách sạn, resort và nơi nghỉ trong danh mục công khai Mộc Châu – Vân Hồ."},
 {id:"transport",slug:"di-bang-gi",title:"Đi bằng gì ở Mộc Châu – Vân Hồ?",description:"Tìm dịch vụ di chuyển đã công bố, lựa chọn phương tiện và kiểm tra chuyến xe phù hợp."},
 {id:"combo",slug:"combo-du-lich",title:"Combo du lịch Mộc Châu – Vân Hồ",description:"Xem các gói dịch vụ du lịch đã công bố; xác nhận giá và điều kiện trước khi đặt."},
 {id:"shopping",slug:"mua-gi",title:"Mua gì ở Mộc Châu – Vân Hồ?",description:"Tìm đặc sản, quà địa phương và các địa chỉ mua sắm đã công bố."}
] as const;
export type ExploreSeoId=typeof EXPLORE_SEO_GROUPS[number]["id"];
export type ExploreSeoItem={name:string;description:string;path:string;group:string};
export const exploreSeoPath=(slug:string)=>"/kham-pha/"+slug;
export function mapExploreGroup(category:unknown){const c=String(category);if(["food","cafe"].includes(c))return "food";if(["stay","hotel","resort","camp"].includes(c))return "stay";if(["transport","taxi","bus"].includes(c))return "transport";if(["shop","shopping","market"].includes(c))return "shopping";if(["cloud","tea","season","garden","sight","culture","experience","waterfall"].includes(c))return "play";return "other";}
export function editorialExploreGroup(row:{name?:string;category?:string},kind:string){return kind==="destinations"?"play":exploreGroup(row);}
export function categoryItems(items:ExploreSeoItem[],id:string){const seen=new Set<string>();return items.filter(x=>x.group===id&&x.name.trim()&&x.description.trim()&&/^\/(?:kham-pha\/(?:explore|destinations)\/|dia-diem-ban-do\/|dich-vu\/)[a-zA-Z0-9_-]+$/.test(x.path)&&!seen.has(x.path)&&(seen.add(x.path),true));}
export function indexableExploreGroups(items:ExploreSeoItem[],complete:boolean){return complete?EXPLORE_SEO_GROUPS.filter(g=>categoryItems(items,g.id).length>0):[];}
