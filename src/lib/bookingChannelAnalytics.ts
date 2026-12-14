// Count real persisted records; never infer a marketing source from customer identity.
export type BookingChannel="online"|"admin"|"unknown";
export type AnalyticsBooking={id:string;bookingDate:string;status:string;type:string;ticketCode?:string;bookingChannel?:BookingChannel;charterQuoteStatus?:string;statusHistory?:{note?:string;at:string;status:string}[]};
export function bookingChannel(b:AnalyticsBooking):BookingChannel{
 if(b.bookingChannel==="online"||b.bookingChannel==="admin")return b.bookingChannel;
 const first=b.statusHistory?.[0]?.note||"";
 if(first==="Admin tạo vé trực tiếp theo thông tin khách cung cấp.")return "admin";
 if(/^Tạo yêu cầu đặt vé [^,]+, giữ chỗ 10 phút đến /.test(first)||first==="Khách gửi yêu cầu báo giá bao xe riêng; chưa tạo vé và chưa giữ chỗ.")return "online";
 return "unknown";
}
export function vnDay(value:Date){return new Intl.DateTimeFormat("sv-SE",{timeZone:"Asia/Ho_Chi_Minh",year:"numeric",month:"2-digit",day:"2-digit"}).format(value);}
export function summarizeBookingChannels(bookings:AnalyticsBooking[],days:number,now=new Date()){
 const end=vnDay(now),start=vnDay(new Date(now.getTime()-(days-1)*86400000));
 const counts=()=>({records:0,tickets:0,confirmed:0,completed:0,cancelled:0,quotes:0,other:0});
 const groups={online:counts(),admin:counts(),unknown:counts()};
 const seen=new Set<string>();let invalidDates=0;
 for(const b of bookings){
  if(!b.id||seen.has(b.id))continue;seen.add(b.id);
  const date=new Date(b.bookingDate);if(!b.bookingDate||Number.isNaN(date.getTime())){invalidDates++;continue;}
  const day=vnDay(date);if(day<start||day>end)continue;
  const g=groups[bookingChannel(b)];g.records++;
  if(b.type==="private_charter"&&!b.ticketCode){g.quotes++;continue;}
  if(!b.ticketCode){g.other++;continue;}
  g.tickets++;
  if(["confirmed","completed","success"].includes(b.status))g.confirmed++;
  if(["completed","success"].includes(b.status))g.completed++;
  if(b.status==="cancelled")g.cancelled++;
 }
 return {start,end,groups,invalidDates};
}
