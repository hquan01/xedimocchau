export const SEO_ARTICLE_SLUGS:Record<string,string>={
  'guide-1':'kinh-nghiem-du-lich-moc-chau-tu-tuc',
  'guide-2':'dia-diem-check-in-moc-chau',
  'guide-3':'an-gi-o-moc-chau-dac-san',
  'guide-4':'mua-hoa-man-moc-chau',
  'guide-cloud-weather':'san-may-pa-phach-mu-nau',
  'guide-map-planning':'lap-lich-trinh-du-lich-moc-chau',
  'guide-stay-location':'chon-homestay-moc-chau-theo-vi-tri',
  'guide-rain-safety':'du-lich-moc-chau-khi-troi-mua',
  'guide-flower-check':'kiem-tra-mua-hoa-moc-chau-truoc-chuyen-di',
  'guide-booking-checklist':'checklist-dat-xe-ha-noi-moc-chau',
  'guide-food-checklist':'an-uong-o-moc-chau-cho-gia-dinh',
  'guide-family-trip':'du-lich-moc-chau-cung-tre-nho',
};
export function articlePublicUrl(id:string,customSlug?:string){
  const slug=customSlug&&/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(customSlug)?customSlug:SEO_ARTICLE_SLUGS[id];
  return slug?'/cam-nang/'+slug:'/cam-nang/'+encodeURIComponent(id);
}

export function seoSlugText(value:string){
 return value.normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/đ/gi,"d").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"");
}
const validSlug=(v:unknown):v is string=>typeof v==="string"&&/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(v);
const clean=(v:unknown)=>typeof v==="string"?v.trim().replace(/\s+/g," "):"";
function excerpt(v:string,limit:number){if(v.length<=limit)return v;const cut=v.slice(0,limit-1);const end=cut.lastIndexOf(" ");return (end>limit/2?cut.slice(0,end):cut).trim()+"…";}
export function generatedArticleSlug(id:string,title:string){
 const prefix=seoSlugText(title).slice(0,80).replace(/-$/,"")||"cam-nang";
 const suffix=Array.from(id).map(ch=>/[a-z0-9]/.test(ch)?ch:"-"+ch.charCodeAt(0).toString(16)+"-").join("").replace(/-+/g,"-").replace(/^-|-$/g,"");
 return prefix+"-"+(suffix||"bai-viet");
}
export function articleSeoFields(row:{id:string;title?:string;slug?:string;seoTitle?:string;metaDescription?:string;excerpt?:string;content?:string[]},previous?:{id:string;slug?:string}){
 // Preserve published addresses on ordinary edits; existing legacy ID URLs remain valid.
 const slug=previous?(validSlug(previous.slug)?previous.slug:SEO_ARTICLE_SLUGS[previous.id]||previous.id):SEO_ARTICLE_SLUGS[row.id]||(validSlug(row.slug)?row.slug:generatedArticleSlug(row.id,clean(row.title)));
 // Editorial drafts often store a heading and its paragraphs in one string.
 const paragraph=(Array.isArray(row.content)?row.content:[]).flatMap(block=>typeof block==="string"?block.split(/\r?\n/):[]).map(clean).find(p=>p&&!p.startsWith("#"))||"";
 return {slug,seoTitle:clean(row.seoTitle)||excerpt(clean(row.title),65),metaDescription:clean(row.metaDescription)||excerpt(clean(row.excerpt)||paragraph,160)};
}

/** Canonical and legacy aliases stay reserved even for drafts and tombstones. */
export function reservedArticlePaths(row:{id:string;slug?:string}):string[]{
 return [...new Set([row.id,SEO_ARTICLE_SLUGS[row.id],validSlug(row.slug)?row.slug:undefined].filter((v):v is string=>typeof v==="string"&&!!v))];
}
export function conflictingArticlePath(candidate:{id:string;slug?:string},rows:readonly {id:string;slug?:string}[]):string|null{
 const paths=new Set(reservedArticlePaths(candidate));
 for(const row of rows)if(row.id!==candidate.id){for(const p of reservedArticlePaths(row))if(paths.has(p))return p;}
 return null;
}
