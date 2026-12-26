import {createSign,createHash,randomBytes,timingSafeEqual} from "node:crypto";
import {pageOpportunities} from "../lib/seoGrowth.ts";
const ROOT="https://www.googleapis.com/webmasters/v3/sites/";
const SITEMAP="https://xedimocchau.com/sitemap.xml";
const PT="America/Los_Angeles";
type GscRow={keys?:string[];clicks:number;impressions:number;ctr:number;position:number};
type GscMetrics={clicks:number;impressions:number;ctr:number|null;position:number|null};
type GscResult={rows?:GscRow[]};
type Credential={client_email:string;private_key:string};
export function searchConsoleRange(days:7|28|90,now=new Date()){
 const end=new Intl.DateTimeFormat("sv-SE",{timeZone:PT,year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date(now.getTime()-3*86400000));
 const shift=(d:string,n:number)=>new Date(Date.parse(d+"T00:00:00Z")+n*86400000).toISOString().slice(0,10);
 const start=shift(end,1-days);return {start,end,previousStart:shift(start,-days),previousEnd:shift(start,-1)};
}
export function searchConsoleMetrics(row?:GscRow):GscMetrics{
 if(!row)return {clicks:0,impressions:0,ctr:null,position:null};
 const clicks=Number(row.clicks),impressions=Number(row.impressions);
 if(!Number.isFinite(clicks)||clicks<0||!Number.isFinite(impressions)||impressions<0)throw Error("invalid-report");
 return {clicks,impressions,ctr:impressions>0&&Number.isFinite(row.ctr)?row.ctr:null,position:impressions>0&&Number.isFinite(row.position)?row.position:null};
}
export function mergeKeywordRanks(current:GscRow[],previous:GscRow[]){
 const old=new Map(previous.filter(r=>r.keys?.[0]).map(r=>[r.keys![0],searchConsoleMetrics(r)]));
 return current.filter(r=>r.keys?.[0]).map(r=>{const query=r.keys![0],metrics=searchConsoleMetrics(r),prior=old.get(query);return {query,...metrics,previousPosition:prior?.position??null,positionGain:metrics.position!==null&&prior?.position!=null?prior.position-metrics.position:null};});
}
function credentials():Credential|null{
 if(!process.env.GSC_SERVICE_ACCOUNT_JSON)return null;
 try{const data=JSON.parse(process.env.GSC_SERVICE_ACCOUNT_JSON);if(data.type!=="service_account"||typeof data.client_email!=="string"||!data.client_email.endsWith(".iam.gserviceaccount.com")||typeof data.private_key!=="string")throw Error();return {client_email:data.client_email,private_key:data.private_key};}catch{throw Error("invalid-credentials");}
}
function property(){const value=process.env.GSC_PROPERTY||"sc-domain:xedimocchau.com";if(!["sc-domain:xedimocchau.com","https://xedimocchau.com/"].includes(value))throw Error("invalid-property");return value;}
async function accessToken(credential:Credential,write=false){
 const now=Math.floor(Date.now()/1000),encode=(v:unknown)=>Buffer.from(JSON.stringify(v)).toString("base64url");
 const body=encode({alg:"RS256",typ:"JWT"})+"."+encode({iss:credential.client_email,scope:"https://www.googleapis.com/auth/webmasters"+(write?"":".readonly"),aud:"https://oauth2.googleapis.com/token",iat:now,exp:now+3600});
 const signature=createSign("RSA-SHA256").update(body).end().sign(credential.private_key,"base64url");
 const r=await fetch("https://oauth2.googleapis.com/token",{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},body:new URLSearchParams({grant_type:"urn:ietf:params:oauth:grant-type:jwt-bearer",assertion:body+"."+signature}),signal:AbortSignal.timeout(10000)});
 if(!r.ok)throw Error("google-auth-failed");const data=await r.json();if(typeof data.access_token!=="string")throw Error("google-auth-failed");return data.access_token as string;
}
async function google(url:string,token:string,init:RequestInit={}){
 const r=await fetch(url,{...init,headers:{Authorization:"Bearer "+token,"Content-Type":"application/json"},signal:AbortSignal.timeout(12000)});
 if(!r.ok)throw Error(r.status===403||r.status===401?"google-permission":r.status===429?"google-quota":r.status===404?"google-not-found":"google-unavailable");
 return r;
}
async function query(token:string,site:string,startDate:string,endDate:string,dimensions:string[],rowLimit=1000){
 const r=await google(ROOT+encodeURIComponent(site)+"/searchAnalytics/query",token,{method:"POST",body:JSON.stringify({startDate,endDate,type:"web",dataState:"final",dimensions,rowLimit})});
 const data=await r.json() as GscResult;return Array.isArray(data.rows)?data.rows:[];
}
// Exact URL filters, not a truncated top-query report. Absence of rows is not evidence of indexing.
export async function getLifecyclePageMetrics(url:string,loadRefresh:()=>Promise<string|null>){
 const u=new URL(url);if(u.origin!=="https://xedimocchau.com"||!/^\/(cam-nang\/[^/]+|kham-pha\/(explore|destinations)\/[^/]+)$/.test(u.pathname)||u.search||u.hash||u.username||u.password)throw Error("invalid-page");
 const oauth=oauthConfigured(),credential=oauth?null:credentials(),refresh=oauth?await loadRefresh():null;
 if(!credential&&!refresh)throw Error("not-configured");
 const token=refresh?await refreshOAuthToken(refresh):await accessToken(credential!);
 const range=searchConsoleRange(90);
 const r=await google(ROOT+encodeURIComponent(property())+"/searchAnalytics/query",token,{method:"POST",body:JSON.stringify({startDate:range.previousStart,endDate:range.end,type:"web",dataState:"final",dimensions:["page"],dimensionFilterGroups:[{filters:[{dimension:"page",operator:"equals",expression:url}]}],rowLimit:10})});
 const data=await r.json() as GscResult;
 if(data.rows!==undefined&&!Array.isArray(data.rows))throw Error("invalid-report");
 if((data.rows||[]).some(row=>row.keys?.[0]!==url))throw Error("invalid-report");
 return {...searchConsoleMetrics(data.rows?.[0]),start:range.previousStart,end:range.end,observed:!!data.rows?.length};
}
async function fetchReport(days:7|28|90,loadRefresh?:()=>Promise<string|null>){
 const range=searchConsoleRange(days),oauth=oauthConfigured();
 const credential=oauth?null:credentials();
 const refresh=oauth&&loadRefresh?await loadRefresh():null;
 if(!credential&&!refresh)return {enabled:false as const,reason:oauth?"oauth-connect-required":"not-configured",...range};
 const site=property(),token=refresh?await refreshOAuthToken(refresh):await accessToken(credential!);
 const [total,prior,keywords,oldKeywords,daily,sitemap,pageRows]=await Promise.all([
  query(token,site,range.start,range.end,[],1),query(token,site,range.previousStart,range.previousEnd,[],1),
  query(token,site,range.start,range.end,["query"],1000),query(token,site,range.previousStart,range.previousEnd,["query"],1000),
  query(token,site,range.start,range.end,["date"],100),
  google(ROOT+encodeURIComponent(site)+"/sitemaps/"+encodeURIComponent(SITEMAP),token).then(r=>r.json()).then(s=>({status:"submitted",lastSubmitted:s.lastSubmitted||null,lastDownloaded:s.lastDownloaded||null,errors:Number(s.errors)||0,warnings:Number(s.warnings)||0,isPending:s.isPending===true})).catch(e=>({status:e instanceof Error&&e.message==="google-not-found"?"not-found":"unavailable"})),
  query(token,site,range.start,range.end,["query","page"],1000).catch(()=>null)
 ]);
 return {enabled:true as const,property:site,...range,generatedAt:new Date().toISOString(),totals:searchConsoleMetrics(total[0]),previous:searchConsoleMetrics(prior[0]),keywords:mergeKeywordRanks(keywords,oldKeywords),daily:daily.filter(r=>r.keys?.[0]).map(r=>({day:r.keys![0],...searchConsoleMetrics(r)})),sitemap,pageOpportunityStatus:pageRows===null?"unavailable" as const:"available" as const,pageOpportunities:pageOpportunities(pageRows||[]),allowSubmit:!oauth&&process.env.GSC_ALLOW_SITEMAP_SUBMIT==="true",limit:1000};
}
type Report=Awaited<ReturnType<typeof fetchReport>>;
const cache=new Map<number,{until:number;report:Report}>(),pending=new Map<number,Promise<Report>>();
export async function getSearchConsoleReport(days:7|28|90,loadRefresh?:()=>Promise<string|null>){
 const existing=cache.get(days);if(existing&&existing.until>Date.now())return existing.report;
 const inFlight=pending.get(days);if(inFlight)return inFlight;
 const promise=fetchReport(days,loadRefresh).then(report=>{if(report.enabled)cache.set(days,{until:Date.now()+6*3600000,report});return report;}).finally(()=>pending.delete(days));
 pending.set(days,promise);return promise;
}
export async function submitSearchConsoleSitemap(){
 if(oauthConfigured()||process.env.GSC_ALLOW_SITEMAP_SUBMIT!=="true")throw Error("submit-disabled");
 const credential=credentials();if(!credential)throw Error("not-configured");
 const site=property(),token=await accessToken(credential,true);
 await google(ROOT+encodeURIComponent(site)+"/sitemaps/"+encodeURIComponent(SITEMAP),token,{method:"PUT"});
 cache.clear();return {submitted:true,sitemap:SITEMAP};
}
export function searchConsoleError(e:unknown){
 const code=e instanceof Error?e.message:"";
 return ["invalid-credentials","invalid-property","google-auth-failed","google-permission","google-quota","google-unavailable","google-not-found","submit-disabled","not-configured","oauth-connect-required","oauth-expired","oauth-invalid-scope","oauth-invalid-state","oauth-no-refresh","oauth-storage"].includes(code)?code:"temporarily-unavailable";
}

