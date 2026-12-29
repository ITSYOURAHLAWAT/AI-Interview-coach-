import { pgTable, uuid, text, integer, timestamp, jsonb, uniqueIndex, index, boolean, check } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import type { Config, Criteria } from "../lib/domain";
import type { SourceDetails } from "../lib/advanced-domain";

export const users=pgTable("users",{
  id:uuid("id").primaryKey().defaultRandom(),
  name:text("display_name").notNull(),
  email:text("email").unique(),
  emailVerified:boolean("email_verified").default(false).notNull(),
  image:text("image"),
  preferredRole:text("preferred_role"),
  experienceLevel:text("experience_level"),
  careerGoals:text("career_goals"),
  createdAt:timestamp("created_at",{withTimezone:true}).defaultNow().notNull(),
  updatedAt:timestamp("updated_at",{withTimezone:true}).defaultNow().notNull()
});
export const authSessions=pgTable("auth_sessions",{
  id:uuid("id").primaryKey().defaultRandom(),
  token:text("token").notNull().unique(),
  userId:uuid("user_id").notNull().references(()=>users.id,{onDelete:"cascade"}),
  expiresAt:timestamp("expires_at",{withTimezone:true}).notNull(),
  createdAt:timestamp("created_at",{withTimezone:true}).defaultNow().notNull(),
  updatedAt:timestamp("updated_at",{withTimezone:true}).defaultNow().notNull(),
  ipAddress:text("ip_address"), userAgent:text("user_agent")
});
export const authAccounts=pgTable("auth_accounts",{
  id:uuid("id").primaryKey().defaultRandom(),
  accountId:text("account_id").notNull(), providerId:text("provider_id").notNull(),
  userId:uuid("user_id").notNull().references(()=>users.id,{onDelete:"cascade"}),
  accessToken:text("access_token"), refreshToken:text("refresh_token"), idToken:text("id_token"),
  accessTokenExpiresAt:timestamp("access_token_expires_at",{withTimezone:true}),
  refreshTokenExpiresAt:timestamp("refresh_token_expires_at",{withTimezone:true}),
  scope:text("scope"), password:text("password"),
  createdAt:timestamp("created_at",{withTimezone:true}).defaultNow().notNull(),
  updatedAt:timestamp("updated_at",{withTimezone:true}).defaultNow().notNull()
},t=>[uniqueIndex("auth_accounts_provider_account").on(t.providerId,t.accountId)]);
export const authVerifications=pgTable("auth_verifications",{
  id:uuid("id").primaryKey().defaultRandom(),
  identifier:text("identifier").notNull(), value:text("value").notNull(),
  expiresAt:timestamp("expires_at",{withTimezone:true}).notNull(),
  createdAt:timestamp("created_at",{withTimezone:true}).defaultNow().notNull(),
  updatedAt:timestamp("updated_at",{withTimezone:true}).defaultNow().notNull()
});
export const interviewSessions=pgTable("interview_sessions",{
  id:uuid("id").primaryKey().defaultRandom(),
  userId:uuid("user_id").notNull().references(()=>users.id,{onDelete:"cascade"}),
  config:jsonb("config").$type<Config>().notNull(),
  status:text("status").notNull().default("in_progress"),
  mode:text("mode").notNull(),
  createdAt:timestamp("created_at",{withTimezone:true}).defaultNow().notNull(),
  completedAt:timestamp("completed_at",{withTimezone:true})
},t=>[index("sessions_user_created").on(t.userId,t.createdAt)]);
export const questions=pgTable("questions",{
  id:uuid("id").primaryKey().defaultRandom(),
  sessionId:uuid("session_id").notNull().references(()=>interviewSessions.id,{onDelete:"cascade"}),
  position:integer("position").notNull(),
  text:text("text").notNull(),
  topic:text("topic").notNull(),
  expectedPoints:jsonb("expected_points").$type<string[]>().notNull(),
  adaptation:text("adaptation")
},t=>[uniqueIndex("questions_session_position").on(t.sessionId,t.position)]);
export const answers=pgTable("answers",{
  id:uuid("id").primaryKey().defaultRandom(),
  questionId:uuid("question_id").notNull().unique().references(()=>questions.id,{onDelete:"cascade"}),
  text:text("text").notNull(),
  createdAt:timestamp("created_at",{withTimezone:true}).defaultNow().notNull()
});
export const evaluations=pgTable("evaluations",{
  id:uuid("id").primaryKey().defaultRandom(),
  answerId:uuid("answer_id").notNull().unique().references(()=>answers.id,{onDelete:"cascade"}),
  criteria:jsonb("criteria").$type<Criteria>().notNull(),
  score:integer("score").notNull(),
  strengths:jsonb("strengths").$type<string[]>().notNull(),
  weaknesses:jsonb("weaknesses").$type<string[]>().notNull(),
  suggestions:jsonb("suggestions").$type<string[]>().notNull(),
  suggestedPoints:jsonb("suggested_points").$type<string[]>().notNull(),
  rubricVersion:text("rubric_version").notNull(),
  model:text("model").notNull(),
  createdAt:timestamp("created_at",{withTimezone:true}).defaultNow().notNull()
},t=>[check("evaluations_score_range",sql`${t.score} >= 0 AND ${t.score} <= 100`)]);

