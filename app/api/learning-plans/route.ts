import { withUser } from "@/lib/account-api";
import { listPlans, createPlan } from "@/db/plans";
export async function GET(request:Request) { return withUser(request,async user=>Response.json(await listPlans(user))); }
export async function POST(request:Request) { return withUser(request,async user=>Response.json(await createPlan(user),{status:201})); }
