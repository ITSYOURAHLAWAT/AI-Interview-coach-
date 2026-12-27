import { z } from "zod";
import { withUser, jsonBody, invalid } from "@/lib/account-api";
import { answerPractice } from "@/db/practice";
import { transcriptSchema } from "@/lib/advanced-domain";
const input=z.object({position:z.number().int().min(0).max(9),answer:z.string().trim().min(1).max(12000),transcript:transcriptSchema.optional()});
export async function POST(request:Request,{params}:{params:Promise<{id:string}>}) {
  return withUser(request,async user=>{
    const {id}=await params;
    const body=input.safeParse(await jsonBody(request));
    if(!z.uuid().safeParse(id).success || !body.success) return invalid();
    return Response.json(await answerPractice(user,id,body.data.position,body.data.answer,body.data.transcript));
  });
}
