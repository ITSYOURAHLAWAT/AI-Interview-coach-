import { and, desc, eq } from "drizzle-orm";
import { database } from "./index";
import { resumes, jobDescriptions } from "./schema";
import { PracticeError } from "@/lib/errors";
import { extractDetails, localDetails } from "@/lib/advanced-ai";
import { aiEnabled } from "@/lib/ai";
export type SourceKind="resume"|"job";
async function details(text:string,consent:boolean) {
  if(!consent || !aiEnabled()) return localDetails(text);
  try { return await extractDetails(text); }
  catch(error) { if(error instanceof PracticeError) throw error; throw new PracticeError(502,"Document analysis failed. Please try again."); }
}
export async function addResume(userId:string,name:string,text:string,consent:boolean) {
  const [row]=await database().insert(resumes).values({userId,name,extractedText:text,details:await details(text,consent)}).returning();
  return {id:row.id,title:row.name,details:row.details,createdAt:row.createdAt};
}
export async function addJob(userId:string,title:string,description:string,consent:boolean) {
  const [row]=await database().insert(jobDescriptions).values({userId,title,description,details:await details(description,consent)}).returning();
  return {id:row.id,title:row.title,details:row.details,createdAt:row.createdAt};
}
export async function listSources(userId:string,kind:SourceKind) {
  if(kind==="resume") return (await database().select({id:resumes.id,title:resumes.name,details:resumes.details,createdAt:resumes.createdAt})
    .from(resumes).where(eq(resumes.userId,userId)).orderBy(desc(resumes.createdAt)));
  return database().select({id:jobDescriptions.id,title:jobDescriptions.title,details:jobDescriptions.details,createdAt:jobDescriptions.createdAt})
    .from(jobDescriptions).where(eq(jobDescriptions.userId,userId)).orderBy(desc(jobDescriptions.createdAt));
}
export async function deleteSource(userId:string,id:string,kind:SourceKind) {
  const rows=kind==="resume"
    ? await database().delete(resumes).where(and(eq(resumes.id,id),eq(resumes.userId,userId))).returning({id:resumes.id})
    : await database().delete(jobDescriptions).where(and(eq(jobDescriptions.id,id),eq(jobDescriptions.userId,userId))).returning({id:jobDescriptions.id});
  if(!rows.length) throw new PracticeError(404,"Source not found.");
}
export async function sourceContext(userId:string,resumeId?:string,jobId?:string) {
  const parts:string[]=[];
  if(resumeId) {
    const [r]=await database().select().from(resumes).where(and(eq(resumes.id,resumeId),eq(resumes.userId,userId)));
    if(!r) throw new PracticeError(404,"Resume not found.");
    parts.push("Resume: "+r.extractedText);
  }
  if(jobId) {
    const [r]=await database().select().from(jobDescriptions).where(and(eq(jobDescriptions.id,jobId),eq(jobDescriptions.userId,userId)));
    if(!r) throw new PracticeError(404,"Job description not found.");
    parts.push("Job description: "+r.description);
  }
  return parts.map(p=>p.slice(0,parts.length>1?10000:20000)).join("\n").slice(0,20000);
}
