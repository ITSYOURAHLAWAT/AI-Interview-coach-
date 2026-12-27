import { configSchema } from "@/lib/domain";
import { generateQuestions } from "@/lib/ai";
import { aiEnabled } from "@/lib/ai";
import { rateLimit } from "@/lib/rate-limit";
import { readJson } from "@/lib/body";
import { PracticeError } from "@/lib/errors";
export async function POST(request:Request) {
  try {
    if(aiEnabled()) { const limited=await rateLimit(request,undefined,60);if(limited) return limited; }
    const parsed=configSchema.safeParse(await readJson(request));
    if(!parsed.success) return Response.json({error:"Invalid interview configuration."},{status:400});
    if(parsed.data.resumeId || parsed.data.jobDescriptionId || parsed.data.adaptive)
      return Response.json({error:"Sign in to use personalized or adaptive interviews."},{status:403});
    return Response.json(await generateQuestions(parsed.data));
  } catch(error) {
    if(error instanceof PracticeError) return Response.json({error:error.message},{status:error.status});
    return Response.json({error:"Question generation failed. Check your AI configuration and try again."},{status:502});
  }
}
