import { createHash } from "node:crypto";
import { lt, sql } from "drizzle-orm";
import { database } from "@/db";
import { rateLimits } from "@/db/schema";
const memory=new Map<string,{count:number;expires:number}>();
export async function rateLimit(request:Request,userId?:string,limit=30):Promise<Response|null> {
  const now=Date.now(), windowMs=60000, expires=(Math.floor(now/windowMs)+1)*windowMs;
  const address=process.env.TRUST_PROXY_HEADERS==="true"
    ? request.headers.get("x-forwarded-for")?.split(",")[0].trim() || "unknown" : "shared";
  const identity=userId?"user:"+userId:"guest:"+address;
  const key=createHash("sha256").update(identity+":"+expires).digest("hex");
  let count:number;
  if(process.env.DATABASE_URL) {
    const db=database();
    const [row]=await db.insert(rateLimits).values({key,count:1,expiresAt:new Date(expires)})
      .onConflictDoUpdate({target:rateLimits.key,set:{count:sql`${rateLimits.count} + 1`}}).returning({count:rateLimits.count});
    count=row.count;
    if(count===1 && Math.random()<0.02) await db.delete(rateLimits).where(lt(rateLimits.expiresAt,new Date(now)));
  } else {
    for(const [k,v] of memory) if(v.expires<=now) memory.delete(k);
    if(memory.size>10000) return Response.json({error:"Service is busy."},{status:503});
    const item=memory.get(key)??{count:0,expires};item.count++;memory.set(key,item);count=item.count;
  }
  return count>limit?Response.json({error:"Too many requests. Please try again shortly."},{
    status:429,headers:{"Retry-After":String(Math.max(1,Math.ceil((expires-now)/1000)))}
  }):null;
}
