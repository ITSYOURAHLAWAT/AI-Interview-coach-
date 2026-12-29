import { z } from "zod";
import { aiEnabled } from "@/lib/ai";
import { rateLimit } from "@/lib/rate-limit";
import { readJson } from "@/lib/body";
import { PracticeError } from "@/lib/errors";
import { answerGuest } from "@/lib/guest-practice";
const schema=z.object({sessionId:z.uuid(),position:z.number().int().min(0).max(2),answer:z.string().trim().min(1).max(12000)});
export async function POST(request:Request) {
  try {
    if(aiEnabled()) { const limited=await rateLimit(request,undefined,60);if(limited) return limited; }
    const parsed=schema.safeParse(await readJson(request));
    if(!parsed.success) return Response.json({error:"A valid interview and answer are required."},{status:400});
    const {sessionId,position,answer}=parsed.data;
    return Response.json(await answerGuest(request,sessionId,position,answer));
  } catch(error) {
    if(error instanceof PracticeError) return Response.json({error:error.message},{status:error.status});
    return Response.json({error:"Evaluation failed. Please try again."},{status:502});
  }
}
