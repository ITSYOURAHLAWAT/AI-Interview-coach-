export type Profile={
  id:string;name:string;email:string|null;preferredRole:string|null;
  experienceLevel:"Fresher"|"Junior"|"Mid-level"|"Senior"|null;careerGoals:string|null;
};
export async function api<T>(path:string,method="GET",body?:unknown):Promise<T> {
  const res=await fetch(path,{method,headers:body===undefined?undefined:{"Content-Type":"application/json"},
    body:body===undefined?undefined:JSON.stringify(body),cache:"no-store"});
  const data=await res.json().catch(()=>null);
  if(!res.ok) throw new Error(data?.error || data?.message || "Request failed. Please try again.");
  return data as T;
}
