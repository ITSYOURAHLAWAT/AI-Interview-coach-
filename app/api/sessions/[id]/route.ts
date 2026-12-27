import { z } from "zod";
import { withUser, invalid } from "@/lib/account-api";
import { getPractice, deletePractice } from "@/db/practice";
type Context={params:Promise<{id:string}>};
const missing=()=>Response.json({error:"Interview not found."},{status:404});
export async function GET(request:Request,{params}:Context) {
  return withUser(request,async user=>{
    const {id}=await params;
    if(!z.uuid().safeParse(id).success) return invalid();
    const session=await getPractice(user,id);
    return session?Response.json(session):missing();
  });
}
export async function DELETE(request:Request,{params}:Context) {
  return withUser(request,async user=>{
    const {id}=await params;
    if(!z.uuid().safeParse(id).success) return invalid();
    return await deletePractice(user,id)?Response.json({ok:true}):missing();
  });
}
