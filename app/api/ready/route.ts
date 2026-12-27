import { sql } from "drizzle-orm";
import { database } from "@/db";
export const dynamic="force-dynamic";
export async function GET() {
  if(!process.env.DATABASE_URL) return Response.json({status:"degraded",database:"unconfigured"},{status:503});
  try {
    await database().execute(sql`select 1`);
    return Response.json({status:"ready",database:"available"});
  } catch {
    return Response.json({status:"unavailable",database:"unavailable"},{status:503});
  }
}
