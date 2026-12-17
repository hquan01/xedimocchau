// Only explicit editorial source lines are linkified. No sources are generated or fetched.
const escape=s=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const prefix=/^(?:Nguồn tham khảo|Nguồn thông tin|Nguồn|Tài liệu tham khảo|Tham khảo)\s*:/iu;
function safeSource(value){
 try{
  if(/[\\\u0000-\u0020\u007f]/.test(value))return null;
  const u=new URL(value);
  if(u.protocol!=='https:'||u.username||u.password||!u.hostname.includes('.')||u.port||u.hostname.endsWith('.local'))return null;
  if(u.hostname==='xedimocchau.com'&&/^\/(?:api|admin|member|legacy)(?:\/|$)/i.test(decodeURIComponent(u.pathname)))return null;
  return u.href;
 }catch{return null;}
}
export function renderArticleReference(line){
 if(typeof line!=='string'||!prefix.test(line.trim()))return null;
 const urls=[];let html='',at=0;
 for(const match of line.matchAll(/https:\/\/[^\s<>"'`]+/giu)){
  const raw=match[0],candidate=raw.replace(/[.,;:!?]+$/,'');
  const url=safeSource(candidate);
  if(!url)continue;
  html+=escape(line.slice(at,match.index))+'<a href="'+escape(url)+'" rel="noopener noreferrer">'+escape(candidate)+'</a>'+escape(raw.slice(candidate.length));
  at=match.index+raw.length;urls.push(url);
 }
 html+=escape(line.slice(at));
 return {html:'<p class="article-reference">'+html+'</p>',urls:[...new Set(urls)]};
}
export function collectArticleReferences(content){
 const urls=new Set();
 for(const block of Array.isArray(content)?content:[]){
  if(typeof block!=='string')continue;
  for(const line of block.split(/\r?\n/)){
   const r=renderArticleReference(line);
   for(const url of r?.urls||[]){if(urls.size<12)urls.add(url);}
  }
 }
 return [...urls];
}
