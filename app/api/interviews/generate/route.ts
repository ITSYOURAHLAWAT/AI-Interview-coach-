import { NextResponse } from "next/server";
import { freeConfigSchema } from "@/lib/domain";
import { aiEnabled } from "@/lib/ai";
import { rateLimit } from "@/lib/rate-limit";
import { readJson } from "@/lib/body";
import { PracticeError } from "@/lib/errors";
import { startGuest } from "@/lib/guest-practice";
export async function POST(request:Request) {
  try {
    if(aiEnabled()) { const limited=await rateLimit(request,undefined,60);if(limited) return limited; }
    const parsed=freeConfigSchema.safeParse(await readJson(request));
    if(!parsed.success) return Response.json({error:"Free interviews require exactly 3 questions."},{status:400});
    if(parsed.data.resumeId || parsed.data.jobDescriptionId || parsed.data.adaptive)
      return Response.json({error:"Sign in to use personalized or adaptive interviews."},{status:403});
    const {session,token}=await startGuest(request,parsed.data);
    const response=NextResponse.json(session);
    if(token) response.cookies.set("interview_guest",token,{httpOnly:true,sameSite:"lax",path:"/",
      secure:process.env.NODE_ENV==="production",maxAge:60*60*24*365});
    return response;
  } catch(error) {
    if(error instanceof PracticeError) return Response.json({error:error.message},{status:error.status});
    return Response.json({error:"Question generation failed. Please try again."},{status:502});
  }
}
