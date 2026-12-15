import {renderArticleReference} from "./articleReferences.js";
/** Server-rendered article sections. No raw HTML from CMS is trusted. */
const esc=(s:string)=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
export function renderArticleStory(content:unknown):{body:string;toc:string}{
 const sections:{id:string;level:2|3;title:string}[]=[];
 const out:string[]=[];
 let paragraph:string[]=[];
 let bullets:string[]=[];
 const flush=()=>{if(paragraph.length)out.push('<p>'+esc(paragraph.join('\n'))+'</p>');paragraph=[];};
 const flushBullets=()=>{if(bullets.length)out.push('<ul>'+bullets.map(b=>'<li>'+esc(b)+'</li>').join('')+'</ul>');bullets=[];};
 for(const block of Array.isArray(content)?content:[]){
  if(typeof block!=='string')continue;
  for(const raw of block.replace(/\r\n?/g,'\n').split('\n')){
   const line=raw.trim();
   if(!line){flush();flushBullets();continue;}
   const reference=renderArticleReference(line);
   if(reference){flush();flushBullets();out.push(reference.html);continue;}
   const bullet=/^[-•]\s+(.+)$/.exec(line);
   if(bullet){flush();bullets.push(bullet[1]);continue;}
   flushBullets();
   const m=/^(#{2,3})\s+(.+)$/.exec(line);
   if(m){flush();const level=m[1].length as 2|3;const id='muc-'+(sections.length+1);const title=m[2].trim();sections.push({id,level,title});out.push('<h'+level+' id="'+id+'">'+esc(title)+'</h'+level+'>');}
   else paragraph.push(line);
  }
  flush();flushBullets();
 }
 const toc=sections.length>=2?'<nav class="article-toc" aria-label="Mục lục bài viết"><details open><summary>Mục lục</summary><ol>'+sections.map(s=>'<li'+(s.level===3?' class="toc-sub"':'')+'><a href="#'+s.id+'">'+esc(s.title)+'</a></li>').join('')+'</ol></details></nav>':'';
 return {body:out.join(''),toc};
}
