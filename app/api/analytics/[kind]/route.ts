import { withUser, invalid } from "@/lib/account-api";
import { readPractices } from "@/db/practice";
import { analytics } from "@/lib/analytics";
export async function GET(request:Request,{params}:{params:Promise<{kind:string}>}) {
  return withUser(request,async user=>{
    const {kind}=await params;
    if(!["overview","topics","progress"].includes(kind)) return invalid();
    const stats=analytics(await readPractices(user));
    return Response.json(kind==="topics"?stats.topics:kind==="progress"?stats.progression:stats);
  });
}
