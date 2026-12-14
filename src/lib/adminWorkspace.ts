import {normalizeSearch} from "./travelSearch.ts";
export type AdminSearchModule={id:string;name:string;shortName:string;description:string;keywords:string[]};
export function matchesAdminModule(m:AdminSearchModule,query:string){
 const text=normalizeSearch([m.name,m.shortName,m.description,...m.keywords].join(" "));
 return normalizeSearch(query).split(" ").filter(Boolean).every(t=>text.includes(t));
}
export const ADMIN_RECENT_KEY="qt-admin-recent-modules-v3";
export function recentAdminModules(value:unknown,allowed:string[],current?:string):string[]{
 const list=Array.isArray(value)?value:[];
 return [...new Set([current,...list].filter((id):id is string=>typeof id==="string"&&allowed.includes(id)))].slice(0,6);
}
