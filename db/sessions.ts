import { database } from "./index";
import { interviewSessions, questions, answers, evaluations } from "./schema";
import { sessionSchema, type Session } from "../lib/domain";

// Internal persistence helper. Callers must supply an existing user record.
export async function storeCompletedSession(userId:string, input:Session) {
  const session=sessionSchema.parse(input);
  if(session.evaluations.length!==session.questions.length) throw new Error("A completed session is required.");
  return database().transaction(async tx=>{
    const [row]=await tx.insert(interviewSessions).values({
      userId,config:session.config,status:"completed",mode:session.mode,
      createdAt:new Date(session.createdAt),completedAt:new Date()
    }).returning({id:interviewSessions.id});
    for(let i=0;i<session.questions.length;i++) {
      const q=session.questions[i], e=session.evaluations[i];
      const [question]=await tx.insert(questions).values({
        sessionId:row.id,position:i,text:q.text,topic:q.topic,expectedPoints:q.expectedPoints
      }).returning({id:questions.id});
      const [answer]=await tx.insert(answers).values({
        questionId:question.id,text:session.answers[i]
      }).returning({id:answers.id});
      await tx.insert(evaluations).values({
        answerId:answer.id,criteria:e.criteria,score:e.score,strengths:e.strengths,
        weaknesses:e.weaknesses,suggestions:e.suggestions,suggestedPoints:e.suggestedPoints,
        rubricVersion:e.rubricVersion,model:e.model
      });
    }
    return row.id;
  });
}
