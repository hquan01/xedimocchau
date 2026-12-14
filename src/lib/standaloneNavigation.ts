// Public navigation stays at five destinations. Administrative access is separate.
export const PUBLIC_NAV=[{id:"home",label:"Trang chủ"},{id:"booking",label:"Đặt xe"},{id:"explore",label:"Khám phá"},{id:"map",label:"Bản đồ"},{id:"account",label:"Tài khoản"}] as const;
export type PublicNavId=typeof PUBLIC_NAV[number]["id"];
export function publicNavGroup(tab:string):PublicNavId|null{
 if(tab==="admin")return null;
 if(tab==="member")return "account";
 if(["guide","review","travel_plan","trust_check"].includes(tab))return "explore";
 return PUBLIC_NAV.some(x=>x.id===tab)?tab as PublicNavId:null;
}
export function standaloneTabFromLocation(pathname:string,hash:string,search:string){
 if(/^\/admin(?:\/|$)/.test(pathname))return "admin";
 if(/^\/member(?:\/|$)/.test(pathname))return "member";
 const q=new URLSearchParams(search);
 const tab=hash.slice(1);
 if(["account","booking","travel_plan","trust_check","explore","map","review","guide"].includes(tab))return tab;
 if(q.has("bai-viet")||/^\/cam-nang\/?$/.test(pathname))return "guide";
 if(q.get("dat-xe")==="1")return "booking";
 return "home";
}
export function standaloneTabUrl(tab:string){
 return tab==="admin"?"/admin":tab==="member"?"/member":tab==="home"?"/":"/#"+tab;
}
