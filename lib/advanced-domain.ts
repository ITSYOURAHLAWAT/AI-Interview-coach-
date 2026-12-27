import { z } from "zod";
export const detailsSchema=z.object({
  skills:z.array(z.string()),projects:z.array(z.string()),experience:z.array(z.string()),
  technologies:z.array(z.string()),education:z.array(z.string()),responsibilities:z.array(z.string())
});
export type SourceDetails=z.infer<typeof detailsSchema>;
export const learningPlanSchema=z.object({
  title:z.string().min(1),
  days:z.array(z.object({
    day:z.number().int().min(1).max(14),topic:z.string().min(1),
    activity:z.string().min(1),goal:z.string().min(1),done:z.boolean()
  })).min(1).max(14)
});
export type LearningPlan=z.infer<typeof learningPlanSchema>;
export const transcriptSchema=z.object({
  transcript:z.string().trim().min(1).max(12000),durationSeconds:z.number().int().min(0).max(180).optional()
});
export const preparationSchema=z.object({
  position:z.number().int().min(1).max(9),kind:z.enum(["adaptive","follow_up"])
});
