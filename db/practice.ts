import { and, asc, desc, eq } from "drizzle-orm";
import { database } from "./index";
import { interviewSessions, questions, answers, evaluations, interviewMessages, audioTranscripts } from "./schema";
import { generateQuestions, evaluateAnswer } from "@/lib/ai";
import type { Config, Session, Evaluation } from "@/lib/domain";

import { PracticeError } from "@/lib/errors";
export { PracticeError } from "@/lib/errors";
import { sourceContext } from "./sources";
import { aiEnabled } from "@/lib/ai";
import { prepareQuestion } from "@/lib/advanced-ai";
import type { z } from "zod";
import type { transcriptSchema } from "@/lib/advanced-domain";
export async function createPractice(userId:string,config:Config):Promise<Session> {
  if(aiEnabled() && (config.resumeId || config.jobDescriptionId) && !config.allowAIContext)
    throw new PracticeError(400,"Consent is required to send selected documents to the AI provider.");
  const context=await sourceContext(userId,config.resumeId,config.jobDescriptionId);
  let generated:Awaited<ReturnType<typeof generateQuestions>>;
  try { generated=await generateQuestions(config,context); }
  catch(error) { if(error instanceof PracticeError) throw error; throw new PracticeError(502,"Question generation failed. Please try again."); }
  const id=await database().transaction(async tx=>{
    const [row]=await tx.insert(interviewSessions).values({userId,config,mode:generated.mode}).returning();
    await tx.insert(questions).values(generated.questions.map((q,position)=>({
      sessionId:row.id,position,...q
    })));
    return row.id;
  });
  const session=await getPractice(userId,id);
  if(!session) throw new Error("Unable to read created session.");
  return session;
}

