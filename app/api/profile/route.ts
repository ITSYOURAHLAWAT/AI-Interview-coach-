import { eq } from "drizzle-orm";
import { z } from "zod";
import { database } from "@/db";
import { users } from "@/db/schema";
import { withUser, jsonBody, invalid } from "@/lib/account-api";
const profile=z.object({
  name:z.string().trim().min(1).max(100),
  preferredRole:z.string().trim().max(100).nullable(),
  experienceLevel:z.enum(["Fresher","Junior","Mid-level","Senior"]).nullable(),
  careerGoals:z.string().trim().max(2000).nullable()
});
const fields={id:users.id,name:users.name,email:users.email,preferredRole:users.preferredRole,
  experienceLevel:users.experienceLevel,careerGoals:users.careerGoals};
export async function GET(request:Request) {
  return withUser(request,async id=>{
    const [user]=await database().select(fields).from(users).where(eq(users.id,id));
    return user?Response.json(user):Response.json({error:"Profile not found."},{status:404});
  });
}
export async function PATCH(request:Request) {
  return withUser(request,async id=>{
    const parsed=profile.safeParse(await jsonBody(request));
    if(!parsed.success) return invalid();
    const [user]=await database().update(users).set({...parsed.data,updatedAt:new Date()})
      .where(eq(users.id,id)).returning(fields);
    return user?Response.json(user):Response.json({error:"Profile not found."},{status:404});
  });
}
