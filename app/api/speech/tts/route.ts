import { z } from "zod";
import { withUser, jsonBody, invalid } from "@/lib/account-api";
import { speakText } from "@/lib/advanced-ai";
import { aiEnabled } from "@/lib/ai";
import { PracticeError } from "@/lib/errors";
export async function POST(request:Request) {
  return withUser(request,async ()=>{
    if(!aiEnabled()) throw new PracticeError(503,"Configure Gemini to enable spoken questions.");
    const body=z.object({text:z.string().trim().min(1).max(1000)}).safeParse(await jsonBody(request));
    if(!body.success) return invalid();
    try {
      const audio=await speakText(body.data.text);
      return new Response(new Uint8Array(audio),{headers:{"Content-Type":"audio/wav","Cache-Control":"no-store"}});
    } catch(error) { if(error instanceof PracticeError) throw error; throw new PracticeError(502,"Speech generation failed."); }
  });
}