export async function readPractices(userId:string,id?:string,status:"completed"|"in_progress"="completed"):Promise<Session[]> {
  const rows=await database().select({
    session:interviewSessions,question:questions,answer:answers,evaluation:evaluations
  }).from(interviewSessions)
    .innerJoin(questions,eq(questions.sessionId,interviewSessions.id))
    .leftJoin(answers,eq(answers.questionId,questions.id))
    .leftJoin(evaluations,eq(evaluations.answerId,answers.id))
    .where(id
      ? and(eq(interviewSessions.userId,userId),eq(interviewSessions.id,id))
      : and(eq(interviewSessions.userId,userId),eq(interviewSessions.status,status)))
    .orderBy(desc(interviewSessions.createdAt),asc(questions.position));
  const sessions=new Map<string,Session>();
  for(const row of rows) {
    let s=sessions.get(row.session.id);
    if(!s) {
      s={id:row.session.id,createdAt:row.session.createdAt.toISOString(),config:row.session.config,
        mode:row.session.mode==="ai"?"ai":"demo",questions:[],answers:[],evaluations:[],prepared:[]};
      sessions.set(s.id,s);
    }
    s.questions.push({text:row.question.text,topic:row.question.topic,expectedPoints:row.question.expectedPoints});
    if(row.question.adaptation==="adaptive" || row.question.adaptation==="follow_up")
      s.prepared!.push({position:row.question.position,kind:row.question.adaptation});
    if(row.answer && row.evaluation) {
      s.answers.push(row.answer.text);
      const e=row.evaluation;
      const evaluation:Evaluation={criteria:e.criteria,score:e.score,strengths:e.strengths,
        weaknesses:e.weaknesses,suggestions:e.suggestions,suggestedPoints:e.suggestedPoints,
        rubricVersion:e.rubricVersion,model:e.model};
      s.evaluations.push(evaluation);
    }
  }
  return [...sessions.values()];
}
export async function getPractice(userId:string,id:string) {
  return (await readPractices(userId,id))[0]??null;
}
export async function answerPractice(userId:string,id:string,position:number,answer:string,transcript?:z.infer<typeof transcriptSchema>) {
  const session=await getPractice(userId,id);
  if(!session) throw new PracticeError(404,"Interview not found.");
  if(position<session.evaluations.length && session.answers[position]===answer) return session;
  if(position!==session.evaluations.length || !session.questions[position])
    throw new PracticeError(409,"This question has already been answered or is unavailable.");
  let evaluation:Evaluation;
  try { evaluation=await evaluateAnswer(session.config,session.questions[position],answer); }
  catch(error) { if(error instanceof PracticeError) throw error; throw new PracticeError(502,"Evaluation failed. Please try again."); }
  await database().transaction(async tx=>{
    const [locked]=await tx.select().from(interviewSessions)
      .where(and(eq(interviewSessions.id,id),eq(interviewSessions.userId,userId))).for("update");
    if(!locked) throw new PracticeError(404,"Interview not found.");
    const [q]=await tx.select().from(questions)
      .where(and(eq(questions.sessionId,id),eq(questions.position,position)));
    if(!q) throw new PracticeError(404,"Question not found.");
    const [existing]=await tx.select().from(answers).where(eq(answers.questionId,q.id));
    if(existing) {
      if(existing.text===answer) return;
      throw new PracticeError(409,"This question has already been answered.");
    }
    const [prior]=position>0?await tx.select({id:answers.id}).from(answers)
      .innerJoin(questions,eq(answers.questionId,questions.id))
      .where(and(eq(questions.sessionId,id),eq(questions.position,position-1))):[true];
    if(!prior) throw new PracticeError(409,"Answer the previous question first.");
    const [saved]=await tx.insert(answers).values({questionId:q.id,text:answer}).returning();
    await tx.insert(evaluations).values({answerId:saved.id,...evaluation});
    if(transcript) await tx.insert(audioTranscripts).values({answerId:saved.id,transcript:transcript.transcript,
      durationSeconds:transcript.durationSeconds});
    if(q.adaptation) await tx.insert(interviewMessages).values({
      sessionId:id,position,sender:"user",kind:q.adaptation,message:answer
    });
    if(position===session.questions.length-1)
      await tx.update(interviewSessions).set({status:"completed",completedAt:new Date()}).where(eq(interviewSessions.id,id));
  });
  const updated=await getPractice(userId,id);
  if(!updated) throw new PracticeError(404,"Interview not found.");
  return updated;
}
export async function preparePractice(userId:string,id:string,position:number,kind:"adaptive"|"follow_up") {
  const session=await getPractice(userId,id);
  if(!session) throw new PracticeError(404,"Interview not found.");
  const existing=session.prepared?.find(p=>p.position===position);
  if(existing?.kind===kind) return session;
  if(position!==session.evaluations.length || position>=session.questions.length || existing)
    throw new PracticeError(409,"The next question is unavailable.");
  if(kind==="adaptive" && !session.config.adaptive) throw new PracticeError(400,"Adaptive practice is disabled.");
  if(kind==="follow_up" && (session.prepared??[]).filter(p=>p.kind==="follow_up").length>=2)
    throw new PracticeError(409,"The follow-up limit has been reached.");
  let question:Awaited<ReturnType<typeof prepareQuestion>>;
  try { question=await prepareQuestion(session,position,kind); }
  catch(error) { if(error instanceof PracticeError) throw error; throw new PracticeError(502,"Could not prepare the next question. Please try again."); }
  await database().transaction(async tx=>{
    const [locked]=await tx.select().from(interviewSessions)
      .where(and(eq(interviewSessions.id,id),eq(interviewSessions.userId,userId))).for("update");
    if(!locked) throw new PracticeError(404,"Interview not found.");
    const [q]=await tx.select().from(questions).where(and(eq(questions.sessionId,id),eq(questions.position,position)));
    if(!q) throw new PracticeError(404,"Question not found.");
    if(q.adaptation===kind) return;
    const [answered]=await tx.select({id:answers.id}).from(answers).where(eq(answers.questionId,q.id));
    if(answered || q.adaptation) throw new PracticeError(409,"The next question has already been prepared.");
    const [prior]=await tx.select({id:answers.id}).from(answers).innerJoin(questions,eq(answers.questionId,questions.id))
      .where(and(eq(questions.sessionId,id),eq(questions.position,position-1)));
    if(!prior) throw new PracticeError(409,"Answer the previous question first.");
    await tx.update(questions).set({...question,adaptation:kind}).where(eq(questions.id,q.id));
    await tx.insert(interviewMessages).values({sessionId:id,position,sender:"assistant",kind,message:question.text});
  });
  return (await getPractice(userId,id))!;
}
export async function deletePractice(userId:string,id:string) {
  const rows=await database().delete(interviewSessions)
    .where(and(eq(interviewSessions.id,id),eq(interviewSessions.userId,userId))).returning({id:interviewSessions.id});
  return rows.length>0;
}
