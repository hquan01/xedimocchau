// Validate a portable import package. Always create NEW unpublished rows, never edit existing ones.
const groupMap=new Map([["Ăn gì?","food"],["Chơi gì?","checkin"],["Ở đâu?","tips"],["Đi bằng gì?","tips"],["Mua gì?","tips"],["Cẩm nang","tips"],["Lịch trình","tips"],["Review","tips"]]);
const text=v=>typeof v==="string"?v.trim():"";
const id=v=>typeof v==="string"&&/^[A-Za-z][A-Za-z0-9_-]{0,79}$/.test(v)&&!["constructor","prototype","__proto__"].includes(v);
const slug=v=>typeof v==="string"&&/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(v)&&v.length<=120;
export function draftImportRows(input){
 if(!Array.isArray(input)||input.length<1||input.length>50)throw Error("Chọn 1–50 bài nháp.");
 const ids=new Set(),slugs=new Set();
 return input.map(r=>{
  if(!r||!id(r.id)||!slug(r.slug)||!text(r.title)||text(r.title).length>250||!groupMap.has(r.categoryLabel)||!Array.isArray(r.content)||!r.content.length||r.content.some(p=>typeof p!=="string")||!r.content.some(p=>p.trim())||JSON.stringify(r).length>100000)throw Error("Kiểm tra ID, slug, tiêu đề, nhóm và nội dung bài.");
  if(ids.has(r.id)||slugs.has(r.slug))throw Error("Gói chứa ID hoặc slug trùng.");ids.add(r.id);slugs.add(r.slug);
  return {id:r.id,slug:r.slug,title:text(r.title),seoTitle:text(r.seoTitle),metaDescription:text(r.metaDescription),excerpt:text(r.excerpt),content:r.content.map(text).filter(Boolean),category:groupMap.get(r.categoryLabel),categoryLabel:r.categoryLabel,readTime:text(r.readTime),imageUrl:"",imageAlt:"",albumImages:[],isPublished:false,isDeleted:false,date:"",views:0,likes:0,saves:0,isHot:false};
 });
}
export function sameDraftTitle(a,b){
 const clean=v=>text(v).normalize("NFC").toLocaleLowerCase("vi").replace(/\s+/g," ");
 return !!clean(a)&&clean(a)===clean(b);
}
