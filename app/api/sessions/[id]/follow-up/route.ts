import { z } from "zod";
import { withUser, jsonBody, invalid } from "@/lib/account-api";
import { preparationSchema } from "@/lib/advanced-domain";
import { preparePractice } from "@/db/practice";
export async function POST(request:Request,{params}:{params:Promise<{id:string}>}) {
  return withUser(request,async user=>{
    const {id}=await params;
    const body=preparationSchema.safeParse(await jsonBody(request));
    if(!z.uuid().safeParse(id).success || !body.success) return invalid();
    return Response.json(await preparePractice(user,id,body.data.position,body.data.kind));
  });
}
