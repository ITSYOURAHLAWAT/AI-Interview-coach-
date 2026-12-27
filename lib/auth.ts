import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { database } from "@/db";
import { users, authSessions, authAccounts, authVerifications } from "@/db/schema";

export function authConfigured() {
  return Boolean(process.env.DATABASE_URL && (process.env.BETTER_AUTH_SECRET?.length ?? 0)>=32);
}
function createAuth() {
  return betterAuth({
    database:drizzleAdapter(database(), {
      provider:"pg",
      schema:{user:users,session:authSessions,account:authAccounts,verification:authVerifications}
    }),
    secret:process.env.BETTER_AUTH_SECRET,
    baseURL:process.env.BETTER_AUTH_URL || "http://localhost:3000",
    emailAndPassword:{enabled:true, minPasswordLength:10},
    advanced:{database:{generateId:"uuid"}},
    trustedOrigins:process.env.BETTER_AUTH_URL?[process.env.BETTER_AUTH_URL]:["http://localhost:3000"]
  });
}
let instance:ReturnType<typeof createAuth>|undefined;
export function getAuth() {
  if(!authConfigured()) throw new Error("Account services are not configured.");
  return instance ??= createAuth();
}
export async function currentUser(request:Request) {
  if(!authConfigured()) return null;
  const session=await getAuth().api.getSession({headers:request.headers});
  return session?.user ?? null;
}
export function unavailable() {
  return Response.json({error:"Account services are not configured."},{status:503});
}
export function unauthorized() {
  return Response.json({error:"Please sign in to access this resource."},{status:401});
}
export function serviceError() {
  return Response.json({error:"Account storage is unavailable. Please try again later."},{status:503});
}
