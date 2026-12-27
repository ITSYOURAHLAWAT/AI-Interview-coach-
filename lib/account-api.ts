import { currentUser, authConfigured, unavailable, unauthorized, serviceError } from "./auth";
import { PracticeError } from "@/db/practice";
import { rateLimit } from "./rate-limit";
import { readJson } from "./body";
export async function withUser(request:Request,fn:(id:string)=>Promise<Response>) {
  const start=Date.now();
  const response=await handleUser(request,fn);
  if(process.env.LOG_REQUEST_METRICS==="true")
    console.info(JSON.stringify({event:"account_request",method:request.method,status:response.status,durationMs:Date.now()-start}));
  return response;
}
async function handleUser(request:Request,fn:(id:string)=>Promise<Response>) {
  if(!authConfigured()) return unavailable();
  const origin=request.headers.get("origin");
  const expected=new URL(process.env.BETTER_AUTH_URL || "http://localhost:3000").origin;
  if(request.method!=="GET" && origin && origin!==expected)
    return Response.json({error:"Invalid request origin."},{status:403});
  try {
    const user=await currentUser(request);
    if(!user) return unauthorized();
    if(request.method!=="GET") {
      const limited=await rateLimit(request,user.id);
      if(limited) return limited;
    }
    return await fn(user.id);
  } catch(error) {
    if(error instanceof PracticeError) return Response.json({error:error.message},{status:error.status});
    if(process.env.NODE_ENV==="production") console.error(JSON.stringify({event:"account_api_failure",method:request.method}));
    return serviceError();
  }
}
export async function jsonBody(request:Request):Promise<unknown> {
  return readJson(request);
}
export function invalid() {
  return Response.json({error:"Invalid request."},{status:400});
}
