// Published appearance is separate from settlement and ticket payment credentials.
export const FALLBACK_SOCIAL_IMAGE="/og-mocchau-travel-20261214.jpg";
export const DEFAULT_PUBLIC_PHONE="0971050324";
export function publicContact(raw:{hotline?:unknown;zaloUrl?:unknown;messengerUrl?:unknown}){
 const input=typeof raw.hotline==="string"?raw.hotline.trim():"";
 const digits=input.replace(/[ .()-]/g,"");
 const phone=/^(?:0[0-9]{9}|\+84[0-9]{9})$/.test(digits)?digits:DEFAULT_PUBLIC_PHONE;
 const display=phone===digits&&input?input:DEFAULT_PUBLIC_PHONE;
 const trusted=(value:unknown,hosts:string[])=>{
  if(typeof value!=="string")return "";
  try{const u=new URL(value);return u.protocol==="https:"&&hosts.includes(u.hostname)&&!u.username&&!u.password&&!u.port&&u.pathname!=="/"?u.href:""}catch{return ""}
 };
 return {phone,display,zalo:trusted(raw.zaloUrl,["zalo.me"])||"https://zalo.me/"+DEFAULT_PUBLIC_PHONE,messenger:trusted(raw.messengerUrl,["m.me","www.messenger.com","messenger.com"])};
}
export function isSocialImageRef(value:unknown):value is string{
 return typeof value==="string"&&/^\/api\/site-media\/cms_image_[a-f0-9]{64}$/.test(value);
}
export function validSocialJpeg(value:unknown){
 if(typeof value!=="string"||value.length>170000)return false;
 return /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(value);
}
