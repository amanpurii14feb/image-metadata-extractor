import {createHmac,timingSafeEqual} from "node:crypto";
import {cookies} from "next/headers";
import {db,withDbRetry} from "./db";

const COOKIE_NAME="metascope_session";
function secret(){const value=process.env.AUTH_SECRET;if(!value||value.length<32)throw new Error("AUTH_SECRET must be at least 32 characters");return value}
function signature(id:string){return createHmac("sha256",secret()).update(id).digest("base64url")}

export async function createSession(userId:string){const jar=await cookies();jar.set(COOKIE_NAME,`${userId}.${signature(userId)}`,{httpOnly:true,sameSite:"lax",secure:process.env.NODE_ENV==="production",path:"/",maxAge:60*60*24*30})}
export async function clearSession(){const jar=await cookies();jar.delete(COOKIE_NAME)}
export async function getCurrentUser(){const value=(await cookies()).get(COOKIE_NAME)?.value;if(!value)return null;const index=value.lastIndexOf(".");if(index<1)return null;const id=value.slice(0,index),provided=value.slice(index+1),expected=signature(id);if(provided.length!==expected.length||!timingSafeEqual(Buffer.from(provided),Buffer.from(expected)))return null;return withDbRetry(()=>db.user.findUnique({where:{id},select:{id:true,name:true,email:true,role:true}}))}
