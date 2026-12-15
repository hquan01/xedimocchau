import React,{useEffect,useState} from "react";
import {readPlanPhoto} from "../lib/travelPlanLocal";
export default function PlanLocalPhoto({photoId,legacyUrl,alt,className}:{photoId?:string;legacyUrl?:string;alt:string;className?:string}){
 const [url,setUrl]=useState("");useEffect(()=>{let live=true,objectUrl="";setUrl("");if(photoId)readPlanPhoto(photoId).then(blob=>{if(blob&&live){objectUrl=URL.createObjectURL(blob);setUrl(objectUrl);}}).catch(()=>{});return()=>{live=false;if(objectUrl)URL.revokeObjectURL(objectUrl);};},[photoId]);
 const src=photoId?url:legacyUrl;if(!src)return <div className={"grid place-items-center text-xs text-stone-500 bg-stone-100 "+(className||"")}>Chưa có ảnh trên thiết bị</div>;
 return <img src={src} alt={alt} loading="lazy" decoding="async" className={className}/>;
}
