import { z } from "zod";
import { configSchema, questionSchema } from "@/lib/domain";
import { evaluateAnswer } from "@/lib/ai";
import { aiEnabled } from "@/lib/ai";
import { rateLimit } from "@/lib/rate-limit";
import { readJson } from "@/lib/body";
import { PracticeError } from "@/lib/errors";
const schema=z.object({config:configSchema,question:questionSchema,answer:z.string().trim().min(1).max(12000)});
export async function POST(request:Request) {
  try {
    if(aiEnabled()) { const limited=await rateLimit(request,undefined,60);if(limited) return limited; }
    const parsed=schema.safeParse(await readJson(request));
    if(!parsed.success) return Response.json({error:"A valid question and answer are required."},{status:400});
    const {config,question,answer}=parsed.data;
    return Response.json(await evaluateAnswer(config,question,answer));
  } catch(error) {
    if(error instanceof PracticeError) return Response.json({error:error.message},{status:error.status});
    return Response.json({error:"Evaluation failed. Please try again."},{status:502});
  }
}