const OAUTH_REDIRECT="https://xedimocchau.com/api/admin/search-console/oauth/callback";
const READ_SCOPE="https://www.googleapis.com/auth/webmasters.readonly";
export function oauthConfigured(){return !!(process.env.GSC_CLIENT_ID?.trim()&&process.env.GSC_CLIENT_SECRET?.trim());}
function oauthClient(){
 const id=process.env.GSC_CLIENT_ID?.trim(),secret=process.env.GSC_CLIENT_SECRET?.trim();
 if(!id||!secret||!id.endsWith(".apps.googleusercontent.com"))throw Error("not-configured");
 return {client_id:id,client_secret:secret};
}
export type OAuthState={nonce:string;verifier:string;owner:string;expiresAt:number};
export function newOAuthState(owner:string,now=Date.now()):OAuthState{
 return {nonce:randomBytes(32).toString("base64url"),verifier:randomBytes(48).toString("base64url"),owner,expiresAt:now+600000};
}
export function validOAuthState(value:unknown,nonce:unknown,owner:string,now=Date.now()):value is OAuthState{
 if(!value||typeof value!=="object"||typeof nonce!=="string"||!owner)return false;
 const v=value as OAuthState;
 return typeof v.nonce==="string"&&v.nonce.length===43&&nonce.length===43&&timingSafeEqual(Buffer.from(v.nonce),Buffer.from(nonce))&&typeof v.verifier==="string"&&/^[A-Za-z0-9_-]{43,128}$/.test(v.verifier)&&v.owner===owner&&Number.isFinite(v.expiresAt)&&v.expiresAt>now&&v.expiresAt<=now+600000;
}
export function oauthAuthorizationUrl(state:OAuthState){
 const {client_id}=oauthClient();
 return "https://accounts.google.com/o/oauth2/v2/auth?"+new URLSearchParams({client_id,redirect_uri:OAUTH_REDIRECT,response_type:"code",scope:READ_SCOPE,access_type:"offline",prompt:"consent",state:state.nonce,code_challenge:createHash("sha256").update(state.verifier).digest("base64url"),code_challenge_method:"S256",login_hint:state.owner}).toString();
}
async function oauthExchange(params:Record<string,string>){
 const r=await fetch("https://oauth2.googleapis.com/token",{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},body:new URLSearchParams({...oauthClient(),...params}),signal:AbortSignal.timeout(10000)});
 const data=await r.json().catch(()=>({}));
 if(!r.ok)throw Error(data.error==="invalid_grant"?"oauth-expired":"google-auth-failed");
 if(typeof data.access_token!=="string"||!data.access_token)throw Error("google-auth-failed");
 if(typeof data.scope==="string"&&!data.scope.split(/\s+/).includes(READ_SCOPE))throw Error("oauth-invalid-scope");
 return data as {access_token:string;refresh_token?:string;scope?:string};
}
export async function exchangeOAuthCode(code:string,state:OAuthState){
 if(!code||code.length>4096)throw Error("oauth-invalid-state");
 const result=await oauthExchange({code,code_verifier:state.verifier,grant_type:"authorization_code",redirect_uri:OAUTH_REDIRECT});
 if(!result.refresh_token)throw Error("oauth-no-refresh");
 if(typeof result.scope!=="string"||!result.scope.split(/\s+/).includes(READ_SCOPE))throw Error("oauth-invalid-scope");
 const response=await google(ROOT+encodeURIComponent(property()),result.access_token);
 const site=await response.json();
 if(site.siteUrl!==property()||site.permissionLevel==="siteUnverifiedUser")throw Error("google-permission");
 return result.refresh_token;
}
async function refreshOAuthToken(refresh_token:string){return (await oauthExchange({refresh_token,grant_type:"refresh_token"})).access_token;}
export function clearSearchConsoleCache(){cache.clear();}
