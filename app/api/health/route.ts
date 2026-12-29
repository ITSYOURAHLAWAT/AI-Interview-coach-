import { aiEnabled } from "@/lib/ai";
import { authConfigured } from "@/lib/auth";
export async function GET() { return Response.json({status:"ok",mode:aiEnabled()?"ai":"demo",accounts:authConfigured(),practiceConfigured:Boolean(process.env.DATABASE_URL)}); }
