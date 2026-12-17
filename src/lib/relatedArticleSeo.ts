/** Related editorial links from the existing public catalogue. No invented URLs. */
type Row={id:string;title?:string;category?:string;categoryLabel?:string;excerpt?:string;metaDescription?:string;isPublished?:boolean;isDeleted?:boolean};
const normalize=(s:unknown)=>typeof s==='string'?s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/gi,'d').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim():'';
const stop=new Set('moc chau van ho du lich kinh nghiem nhung cac cho va cua o di la co khong the nen can tu mot ngay dem gi ve den trong khi voi theo tai hay nhu nao dau bao nhieu top cach ban tham quan'.split(' '));
const tokens=(s:unknown)=>new Set(normalize(s).split(' ').filter(t=>t.length>1&&!stop.has(t)));
const phrases=['san may','bien may','suong mu','hoa man','hoa cai','mai anh dao','mua hoa','trai mua','chi phi','gia ve','gio chay','dat xe','limousine','xe may','xe rieng','xe ghep','homestay','luu tru','tre nho','gia dinh','troi mua','buoi toi','quan an','lau nuong','ca phe','dac san','lich trinh','tet duong lich','cuoi tuan','diem don','diem tra'];
function topics(r:Row){const text=' '+normalize([r.title,r.categoryLabel,r.excerpt,r.metaDescription].filter(Boolean).join(' '))+' ';return new Set(phrases.filter(p=>text.includes(' '+p+' ')));}
function shared(a:Set<string>,b:Set<string>){let n=0;for(const x of a)if(b.has(x))n++;return n;}
export function selectRelatedArticles<T extends Row>(current:T, rows:readonly T[], slugFor:(row:T)=>string, limit=4):T[]{
 const own=slugFor(current), seen=new Set<string>([own]), title=tokens(current.title), topic=topics(current);
 const candidates=rows.filter(r=>r.id!==current.id&&!r.isDeleted&&r.isPublished!==false&&!!r.title?.trim()).map(r=>{
  const slug=slugFor(r);const same=!!current.category&&r.category===current.category;
  const score=shared(topic,topics(r))*6+shared(title,tokens(r.title))*2+(same?1:0);
  return {r,slug,score};
 }).filter(x=>x.slug&&x.slug!==own&&/^[A-Za-z0-9_-]+$/.test(x.slug)&&x.score>0)
 .sort((a,b)=>b.score-a.score||(a.slug<b.slug?-1:a.slug>b.slug?1:0));
 const result:T[]=[];const max=Math.min(6,Math.max(0,Math.floor(Number.isFinite(limit)?limit:0)));
 for(const c of candidates){if(result.length>=max)break;if(seen.has(c.slug))continue;seen.add(c.slug);result.push(c.r);}
 return result;
}
