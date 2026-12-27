import { z } from "zod";
import { withUser, invalid } from "@/lib/account-api";
import { getPractice } from "@/db/practice";
export async function GET(request:Request,{params}:{params:Promise<{id:string}>}) {
  return withUser(request,async user=>{
    const {id}=await params;
    if(!z.uuid().safeParse(id).success) return invalid();
    const session=await getPractice(user,id);
    if(!session) return Response.json({error:"Interview not found."},{status:404});
    if(session.evaluations.length!==session.questions.length)
      return Response.json({error:"Interview is incomplete."},{status:409});
    return Response.json(session);
  });
}
