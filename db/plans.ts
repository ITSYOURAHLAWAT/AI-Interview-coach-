import { and, desc, eq } from "drizzle-orm";
import { database } from "./index";
import { learningPlans } from "./schema";
import { readPractices } from "./practice";
import { generatePlan } from "@/lib/advanced-ai";
import { PracticeError } from "@/lib/errors";
export async function listPlans(userId:string) {
  return database().select().from(learningPlans).where(eq(learningPlans.userId,userId)).orderBy(desc(learningPlans.createdAt));
}
export async function createPlan(userId:string) {
  const sessions=await readPractices(userId);
  if(!sessions.length) throw new PracticeError(400,"Complete an interview before creating a learning plan.");
  let plan:Awaited<ReturnType<typeof generatePlan>>;
  try { plan=await generatePlan(sessions); } catch(error) { if(error instanceof PracticeError) throw error; throw new PracticeError(502,"Plan generation failed."); }
  const [row]=await database().insert(learningPlans).values({userId,plan}).returning();
  return row;
}
export async function updatePlan(userId:string,id:string,day:number,done:boolean) {
  return database().transaction(async tx=>{
    const [row]=await tx.select().from(learningPlans).where(and(eq(learningPlans.id,id),eq(learningPlans.userId,userId))).for("update");
    if(!row) throw new PracticeError(404,"Plan not found.");
    if(!row.plan.days.some(d=>d.day===day)) throw new PracticeError(400,"Day not found.");
    const plan={...row.plan,days:row.plan.days.map(d=>d.day===day?{...d,done}:d)};
    const [updated]=await tx.update(learningPlans).set({plan}).where(eq(learningPlans.id,id)).returning();
    return updated;
  });
}
export async function deletePlan(userId:string,id:string) {
  const rows=await database().delete(learningPlans).where(and(eq(learningPlans.id,id),eq(learningPlans.userId,userId))).returning({id:learningPlans.id});
  if(!rows.length) throw new PracticeError(404,"Plan not found.");
}
