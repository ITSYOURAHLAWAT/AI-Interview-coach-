import { toNextJsHandler } from "better-auth/next-js";
import { authConfigured, getAuth, unavailable } from "@/lib/auth";
export const dynamic="force-dynamic";
export async function GET(request:Request) {
  if(!authConfigured()) return unavailable();
  return toNextJsHandler(getAuth()).GET(request);
}
export async function POST(request:Request) {
  if(!authConfigured()) return unavailable();
  return toNextJsHandler(getAuth()).POST(request);
}
