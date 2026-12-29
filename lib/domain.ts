import { z } from "zod";

export const configSchema = z.object({
  role: z.string().trim().min(2).max(100),
  level: z.enum(["Fresher", "Junior", "Mid-level", "Senior"]),
  type: z.enum(["Technical", "Behavioral", "HR", "System Design", "Coding"]),
  difficulty: z.enum(["Easy", "Medium", "Hard"]),
  count: z.union([z.literal(3), z.literal(5), z.literal(10)]),
  resumeId:z.uuid().optional(), jobDescriptionId:z.uuid().optional(), adaptive:z.boolean().optional(),
  allowAIContext:z.boolean().optional()
});
export type Config = z.infer<typeof configSchema>;
// Keep the broader schema for reading historical interviews.
export const freeConfigSchema=configSchema.extend({count:z.literal(3)});
export const questionSchema = z.object({
  text: z.string().min(1), topic: z.string().min(1),
  expectedPoints: z.array(z.string().min(1)).min(1)
});
export type Question = z.infer<typeof questionSchema>;
export function validateGeneratedQuestions(input:unknown,count:Config["count"]):Question[] {
  const parsed=z.array(questionSchema).safeParse(input);
  if(!parsed.success || parsed.data.length!==count ||
    new Set(parsed.data.map(q=>q.text.trim().toLowerCase())).size!==count)
    throw new Error("The model did not return a complete set of unique questions.");
  return parsed.data;
}
export const criteriaSchema = z.object({
  accuracy: z.number().min(0).max(100),
  clarity: z.number().min(0).max(100),
  depth: z.number().min(0).max(100),
  structure: z.number().min(0).max(100)
});
export type Criteria = z.infer<typeof criteriaSchema>;
export const feedbackSchema = z.object({
  criteria: criteriaSchema, strengths: z.array(z.string()).min(1),
  weaknesses: z.array(z.string()).min(1), suggestions: z.array(z.string()).min(1),
  suggestedPoints: z.array(z.string()).min(1)
});
export type Feedback = z.infer<typeof feedbackSchema>;
export type Evaluation = Feedback & { score: number; rubricVersion: string; model: string };
export type Session = {
  id: string; createdAt: string; config: Config; questions: Question[];
  answers: string[]; evaluations: Evaluation[]; mode: "demo" | "ai";
  prepared?:{position:number;kind:"adaptive"|"follow_up"}[];
};
export const sessionSchema = z.object({
  id:z.string().min(1), createdAt:z.string().min(1), config:configSchema,
  questions:z.array(questionSchema).min(1), answers:z.array(z.string()),
  evaluations:z.array(feedbackSchema.extend({
    score:z.number().min(0).max(100),rubricVersion:z.string(),model:z.string()
  })),
  mode:z.enum(["demo","ai"]),
  prepared:z.array(z.object({position:z.number().int().min(1).max(9),kind:z.enum(["adaptive","follow_up"])})).optional()
}).refine(s=>s.questions.length===s.config.count && s.answers.length===s.evaluations.length && s.evaluations.length<=s.questions.length);
export function weightedScore(c: Criteria, type: Config["type"]) {
  const w = type === "Behavioral" || type === "HR"
    ? [0.30, 0.15, 0.30, 0.25] : [0.4, 0.25, 0.2, 0.15];
  return Math.round(c.accuracy*w[0]+c.clarity*w[1]+c.depth*w[2]+c.structure*w[3]);
}
export function average(scores: number[]) {
  return scores.length ? Math.round(scores.reduce((a,b)=>a+b,0)/scores.length) : 0;
}
