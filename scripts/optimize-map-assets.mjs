import {readFile,writeFile,mkdir} from "node:fs/promises";
import {createHash} from "node:crypto";
const file="dist/ban-do-du-lich/index.html", folder="dist/ban-do-du-lich/model-assets";
const original=await readFile(file,"utf8");
await mkdir(folder,{recursive:true});
const assets=new Map();
const html=original.replace(/data:image\/(webp|jpeg|png);base64,([A-Za-z0-9+/=]+)/g,(_,format,encoded)=>{
 const bytes=Buffer.from(encoded,"base64");
 const name=createHash("sha256").update(bytes).digest("hex").slice(0,24)+"."+format;
 assets.set(name,bytes);
 return "/ban-do-du-lich/model-assets/"+name;
});
for(const [name,bytes] of assets)await writeFile(folder+"/"+name,bytes);
if(html.length>=original.length||!assets.size)throw Error("No map models extracted");
await writeFile(file,html);
console.log("Map HTML bytes: "+Buffer.byteLength(original)+" -> "+Buffer.byteLength(html)+"; "+assets.size+" deduplicated images.");
