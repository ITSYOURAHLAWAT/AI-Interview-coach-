import { z } from "zod";
import { withUser, jsonBody, invalid } from "@/lib/account-api";
import { updatePlan, deletePlan } from "@/db/plans";
type Context={params:Promise<{id:string}>};
export async function PATCH(request:Request,{params}:Context) {
  return withUser(request,async user=>{
    const {id}=await params;
    const body=z.object({day:z.number().int().min(1).max(14),done:z.boolean()}).safeParse(await jsonBody(request));
    if(!z.uuid().safeParse(id).success || !body.success) return invalid();
    return Response.json(await updatePlan(user,id,body.data.day,body.data.done));
  });
}
export async function DELETE(request:Request,{params}:Context) {
  return withUser(request,async user=>{
    const {id}=await params;
    if(!z.uuid().safeParse(id).success) return invalid();
    await deletePlan(user,id);return Response.json({ok:true});
  });
}
