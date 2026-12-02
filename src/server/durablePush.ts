import {generateVAPIDKeys,sendNotification} from "web-push";
import {randomBytes} from "node:crypto";
import type {PushSubscriptionRecord} from "../types";
import type {AdminPushPayload} from "./pushService";
export interface PushKeys {publicKey:string;privateKey:string;subject:string}
export interface DurableSubscription extends PushSubscriptionRecord {owner:string}
export interface DurablePushState {keys?:PushKeys;subscriptions:DurableSubscription[]}
export function makePushKeys():PushKeys{return {...generateVAPIDKeys(),subject:"mailto:hquansl001@gmail.com"}}
export function validPushEndpoint(value:unknown):value is string{
 if(typeof value!=="string"||value.length>2048)return false;
 try{const u=new URL(value);return u.protocol==="https:"&&!u.username&&!u.password&&!u.port&&!u.hash&&(
 ["fcm.googleapis.com","updates.push.services.mozilla.com","web.push.apple.com","notify.windows.com","push.services.mozilla.com"].includes(u.hostname)||
 u.hostname.endsWith(".push.apple.com")||u.hostname.endsWith(".notify.windows.com")
 )}catch{return false}
}
export function makeSubscription(owner:string,input:any,deviceLabel:unknown,existing:DurableSubscription[]):DurableSubscription{
 const endpoint=input?.endpoint,p256dh=input?.keys?.p256dh,auth=input?.keys?.auth;
 if(!validPushEndpoint(endpoint)||typeof p256dh!=="string"||typeof auth!=="string"||!/^[A-Za-z0-9_-]+={0,2}$/.test(p256dh)||!/^[A-Za-z0-9_-]+={0,2}$/.test(auth)||Buffer.from(p256dh,"base64url").length!==65||Buffer.from(auth,"base64url").length!==16)throw Object.assign(new Error("Thiết bị nhận thông báo không hợp lệ."),{statusCode:400});
 const prior=existing.find(s=>s.endpoint===endpoint);
 if(prior&&prior.owner!==owner)throw Object.assign(new Error("Thiết bị đã đăng ký cho tài khoản khác. Hãy hủy đăng ký cũ trên thiết bị trước."),{statusCode:409});
 if(!prior&&existing.filter(s=>s.owner===owner).length>=10)throw Object.assign(new Error("Đã đạt giới hạn 10 thiết bị. Hãy bỏ thiết bị cũ."),{statusCode:409});
 return {id:prior?.id||"push_"+randomBytes(12).toString("hex"),owner,endpoint,keys:{p256dh,auth},deviceLabel:typeof deviceLabel==="string"?deviceLabel.trim().slice(0,80)||"Thiết bị":"Thiết bị",createdAt:prior?.createdAt||new Date().toISOString()};
}
export async function deliverPush(keys:PushKeys,subs:DurableSubscription[],payload:AdminPushPayload){
 const results=await Promise.all(subs.filter(s=>validPushEndpoint(s.endpoint)).map(async s=>{
  try{await sendNotification({endpoint:s.endpoint,keys:s.keys},JSON.stringify({title:payload.title,message:payload.message,tag:payload.tag||"qt-alert",url:payload.url||"/member"}),{TTL:3600,timeout:3500,vapidDetails:keys});return {id:s.id,sent:true,expired:false}}
  catch(e:any){return {id:s.id,sent:false,expired:[404,410].includes(Number(e?.statusCode))}}
 }));
 return {attempted:results.length,sent:results.filter(r=>r.sent).length,failed:results.filter(r=>!r.sent&&!r.expired).length,removedExpired:results.filter(r=>r.expired).length,expiredIds:results.filter(r=>r.expired).map(r=>r.id)};
}
