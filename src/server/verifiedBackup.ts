import {createDecipheriv,createHash} from "node:crypto";
/** Validate authenticated ciphertext and its original payload, without filling missing fields from defaults. */
export function inspectBackupEnvelope(bytes:Buffer,key:Buffer){
 const envelope=JSON.parse(bytes.toString("utf8"));
 if(envelope?.version!==1||envelope.algorithm!=="aes-256-gcm"||typeof envelope.iv!=="string"||typeof envelope.tag!=="string"||typeof envelope.data!=="string")throw Error("Invalid backup envelope");
 const iv=Buffer.from(envelope.iv,"base64"),tag=Buffer.from(envelope.tag,"base64");
 if(iv.length!==12||tag.length!==16)throw Error("Invalid backup authentication");
 const decipher=createDecipheriv("aes-256-gcm",key,iv);decipher.setAuthTag(tag);
 const data=JSON.parse(Buffer.concat([decipher.update(Buffer.from(envelope.data,"base64")),decipher.final()]).toString("utf8"));
 const object=(v:unknown)=>!!v&&typeof v==="object"&&!Array.isArray(v);
 if(!object(data)||!object(data.bookings)||!object(data.limousineConfig)||!Array.isArray(data.transactions)||!Array.isArray(data.debts)||Object.hasOwn(data,"adminAuth")||Object.hasOwn(data,"durablePush"))throw Error("Invalid backup payload");
 return {bytes:bytes.length,sha256:createHash("sha256").update(bytes).digest("hex")};
}
