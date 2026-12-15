export function publicImage(value:unknown):string{
 if(typeof value!=="string")return "";
 const s=value.trim();if(s.startsWith("/")&&!s.startsWith("//")&&!s.includes("\\"))return s;
 if(/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(s)&&s.length<=1_000_000)return s;
 try{const u=new URL(s);return u.protocol==="https:"&&!u.username&&!u.password?s:""}catch{return ""}
}
export function externalBannerUrl(value:unknown):string{
 if(typeof value!=="string")return "";
 try{const u=new URL(value);return u.protocol==="https:"&&!u.username&&!u.password?u.href:""}catch{return ""}
}
export const HOME_BANNER_TARGETS=["guide","map","review","booking","account","explore_legacy","moc_chau_today","services","community","limousine","shared","charter","travel_plan","trust_check","motorbike","hot","combo","ticket-prices","ai","trip","explore_food","explore_play","explore_stay","explore_transport","explore_combo","explore_shopping"] as const;
export function validBannerTarget(value:unknown):boolean{
 return typeof value==="string"&&((HOME_BANNER_TARGETS as readonly string[]).includes(value)||/^article:[A-Za-z0-9_-]{1,100}$/.test(value)||!!externalBannerUrl(value));
}
