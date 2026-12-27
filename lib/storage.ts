import { sessionSchema, type Session } from "./domain";
const KEY = "interview-coach-history-v1";
export function loadHistory(): { sessions: Session[]; error: boolean } {
  try {
    const raw = localStorage.getItem(KEY);
    if(!raw) return {sessions:[],error:false};
    const parsed: unknown = JSON.parse(raw);
    if(!Array.isArray(parsed)) throw new Error("Invalid history");
    const valid=parsed.map(s=>sessionSchema.safeParse(s));
    return {sessions:valid.flatMap(s=>s.success && s.data.evaluations.length===s.data.questions.length ? [s.data] : []),error:valid.some(s=>!s.success)};
  } catch { return {sessions:[],error:true}; }
}
export function saveSession(session: Session): boolean {
  try {
    const existing = loadHistory();
    if(existing.error) return false;
    localStorage.setItem(KEY,JSON.stringify([session,...existing.sessions.filter(s=>s.id!==session.id)].slice(0,100)));
    return true;
  } catch { return false; }
}
export function deleteLocalSession(id:string): boolean {
  try {
    const raw=localStorage.getItem(KEY);
    if(!raw) return true;
    const entries:unknown=JSON.parse(raw);
    if(!Array.isArray(entries)) return false;
    localStorage.setItem(KEY,JSON.stringify(entries.filter(s=>s?.id!==id)));
    return true;
  } catch { return false; }
}
