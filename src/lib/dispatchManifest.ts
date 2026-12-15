import type {Booking} from "../types";
import {bookedSeats} from "./dayDispatch";
import {normalizeBookingStatus} from "./bookingStatus";
const fmt=(d:string)=>d?d.split("-").reverse().join("/"):"Chưa có ngày";
const service=(s:Booking["type"])=>s==="limousine"?"Limousine":s==="shared_car"?"Xe ghép":"Bao xe riêng";
export async function renderDispatchManifest(group:{type:Booking["type"];route:string;date:string;time:string;rows:Booking[]}){
 const rows=group.rows.filter(b=>!b.adminArchivedAt&&normalizeBookingStatus(b.status,b.paymentReported)==="confirmed");
 const result:{blob:Blob;name:string}[]=[];
 if(!rows.length)return result;
   const canvas=document.createElement("canvas");const ctx=canvas.getContext("2d");if(!ctx)throw Error("canvas");
   const width=1080,pad=48,lineHeight=40,inner=width-pad*2;
   const clean=(v:unknown)=>String(v??"").replace(/\s+/g," ").trim()||"Chưa có";
   const wrap=(text:string,max:number)=>{const result:string[]=[];let line="";for(const ch of Array.from(text)){if(line&&ctx.measureText(line+ch).width>max){result.push(line);line="";}line+=ch;}if(line)result.push(line);return result;};
   ctx.font="27px Arial, sans-serif";
   const blocks=rows.map((b,i)=>[...wrap((i+1)+". "+clean(b.passengerName)+" · "+clean(b.passengerPhone),inner-32),...wrap((b.type==="private_charter"?"Xe riêng":"Số ghế: "+(bookedSeats(b)||"Chưa rõ"))+" · "+clean(b.ticketCode||b.id),inner-32),...wrap("Đón: "+clean(b.pickupPoint),inner-32),...wrap("Trả: "+clean(b.dropoffPoint),inner-32)]);
   const heading=wrap((service(group.type)+" · "+group.route).slice(0,240),inner);
   const headerHeight=180+heading.length*lineHeight;
   // Split by rendered height to stay below common mobile canvas limits.
   const pages:string[][][]=[];let current:string[][]=[],height=headerHeight+100;
   for(const block of blocks){for(let i=0;i<block.length;i+=60){const part=block.slice(i,i+60);const needed=part.length*lineHeight+36;if(current.length&&height+needed>3800){pages.push(current);current=[];height=headerHeight+100;}current.push(part);height+=needed;}}
   if(current.length)pages.push(current);
   for(let page=0;page<pages.length;page++){
    const parts=pages[page];canvas.width=width;canvas.height=headerHeight+100+parts.reduce((n,part)=>n+part.length*lineHeight+36,0);
    ctx.fillStyle="#f4f7f5";ctx.fillRect(0,0,width,canvas.height);ctx.fillStyle="#064e3b";ctx.fillRect(0,0,width,headerHeight);
    ctx.fillStyle="#ffffff";ctx.font="bold 36px Arial, sans-serif";ctx.fillText("QT LIMOUSINE · DANH SÁCH CHUYẾN",pad,60);
    ctx.font="27px Arial, sans-serif";let y=110;for(const line of heading){ctx.fillText(line,pad,y);y+=lineHeight;}
    ctx.fillText(fmt(group.date)+" · "+group.time+" · "+rows.length+" đơn xác nhận",pad,y);ctx.fillText("NỘI BỘ · Trang "+(page+1)+"/"+pages.length,pad,y+42);
    y=headerHeight+24;for(const part of parts){ctx.fillStyle="#ffffff";ctx.fillRect(pad,y,inner,part.length*lineHeight+20);ctx.fillStyle="#183b32";ctx.font="27px Arial, sans-serif";part.forEach((line,i)=>ctx.fillText(line,pad+16,y+33+i*lineHeight));y+=part.length*lineHeight+36;}
    ctx.fillStyle="#475569";ctx.font="23px Arial, sans-serif";ctx.fillText("Chỉ sử dụng nội bộ điều hành và tài xế được phân công.",pad,canvas.height-28);
    const blob=await new Promise<Blob|null>(resolve=>canvas.toBlob(resolve,"image/png"));if(!blob)throw Error("png");
    result.push({blob,name:"danh-sach-chuyen-"+(group.date||"ngay")+"-"+group.time.replace(":","")+(pages.length>1?"-"+(page+1):"")+".png"});
   }

 return result;
}
