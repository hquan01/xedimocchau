export type SearchRow = {keys?:string[];clicks:number;impressions:number;ctr:number;position:number};
export type PageOpportunity = {query:string;path:string;clicks:number;impressions:number;ctr:number;position:number;priority:"booking"|"content";action:string};
// Google supplies query-page rows; do not infer search volume, rankings or conversions.
export function pageOpportunities(rows:SearchRow[]):PageOpportunity[]{
 const result:PageOpportunity[]=[];
 const seen=new Set<string>();
 for(const row of rows){
  const [query,page]=row.keys||[];
  if(!query||!page||!Number.isFinite(row.impressions)||row.impressions<10||!Number.isFinite(row.clicks)||row.clicks<0||row.clicks>row.impressions||!Number.isFinite(row.position)||row.position<4||row.position>20||!Number.isFinite(row.ctr)||row.ctr<0||row.ctr>1)continue;
  let url:URL;try{url=new URL(page);}catch{continue;}
  if(url.origin!=="https://xedimocchau.com"||url.search||url.hash||url.username||url.password)continue;
  const path=url.pathname;
  if(!(path==="/"||/^\/(dich-vu|cam-nang|kham-pha|dia-diem-du-lich|dia-diem-ban-do|tap-chi-du-lich|moc-chau-hom-nay|lich-trinh-moc-chau-[^/]+|lap-lich-trinh-moc-chau)(\/|$)/.test(path)))continue;
  const key=query+"\u0000"+path;if(seen.has(key))continue;seen.add(key);
  const normalized=query.toLocaleLowerCase("vi").normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/đ/g,"d");
  const booking=/\b(xe|limousine|ve xe|dat ve|bao xe|don tra)\b/.test(normalized)&&!(/^(\/cam-nang|\/kham-pha|\/dia-diem)/.test(path));
  result.push({query,path,clicks:row.clicks,impressions:row.impressions,ctr:row.ctr,position:row.position,priority:booking?"booking":"content",action:booking?"Kiểm tra giá, giờ chạy, điểm đón trả và nút đặt vé; làm rõ tiêu đề theo truy vấn.":"Bổ sung thông tin địa phương đã xác minh, ảnh thật và liên kết đến dịch vụ phù hợp."});
 }
 return result.sort((a,b)=>Number(b.priority==="booking")-Number(a.priority==="booking")||b.impressions-a.impressions||a.ctr-b.ctr).slice(0,30);
}
