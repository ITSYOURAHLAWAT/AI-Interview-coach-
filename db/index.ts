import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";
let pool:Pool|undefined;
export function databasePool() {
  if(!process.env.DATABASE_URL) throw new Error("DATABASE_URL is not configured.");
  pool ??= new Pool({connectionString:process.env.DATABASE_URL,max:Number(process.env.DATABASE_POOL_MAX || 10),connectionTimeoutMillis:5000});
  return pool;
}
export function database() {
  return drizzle(databasePool(),{schema});
}
