import { z } from "zod";
import { withUser, invalid } from "@/lib/account-api";
import { getPractice, readPractices } from "@/db/practice";
import { analytics, practiceRecommendations } from "@/lib/analytics";
import { average } from "@/lib/domain";
export async function GET(request:Request,{params}:{params:Promise<{id:string}>}) {
  return withUser(request,async user=>{
    const {id}=await params;
    if(!z.uuid().safeParse(id).success) return invalid();
    const session=await getPractice(user,id);
    if(!session) return Response.json({error:"Report not found."},{status:404});
    if(session.evaluations.length!==session.questions.length)
      return Response.json({error:"Interview is incomplete."},{status:409});
    const history=await readPractices(user);
    const stats=analytics(history);
    const ranked=session.evaluations.map((e,i)=>({position:i,topic:session.questions[i].topic,score:e.score,
      suggestions:e.suggestions})).sort((a,b)=>a.score-b.score);
    return Response.json({session,score:average(session.evaluations.map(e=>e.score)),
      strongest:ranked.at(-1),needsPractice:ranked[0],progression:stats.progression,
      recurring:stats.recurring,recommendations:practiceRecommendations(history)});
  });
}
