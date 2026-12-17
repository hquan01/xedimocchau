// Editorial magazine groups are independent from legacy booking/explore categories.
export {MAGAZINE_PATH} from "./magazineNavigation.js";
export const MAGAZINE_GROUPS=[
 {id:"an-gi",title:"Ăn gì?",description:"Quán ăn, nhà hàng, cà phê và đặc sản",links:[{title:"Danh mục ăn uống",path:"/kham-pha/an-gi"}]},
 {id:"choi-gi",title:"Chơi gì?",description:"Điểm tham quan, check-in, săn mây và mùa hoa",links:[{title:"Điểm tham quan",path:"/kham-pha/choi-gi"},{title:"Mộc Châu hôm nay",path:"/moc-chau-hom-nay"}]},
 {id:"o-dau",title:"Ở đâu?",description:"Homestay, khách sạn và resort",links:[{title:"Danh mục lưu trú",path:"/kham-pha/o-dau"}]},
 {id:"di-bang-gi",title:"Đi bằng gì?",description:"Limousine, taxi, thuê xe máy và bao xe",links:[{title:"Dịch vụ xe",path:"/dich-vu"},{title:"Limousine Hà Nội – Mộc Châu",path:"/dich-vu/xe-limousine-ha-noi-moc-chau"}]},
 {id:"mua-gi",title:"Mua gì?",description:"Chè, sữa, trái cây và quà địa phương",links:[{title:"Danh mục mua sắm",path:"/kham-pha/mua-gi"}]},
 {id:"cam-nang",title:"Cẩm nang",description:"Kinh nghiệm du lịch theo mùa",links:[{title:"Toàn bộ cẩm nang",path:"/cam-nang"}]},
 {id:"lich-trinh",title:"Lịch trình",description:"Lịch trình một ngày, 2N1Đ và 3N2Đ",links:[{title:"Lập lịch trình và dự toán",path:"/lap-lich-trinh-moc-chau"},{title:"Lịch trình 2 ngày 1 đêm",path:"/lich-trinh-moc-chau-2-ngay-1-dem"},{title:"Lịch trình 3 ngày 2 đêm",path:"/lich-trinh-moc-chau-3-ngay-2-dem"}]},
 {id:"review",title:"Review",description:"Trải nghiệm thực tế, ảnh và video đã được biên tập",links:[]}
];
const normalize=s=>typeof s==="string"?s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/đ/gi,"d").toLowerCase().replace(/[^a-z0-9]+/g," ").trim():"";
const aliases=new Map([
 ["an gi","an-gi"],["am thuc","an-gi"],["choi gi","choi-gi"],["diem check in","choi-gi"],["san hoa thoi tiet","choi-gi"],["san may","choi-gi"],["mua hoa","choi-gi"],["o dau","o-dau"],["luu tru","o-dau"],["di bang gi","di-bang-gi"],["dat xe","di-bang-gi"],["mua gi","mua-gi"],["cam nang","cam-nang"],["kinh nghiem","cam-nang"],["gia dinh","cam-nang"],["lich trinh","lich-trinh"],["review","review"]
]);
export function magazineGroup(row){
 return aliases.get(normalize(row?.categoryLabel))||new Map([["food","an-gi"],["checkin","choi-gi"],["season","choi-gi"],["tips","cam-nang"]]).get(row?.category)||"cam-nang";
}
// No fabricated articles, draft content, duplicate canonical URLs or private paths.
export function magazineCollections(rows,slugFor,complete=true){
 const groups=MAGAZINE_GROUPS.map(g=>({...g,articles:[]}));
 if(!complete||!Array.isArray(rows))return groups;
 const seen=new Set();
 for(const row of rows){
  if(!row||row.isDeleted||row.isPublished===false||typeof row.title!=="string"||!row.title.trim()||!Array.isArray(row.content)||!row.content.some(s=>typeof s==="string"&&s.trim()))continue;
  const slug=slugFor(row);
  if(typeof slug!=="string"||!/^[A-Za-z0-9_-]{1,200}$/.test(slug)||seen.has(slug))continue;
  seen.add(slug);
  const g=groups.find(g=>g.id===magazineGroup(row));
  g.articles.push({title:row.title.trim(),path:"/cam-nang/"+slug,description:typeof row.excerpt==="string"?row.excerpt.trim():typeof row.metaDescription==="string"?row.metaDescription.trim():""});
 }
 return groups;
}
