import { withUser } from "@/lib/account-api";
import { readPractices } from "@/db/practice";
import { practiceRecommendations } from "@/lib/analytics";
export async function GET(request:Request) {
  return withUser(request,async user=>{
    return Response.json(practiceRecommendations(await readPractices(user)));
  });
}
