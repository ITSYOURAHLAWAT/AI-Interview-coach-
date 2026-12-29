import { createHash, randomBytes } from "node:crypto";
import { sql } from "drizzle-orm";
import { database } from "@/db";
import { rateLimits } from "@/db/schema";
import { PracticeError } from "./errors";

export function settingLimit(name:string,fallback:number) {
  const raw=process.env[name];
  if(!raw) return fallback;
  const value=Number(raw);
  if(!Number.isSafeInteger(value) || value<1 || value>1000000)
    throw new PracticeError(503,"Usage limits are not configured correctly.");
  return value;
}
export const hashIdentity=(value:string)=>createHash("sha256").update(value).digest("hex");
export function guestIdentity(request:Request) {
  const cookie=request.headers.get("cookie")?.split(";").map(s=>s.trim())
    .find(s=>s.startsWith("interview_guest="))?.slice("interview_guest=".length);
  return cookie && /^[a-f0-9]{64}$/.test(cookie)?hashIdentity(cookie):null;
}
export function newGuestToken() { return randomBytes(32).toString("hex"); }

// A single atomic PostgreSQL upsert makes the cap effective across instances.
export async function takeDailyAllowance(scope:string,identity:string,limit:number) {
  const now=new Date();
  const end=new Date(Date.UTC(now.getUTCFullYear(),now.getUTCMonth(),now.getUTCDate()+1));
  const key="daily:"+scope+":"+hashIdentity(identity+":"+end.toISOString());
  try {
    const rows=await database().insert(rateLimits).values({key,count:1,expiresAt:end})
      .onConflictDoUpdate({target:rateLimits.key,set:{count:sql`${rateLimits.count} + 1`},
        setWhere:sql`${rateLimits.count} < ${limit}`}).returning({count:rateLimits.count});
    if(!rows.length) throw new PracticeError(429,"Daily usage limit reached. Please try again after midnight UTC.");
  } catch(error) {
    if(error instanceof PracticeError) throw error;
    throw new PracticeError(503,"Usage tracking is unavailable. Please try again later.");
  }
}
export async function reserveInterview(request:Request,identity:string) {
  await takeDailyAllowance("interview",identity,settingLimit("FREE_INTERVIEWS_PER_DAY",3));
  if(process.env.TRUST_PROXY_HEADERS==="true" && identity.startsWith("guest:")) {
    const ip=request.headers.get("x-forwarded-for")?.split(",")[0].trim();
    if(!ip) throw new PracticeError(503,"Client identification is unavailable.");
    await takeDailyAllowance("guest-ip",ip,settingLimit("FREE_GUEST_IP_INTERVIEWS_PER_DAY",10));
  }
}
export async function reserveAiCall() {
  try { await takeDailyAllowance("ai","global",settingLimit("AI_DAILY_CALL_LIMIT",200)); }
  catch(error) {
    if(error instanceof PracticeError && error.status===429)
      throw new PracticeError(429,"AI practice has reached its daily capacity. Please try again after midnight UTC.");
    throw error;
  }
}
