// Render SEO from the current public catalogue, not a static generated page.
export type PublicSeoItem={name:string;description:string;path:string;group:string};
const norm=(s:string)=>s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/đ/gi,"d").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
const stop=new Set("moc chau van ho du lich cua va tai cho cac nhung".split(" "));
const words=(s:string)=>new Set(norm(s).split(" ").filter(x=>x.length>2&&!stop.has(x)));
export function universalRelated(current:PublicSeoItem,rows:PublicSeoItem[],limit=4){
 const own=words(current.name+" "+current.description),seen=new Set([current.path]);
 return rows.filter(r=>r.path!==current.path&&r.name.trim()&&/^\/(?:cam-nang|kham-pha\/(?:destinations|explore)|dia-diem-ban-do|dich-vu)\/[A-Za-z0-9_-]+$/.test(r.path))
 .map(r=>({r,score:(r.group===current.group?3:0)+[...words(r.name)].filter(w=>own.has(w)).length*2}))
 .filter(x=>x.score>0).sort((a,b)=>b.score-a.score||a.r.path.localeCompare(b.r.path))
 .filter(x=>!seen.has(x.r.path)&&(seen.add(x.r.path),true)).slice(0,Math.min(6,Math.max(0,limit))).map(x=>x.r);
}
export function publicSchemaType(category:unknown,kind:string){
 const c=norm(typeof category==="string"?category:"");
 if(/^(food|nha hang|restaurant)$/.test(c))return "Restaurant";
 if(/^(cafe|ca phe|coffee)$/.test(c))return "CafeOrCoffeeShop";
 if(/^(hotel|khach san)$/.test(c))return "Hotel";
 if(/^(resort)$/.test(c))return "Resort";
 if(/^(stay|homestay|luu tru)$/.test(c))return "LodgingBusiness";
 return kind==="destination"||kind==="map"?"Place":"WebPage";
}
