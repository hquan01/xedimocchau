export function communityLink(value:unknown):{href:string;platform:"Zalo"|"Facebook"}|null{
 if(typeof value!=="string")return null;
 try{
  const u=new URL(value.trim());
  if(u.protocol!=="https:"||u.username||u.password||u.port)return null;
  if(u.hostname==="zalo.me"&&/^\/g\/[^/]+\/?$/.test(u.pathname))return {href:u.href,platform:"Zalo"};
  if(["facebook.com","www.facebook.com","m.facebook.com","web.facebook.com"].includes(u.hostname)&&(/^\/groups\/[^/]+\/?/.test(u.pathname)||/^\/share\/g\/[^/]+\/?$/.test(u.pathname)))return {href:u.href,platform:"Facebook"};
 }catch{}
 return null;
}
