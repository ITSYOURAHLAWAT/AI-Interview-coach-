import { randomUUID } from "node:crypto";
import { and, eq, lt, gt, isNull, or } from "drizzle-orm";
import { database } from "@/db";
import { guestPractices } from "@/db/schema";
import { generateQuestions, evaluateAnswer } from "./ai";
import { currentUser } from "./auth";
import { PracticeError } from "./errors";
import type { Config, Session } from "./domain";
import { guestIdentity, hashIdentity, newGuestToken, reserveInterview } from "./usage";

async function requireGuest(request:Request) {
  if(await currentUser(request)) throw new PracticeError(403,"Use your account interview workspace while signed in.");
  const origin=request.headers.get("origin");
  if(origin && origin!==new URL(request.url).origin &&
    origin!==(process.env.BETTER_AUTH_URL && new URL(process.env.BETTER_AUTH_URL).origin))
    throw new PracticeError(403,"Invalid request origin.");
}
export async function startGuest(request:Request,config:Config) {
  await requireGuest(request);
  const token=guestIdentity(request)?null:newGuestToken();
  const owner=token?hashIdentity(token):guestIdentity(request)!;
  await reserveInterview(request,"guest:"+owner);
  const generated=await generateQuestions(config);
  const session:Session={id:randomUUID(),createdAt:new Date().toISOString(),config,
    questions:generated.questions,mode:generated.mode,answers:[],evaluations:[]};
  const now=new Date();
  await database().delete(guestPractices).where(lt(guestPractices.expiresAt,now));
  await database().insert(guestPractices).values({id:session.id,owner,session,
    expiresAt:new Date(now.getTime()+24*60*60*1000)});
  return {session,token};
}
export async function answerGuest(request:Request,id:string,position:number,answer:string) {
  await requireGuest(request);
  const owner=guestIdentity(request);
  if(!owner) throw new PracticeError(404,"Interview not found.");
  const db=database(), now=new Date();
  const [row]=await db.select().from(guestPractices).where(and(
    eq(guestPractices.id,id),eq(guestPractices.owner,owner),gt(guestPractices.expiresAt,now)));
  if(!row) throw new PracticeError(404,"Interview not found or expired.");
  const session=row.session;
  if(position<row.position && session.answers[position]===answer) return session.evaluations[position];
  if(position!==row.position || !session.questions[position])
    throw new PracticeError(409,"Answer the next question in order.");
  const pendingToken=randomUUID();
  const [claimed]=await db.update(guestPractices).set({pendingToken,
    pendingUntil:new Date(now.getTime()+120000)}).where(and(eq(guestPractices.id,id),
    eq(guestPractices.owner,owner),eq(guestPractices.position,position),gt(guestPractices.expiresAt,now),
    or(isNull(guestPractices.pendingToken),lt(guestPractices.pendingUntil,now)))).returning({id:guestPractices.id});
  if(!claimed) throw new PracticeError(409,"This answer is being processed. Please try again.");
  try {
    const evaluation=await evaluateAnswer(session.config,session.questions[position],answer);
    const updated={...session,answers:[...session.answers,answer],evaluations:[...session.evaluations,evaluation]};
    const [saved]=await db.update(guestPractices).set({session:updated,position:position+1,
      pendingToken:null,pendingUntil:null}).where(and(eq(guestPractices.id,id),
      eq(guestPractices.pendingToken,pendingToken))).returning({id:guestPractices.id});
    if(!saved) throw new PracticeError(409,"This answer could not be saved. Please try again.");
    return evaluation;
  } catch(error) {
    await db.update(guestPractices).set({pendingToken:null,pendingUntil:null})
      .where(and(eq(guestPractices.id,id),eq(guestPractices.pendingToken,pendingToken)));
    throw error;
  }
}
