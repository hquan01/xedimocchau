import fs from "node:fs";
import path from "node:path";
import {gzipSync} from "node:zlib";
const manifest=JSON.parse(fs.readFileSync("dist/.vite/manifest.json","utf8"));
const keys=Object.keys(manifest);
const findSource=(source,chunkName)=>keys.find(k=>k===source||manifest[k].src===source)||keys.find(k=>manifest[k].file?.startsWith("assets/"+chunkName+"-"));
const main=findSource("index.html","index");
const entries=main?[main]:keys.filter(k=>manifest[k].isEntry&&manifest[k].file?.endsWith(".js"));
const standalone=findSource("src/standalone/QTMocChauStandalone.tsx","QTMocChauStandalone");
const portal=findSource("src/ExistingApp.tsx","ExistingApp");
if(entries.length!==1||!standalone||!portal)throw Error("Missing expected chunks: "+JSON.stringify({entries,standalone,portal,available:keys.slice(0,30)}));
function graph(roots){
 const visited=new Set(),files=new Set();
 function visit(k){if(visited.has(k))return;visited.add(k);const m=manifest[k];if(!m)throw Error("Missing chunk "+k);if(m.file.endsWith(".js"))files.add(m.file);for(const i of m.imports||[])visit(i);}
 roots.forEach(visit);
 const list=[...files].map(file=>{const b=fs.readFileSync(path.join("dist",file));return {file,bytes:b.length,gzipBytes:gzipSync(b).length}});
 return {files:list,bytes:list.reduce((s,x)=>s+x.bytes,0),gzipBytes:list.reduce((s,x)=>s+x.gzipBytes,0),visited};
}
const entry=graph(entries),publicRoute=graph([...entries,standalone]),portalRoute=graph([...entries,portal]);
if(publicRoute.visited.has(portal))throw Error("Regression: legacy/admin portal eagerly loaded on public route.");
const output={entry:{bytes:entry.bytes,gzipBytes:entry.gzipBytes,files:entry.files},publicRoute:{bytes:publicRoute.bytes,gzipBytes:publicRoute.gzipBytes,files:publicRoute.files},portalRoute:{bytes:portalRoute.bytes,gzipBytes:portalRoute.gzipBytes,files:portalRoute.files}};
console.log(JSON.stringify(output,null,2));
console.log("Public static import graph (excludes on-demand widgets): "+publicRoute.gzipBytes+" gzip bytes");
const baselineV39=293128;
const change=publicRoute.gzipBytes-baselineV39;
console.log("4.0 public JS vs verified 3.9 baseline: "+change+" gzip bytes ("+(100*change/baselineV39).toFixed(2)+"%)");
// Prevent unintentional growth beyond the measured 3.9 public entry graph.
if(publicRoute.gzipBytes>baselineV39)throw Error("Public entry JS exceeds verified 3.9 gzip budget.");

fs.writeFileSync("dist/performance-report.json",JSON.stringify(output,null,2));
