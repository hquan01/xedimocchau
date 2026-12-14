// Shared map publication policy for public API, SEO and admin previews.
export const MAP_CATEGORIES = new Set(["sight","season","stay","hotel","farm","food","cafe","resort","camp","village","cloud","orchard","garden","nightmarket","walk","tourpark","cave","viewpoint","culture","forest","waterfall","tea","bridge"]);
export const MAP_BUSINESS = new Set(["stay","hotel","farm","food","cafe","resort","camp"]);
export type MapSeoPlace={id:string;name:string;category:string;lat:number;lng:number;active:boolean;partner:boolean;start?:string;end?:string;description?:string;highlights?:string};
export function vietnamMapDate(now=new Date()){return new Intl.DateTimeFormat("sv-SE",{timeZone:"Asia/Ho_Chi_Minh",year:"numeric",month:"2-digit",day:"2-digit"}).format(now);}
export function isPublicMapPlace(p:MapSeoPlace,today=vietnamMapDate()){return p.active===true&&Number.isFinite(p.lat)&&Number.isFinite(p.lng)&&p.lat>=20.54&&p.lat<=21.18&&p.lng>=104.24&&p.lng<=105.10&&MAP_CATEGORIES.has(p.category)&&(!MAP_BUSINESS.has(p.category)||p.partner===true)&&(!p.start||p.start<=today)&&(!p.end||p.end>=today);}
export function mapSeoSlug(value:string){return value.normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/đ/gi,"d").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"").slice(0,85).replace(/-$/,"")||"moc-chau";}
export function isIndexableMapPlace(p:MapSeoPlace,today=vietnamMapDate()){return isPublicMapPlace(p,today)&&/^[A-Za-z0-9_-]{1,100}$/.test(p.id)&&!!p.name.trim()&&(p.description||"").trim().length>=40;}
export function mapPlaceSeoPath(p:Pick<MapSeoPlace,"id"|"name">){return "/dia-diem-ban-do/"+mapSeoSlug(p.name)+"--"+p.id;}
