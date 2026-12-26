import QRCode from "qrcode";
import type {Booking} from "../types";
import {routeLabel,bookingDay} from "./dayDispatch";

export function boardingNotice(time:unknown):string {
 const m=String(time??"").trim().match(/^(\d{1,2}):(\d{2})(?::\d{2})?$/);
 if(!m||Number(m[1])>23||Number(m[2])>59)return "Có mặt tại điểm đón trước giờ xe khởi hành ít nhất 30 phút.";
 const n=Number(m[1])*60+Number(m[2])-30,t=(n+1440)%1440;
 return "Có mặt tại điểm đón lúc "+String(Math.floor(t/60)).padStart(2,"0")+":"+String(t%60).padStart(2,"0")+(n<0?" (ngày hôm trước)":"")+" – trước giờ khởi hành ít nhất 30 phút.";
}
export function ticketNotices(time:unknown):string[]{return [boardingNotice(time),"Giữ điện thoại để tài xế liên hệ; kiểm tra thông tin đặt vé.","Báo nhà xe sớm nếu đổi lịch hoặc có hành lý cồng kềnh.","Thanh toán số tiền còn lại theo xác nhận đặt vé."];}

const clean=(v:unknown)=>String(v??"").normalize("NFC").replace(/\s+/g," ").trim();
const money=(v:number)=>Math.max(0,Number(v)||0).toLocaleString("vi-VN")+" ₫";
const sample="Tiếng Việt: Mộc Châu, Hà Nội, Đón trả, Nguyễn, ă â ê ô ơ ư đ";
/** Wait for the site's Vietnamese font before drawing; fallback is explicit and offline-safe. */
export async function createTicketPng(b:Booking):Promise<string>{
 let family="Arial, 'Segoe UI', sans-serif";
 if(document.fonts){
  try{
   const loaded=await Promise.race([Promise.all([document.fonts.load('600 32px Inter',sample),document.fonts.load('700 32px Inter',sample)]),new Promise<FontFace[][]>(resolve=>setTimeout(()=>resolve([]),1200))]);
   if(loaded.length===2&&loaded.every(x=>x.length>0))family="Inter, Arial, 'Segoe UI', sans-serif";
  }catch{}
 }
 const c=document.createElement("canvas");c.width=1200;c.height=1500;
 const ctx=c.getContext("2d");if(!ctx)throw Error("Trình duyệt không hỗ trợ tạo ảnh vé.");
 const font=(size:number,weight=600)=>{ctx.font=weight+" "+size+"px "+family};
 const lines=(raw:unknown,width:number)=>{const text=clean(raw)||"—",out:string[]=[];let line="";for(const word of text.split(" ")){let next=line?line+" "+word:word;if(ctx.measureText(next).width<=width){line=next;continue}if(line){out.push(line);line=""}for(const ch of Array.from(word)){if(line&&ctx.measureText(line+ch).width>width){out.push(line);line=""}line+=ch}}if(line)out.push(line);return out};
 font(30);const pickup=lines(b.pickupPoint,1040),dropoff=lines(b.dropoffPoint,1040);
 const nameLines=lines(b.passengerName,500),phoneLines=lines(b.passengerPhone,500);
 const service=b.type==="private_charter"?(clean(b.charterVehicle)||"Bao xe riêng"):b.type==="shared_car"?"Xe ghép":"Xe Limousine";
 const serviceLines=lines(service,500);
 const count=Math.max(1,b.seatCount||b.seatNumbers?.length||1);
 const route=b.type==="private_charter"?"Hành trình riêng":clean(routeLabel(b));
 const cities=route.split(/\s*(?:→|➔|->)\s*/);
 const day=bookingDay(b.travelDate);const date=day?day.split("-").reverse().join("/"):clean(b.travelDate);
 const total=Math.max(0,Number(b.totalPrice)||0),deposit=Math.max(0,Number(b.depositAmount??b.actualAmountReceived??0)||0);
 const green="#075541",dark="#103b30",gold="#f4d47d",muted="#50675e";
 const row1H=65+Math.max(nameLines.length,phoneLines.length)*42,row2H=65+serviceLines.length*42;
 const addrH=(list:string[])=>65+list.length*42;
 font(27);const notices=ticketNotices(b.departureTime).flatMap(v=>lines("• "+v,990));
 const noticeH=100+notices.length*39;
 const qr=b.lookupToken?await QRCode.toDataURL("https://xedimocchau.com/#ve="+encodeURIComponent(b.lookupToken),{width:220,margin:2}).catch(()=>null):null;
 const height=550+row1H+row2H+addrH(pickup)+addrH(dropoff)+300+noticeH+(qr?240:0);
 c.height=height;
 const rect=(x:number,y:number,w:number,h:number,r:number,color:string)=>{ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fillStyle=color;ctx.fill()};
 const text=(v:unknown,x:number,y:number,size:number,weight:number,color:string,maxWidth?:number)=>{font(size,weight);ctx.fillStyle=color;if(maxWidth===undefined)ctx.fillText(clean(v),x,y);else ctx.fillText(clean(v),x,y,maxWidth)};
 const stack=(arr:string[],x:number,y:number)=>arr.forEach((v,i)=>text(v,x,y+i*42,30,600,dark));
 const dash=(y:number)=>{ctx.strokeStyle="#b9d6ca";ctx.lineWidth=2;ctx.setLineDash([9,9]);ctx.beginPath();ctx.moveTo(66,y);ctx.lineTo(1134,y);ctx.stroke();ctx.setLineDash([])};
 ctx.fillStyle="#e9f2eb";ctx.fillRect(0,0,1200,height);
 rect(30,30,1140,height-60,38,"#ffffff");
 ctx.save();ctx.beginPath();ctx.roundRect(30,30,1140,360,38);ctx.clip();
 const grad=ctx.createLinearGradient(30,30,1170,390);grad.addColorStop(0,"#073e31");grad.addColorStop(1,"#08765c");ctx.fillStyle=grad;ctx.fillRect(30,30,1140,360);
 // Original vector landscape evokes the mountain journey, not a photograph.
 for(const [color,pts] of [["#126b55",[[620,390],[820,135],[940,265],[1080,95],[1200,270],[1200,390]]],["#0c5947",[[560,390],[775,230],[890,310],[1050,205],[1200,360],[1200,390]]]] as [string,number[][]][]){ctx.beginPath();pts.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.fillStyle=color;ctx.fill()}
 ctx.beginPath();ctx.arc(1074,100,35,0,Math.PI*2);ctx.fillStyle=gold;ctx.fill();
 ctx.restore();
 rect(70,65,100,88,20,gold);text("QT",91,126,44,700,green,65);
 text("QT LIMOUSINE",192,101,36,700,"#ffffff");text("XE ĐI MỘC CHÂU",193,138,23,600,"#d7f3e6");
 text("PHIẾU XÁC NHẬN VÉ",70,221,46,700,"#ffffff",1060);
 text("An tâm lên xe, thảnh thơi khám phá!",70,271,27,600,gold,1050);
 text(b.ticketCode||"—",70,342,46,700,"#ffffff",740);
 rect(855,299,269,55,27,gold);text("ĐÃ PHÁT HÀNH",879,336,23,700,green,220);
 // Route and departure form a clear boarding-pass strip.
 rect(66,410,1068,125,22,"#eff7f3");
 text("HÀNH TRÌNH",90,445,21,700,muted);
 text(cities.length===2?cities[0]+"  →  "+cities[1]:route,90,490,36,700,green,640);
 text("KHỞI HÀNH",810,445,21,700,muted);text(date+" · "+clean(b.departureTime),810,490,28,700,dark,295);
 let y=574;
 const label=(v:string,x:number,y:number)=>text(v,x,y,22,700,muted);
 label("HÀNH KHÁCH",80,y);label("SỐ ĐIỆN THOẠI",620,y);stack(nameLines,80,y+43);stack(phoneLines,620,y+43);y+=row1H;
 label("DỊCH VỤ / LOẠI XE",80,y);label(b.type==="private_charter"?"SỐ HÀNH KHÁCH":"SỐ GHẾ ĐÃ ĐẶT",620,y);stack(serviceLines,80,y+43);text(count+(b.type==="private_charter"?" khách":" ghế"),620,y+43,34,700,green);y+=row2H;
 label("ĐIỂM ĐÓN",80,y);stack(pickup,80,y+43);y+=addrH(pickup);
 label("ĐIỂM TRẢ",80,y);stack(dropoff,80,y+43);y+=addrH(dropoff);
 dash(y);y+=28;
 rect(66,y,1068,125,20,"#eff7f3");const pay=(l:string,v:number,x:number)=>{text(l,x,y+36,20,700,muted,310);text(money(v),x,y+88,35,700,green,310)};
 pay("TỔNG TIỀN VÉ",total,90);pay("CỌC ĐÃ GHI NHẬN",deposit,440);pay("CÒN THANH TOÁN",Math.max(0,total-deposit),790);
 y+=155;rect(66,y,1068,noticeH-15,20,"#fff5da");text("LƯU Ý TRƯỚC CHUYẾN ĐI",90,y+40,28,700,green);notices.forEach((v,i)=>text(v,90,y+80+i*39,27,600,dark,1010));y+=noticeH+4;text("Tra cứu vé tại xedimocchau.com",80,y,27,700,green,1040);text("Nhập mã vé và số điện thoại để xem chi tiết.",80,y+34,22,600,muted,1040);
 if(qr){const img=new Image();img.src=qr;await img.decode();ctx.drawImage(img,80,y+55,220,220);text("Quét QR để xem vé riêng",320,y+115,27,700,green,780);text("Không chia sẻ mã QR cho người lạ.",320,y+155,23,600,muted,780);}
 return c.toDataURL("image/png");
}
