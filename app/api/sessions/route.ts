import { freeConfigSchema } from "@/lib/domain";
import { reserveInterview } from "@/lib/usage";
import { withUser, jsonBody, invalid } from "@/lib/account-api";
import { createPractice, readPractices } from "@/db/practice";
export const dynamic="force-dynamic";
export async function GET(request:Request) {
  return withUser(request,async id=>{
    const status=new URL(request.url).searchParams.get("status")??"completed";
    if(status!=="completed" && status!=="in_progress") return invalid();
    return Response.json(await readPractices(id,undefined,status));
  });
}
export async function POST(request:Request) {
  return withUser(request,async id=>{
    const parsed=freeConfigSchema.safeParse(await jsonBody(request));
    if(!parsed.success) return invalid();
    await reserveInterview(request,"user:"+id);
    return Response.json(await createPractice(id,parsed.data),{status:201});
  });
}