export type { SourceDetails } from "../lib/advanced-domain";
export const resumes=pgTable("resumes",{
  id:uuid("id").primaryKey().defaultRandom(),
  userId:uuid("user_id").notNull().references(()=>users.id,{onDelete:"cascade"}),
  name:text("name").notNull(), extractedText:text("extracted_text").notNull(),
  details:jsonb("details").$type<SourceDetails>().notNull(),
  createdAt:timestamp("created_at",{withTimezone:true}).defaultNow().notNull()
},t=>[index("resumes_user_created").on(t.userId,t.createdAt)]);
export const jobDescriptions=pgTable("job_descriptions",{
  id:uuid("id").primaryKey().defaultRandom(),
  userId:uuid("user_id").notNull().references(()=>users.id,{onDelete:"cascade"}),
  title:text("title").notNull(), description:text("description").notNull(),
  details:jsonb("details").$type<SourceDetails>().notNull(),
  createdAt:timestamp("created_at",{withTimezone:true}).defaultNow().notNull()
},t=>[index("jobs_user_created").on(t.userId,t.createdAt)]);
export const interviewMessages=pgTable("interview_messages",{
  id:uuid("id").primaryKey().defaultRandom(),
  sessionId:uuid("session_id").notNull().references(()=>interviewSessions.id,{onDelete:"cascade"}),
  position:integer("position").notNull(), sender:text("sender").notNull(),
  kind:text("kind").notNull(), message:text("message").notNull(),
  createdAt:timestamp("created_at",{withTimezone:true}).defaultNow().notNull()
},t=>[uniqueIndex("messages_session_position_sender").on(t.sessionId,t.position,t.sender)]);
export const learningPlans=pgTable("learning_plans",{
  id:uuid("id").primaryKey().defaultRandom(),
  userId:uuid("user_id").notNull().references(()=>users.id,{onDelete:"cascade"}),
  plan:jsonb("plan").$type<import("../lib/advanced-domain").LearningPlan>().notNull(),
  createdAt:timestamp("created_at",{withTimezone:true}).defaultNow().notNull()
},t=>[index("plans_user_created").on(t.userId,t.createdAt)]);
export const audioTranscripts=pgTable("audio_transcripts",{
  id:uuid("id").primaryKey().defaultRandom(),
  answerId:uuid("answer_id").notNull().unique().references(()=>answers.id,{onDelete:"cascade"}),
  transcript:text("transcript").notNull(), durationSeconds:integer("duration_seconds"),
  createdAt:timestamp("created_at",{withTimezone:true}).defaultNow().notNull()
});
export const rateLimits=pgTable("rate_limits",{
  key:text("key").primaryKey(),count:integer("count").notNull(),
  expiresAt:timestamp("expires_at",{withTimezone:true}).notNull()
},t=>[index("rate_limits_expiry").on(t.expiresAt)]);
export const guestPractices=pgTable("guest_practices",{
  id:uuid("id").primaryKey().defaultRandom(),
  owner:text("owner").notNull(), session:jsonb("session").$type<import("../lib/domain").Session>().notNull(),
  expiresAt:timestamp("expires_at",{withTimezone:true}).notNull(),
  position:integer("position").notNull().default(0),
  pendingToken:uuid("pending_token"), pendingUntil:timestamp("pending_until",{withTimezone:true})
},t=>[index("guest_practices_expiry").on(t.expiresAt)]);
