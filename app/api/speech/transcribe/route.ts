import { withUser, invalid } from "@/lib/account-api";
import { boundedForm } from "@/lib/uploads";
import { transcribeAudio } from "@/lib/advanced-ai";
import { aiEnabled } from "@/lib/ai";
import { PracticeError } from "@/lib/errors";
export async function POST(request:Request) {
  return withUser(request,async ()=>{
    if(!aiEnabled()) throw new PracticeError(503,"Configure Gemini to enable transcription.");
    const form=await boundedForm(request,4_100_000);
    const file=form.get("audio");
    if(!(file instanceof File) || file.size>4_000_000 || !file.size ||
      !["audio/webm","audio/mp4","audio/mpeg","audio/wav","audio/ogg","audio/x-wav"].includes(file.type.split(";")[0])) return invalid();
    try { return Response.json({transcript:(await transcribeAudio(file)).slice(0,12000)}); }
    catch(error) { if(error instanceof PracticeError) throw error; throw new PracticeError(502,"Transcription failed. Please try again."); }
  });
}
